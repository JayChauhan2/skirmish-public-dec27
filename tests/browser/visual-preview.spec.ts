import { chromium, expect, test } from "@playwright/test";

test("the loading bar leads to a clean, skippable opening before the kingdom", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.addInitScript(() => {
    // Polling from the runner can miss the entire fade on a remote build.
    document.addEventListener("animationstart", event => {
      const target = event.target;
      if (target instanceof HTMLElement && target.matches(".skirmish-entry-loading.fading")) {
        document.documentElement.dataset.loadingFade = getComputedStyle(target).animationDuration;
      }
    });
    const play = HTMLMediaElement.prototype.play;
    let clicked = false;
    document.addEventListener("pointerdown", () => { clicked = true; }, { once: true, capture: true });
    HTMLMediaElement.prototype.play = function () {
      if (!clicked) return Promise.reject(new DOMException("Autoplay blocked", "NotAllowedError"));
      return play.call(this);
    };
  });

  let showRiver!: () => void;
  const ready = new Promise<void>(resolve => { showRiver = resolve; });
  await page.route("**/ruby-ford*.webp*", async route => {
    if (route.request().resourceType() === "image") await ready;
    await route.continue();
  });
  const lateArt: string[] = [];
  page.on("request", request => {
    if (request.resourceType() === "image" && /ruby-(spies|throne|parley)/.test(request.url())) lateArt.push(request.url());
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loading = page.getByRole("region", { name: "Battle loading screen" });
  const opening = page.getByRole("main", { name: "Ruby’s origin story" });
  await expect(loading.getByRole("progressbar")).toBeVisible();
  await expect(opening).toHaveCount(0);
  showRiver();
  await expect(page.locator("html")).toHaveAttribute("data-loading-fade", "0.3s");
  await expect(opening).toBeVisible();
  await expect(loading).toHaveCount(0);
  await expect(page.getByLabel("Interactive kingdom map")).toHaveCount(0);
  const title = opening.getByRole("heading", { name: "Skirmish" });
  const skip = opening.getByRole("button", { name: "Skip opening" });
  await expect(title).toHaveCount(0);
  await expect(skip).toBeInViewport({ ratio: 1 });
  const skipBox = (await skip.boundingBox())!;
  expect(667 - skipBox.x - skipBox.width).toBeLessThan(60);
  expect(375 - skipBox.y - skipBox.height).toBeLessThan(60);
  const frame = (await opening.locator(".ruby-opening-frame").boundingBox())!;
  expect(frame.x + frame.width).toBeGreaterThanOrEqual(666);
  expect(frame.y + frame.height).toBeGreaterThanOrEqual(374);

  await expect(opening.getByRole("button")).toHaveCount(1);
  const transcript = opening.getByLabel("Narration transcript");
  await expect(transcript).toHaveText("Ruby was six when she first climbed into my ferry.");
  await expect(transcript).toHaveText("I taught her to read the river.", { timeout: 6500 });
  const audio = opening.locator("audio");
  await opening.click({position:{x:200,y:160}});
  await expect.poll(() => audio.evaluate(audio => (audio as HTMLAudioElement).currentTime)).toBeGreaterThanOrEqual(4.27);
  await expect(audio).toHaveJSProperty("muted", false);
  await expect(audio).toHaveJSProperty("paused", false);
  await expect(opening.getByRole("button")).toHaveCount(1);
  expect(lateArt).toEqual([]);
  await skip.click();
  await expect(page.locator(".skirmish-entry-curtain.darken")).toBeVisible();
  await expect(opening).toHaveCount(0);
  await expect(loading).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Welcome to Soverin" })).toBeVisible();
  const name = page.getByLabel("Your name");
  await name.fill("Hazel");
  await expect(name).toHaveValue("Hazel");
  await expect(name).toBeFocused();
});

test("the throne finale cues music at Let's Go and carries it through the kingdom reveal", async ({ baseURL }) => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  try {
    const page = await browser.newPage({ baseURL });
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.src.endsWith("/music/lobby.mp3")) {
          document.dispatchEvent(new CustomEvent("test-lobby-music", { detail: this.volume }));
          this.addEventListener("volumechange", () => {
            document.dispatchEvent(new CustomEvent("test-lobby-volume", { detail: this.volume }));
          });
        }
        return play.call(this);
      };
      const volumes: number[] = [];
      const fades: string[] = [];
      const finale: string[] = [];
      document.addEventListener("test-lobby-music", event => volumes.push((event as CustomEvent<number>).detail));
      document.addEventListener("test-lobby-volume", event => volumes.push((event as CustomEvent<number>).detail));
      document.addEventListener("animationstart", event => {
        if (!(event.target instanceof Element)) return;
        if (event.target.classList.contains("skirmish-entry-curtain")) {
          fades.push(event.animationName);
        }
        if (event.target.classList.contains("ruby-opening-brand")) finale.push("title-in");
        if (event.target.classList.contains("ruby-opening-enter")) finale.push("button-in");
      });
      document.addEventListener("animationend", event => {
        if (event.target instanceof Element && event.target.classList.contains("ruby-opening-brand")) {
          finale.push("title-ready");
        }
      });
      Object.assign(window, { testLobbyVolumes: volumes, testEntryFades: fades, testFinale: finale });
    });
    await page.goto("/");
    const loading = page.getByRole("region", { name: "Battle loading screen" });
    const opening = page.getByRole("main", { name: "Ruby’s origin story" });
    await expect(opening).toBeVisible();
    await expect(loading).toHaveCount(0);

    const voice = opening.locator("audio");
    const shot = opening.locator(".ruby-opening-picture");
    const title = opening.getByRole("heading", { name: "Skirmish" });
    const musicVolumes = () => page.evaluate(() =>
      (window as Window & { testLobbyVolumes?: number[] }).testLobbyVolumes ?? []);
    await expect.poll(() => voice.evaluate(audio => (audio as HTMLAudioElement).currentTime)).toBeGreaterThan(0.15);
    await expect(title).toHaveCount(0);
    await expect(voice).toHaveJSProperty("muted", false);
    await expect(opening.getByRole("button")).toHaveText("Skip");
    await expect(shot).toHaveAttribute("src", /ruby-ford/);
    await voice.evaluate(audio => { (audio as HTMLAudioElement).currentTime = 25; });
    await expect(shot).toHaveAttribute("src", /ruby-spies-report/);
    expect(await musicVolumes()).toEqual([]);
    await voice.evaluate(audio => { (audio as HTMLAudioElement).currentTime = 39.55; });
    await expect(shot).toHaveAttribute("src", /ruby-throne-finale/);
    const reflection = opening.locator(".ruby-opening-reflection");
    await expect.poll(() => reflection.evaluate(image => Number(getComputedStyle(image).opacity))).toBeGreaterThan(0);

    const enter = opening.getByRole("button", { name: "Let's Go" });
    await expect(enter).toBeVisible();
    await expect(page.getByLabel("Interactive kingdom map")).toHaveCount(0);
    const bounds = (await title.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(bounds.y).toBeGreaterThan(viewport.height / 2);
    expect(bounds.x + bounds.width / 2).toBeCloseTo(viewport.width / 2, 0);
    await expect.poll(async () => Math.max(0, ...await musicVolumes())).toBeCloseTo(0.35);
    expect(await page.evaluate(() =>
      (window as Window & { testFinale?: string[] }).testFinale)).toEqual([
      "title-in", "title-ready", "button-in",
    ]);
    const beforeEntry = await musicVolumes();
    expect(beforeEntry[0]).toBe(0);
    expect(beforeEntry.some(volume => volume > 0 && volume < 0.35)).toBe(true);

    await enter.click();
    await expect(opening).toHaveCount(0);
    await expect(loading).toHaveCount(0);
    await expect(page.locator(".skirmish-entry-curtain")).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Welcome to Soverin" })).toBeVisible();
    expect(await page.evaluate(() =>
      (window as Window & { testEntryFades?: string[] }).testEntryFades)).toEqual([
      "skirmish-fade-in", "skirmish-fade-out",
    ]);
    await expect.poll(async () => (await musicVolumes()).length).toBeGreaterThan(beforeEntry.length);
    expect((await musicVolumes()).slice(beforeEntry.length).every(volume => volume >= 0.34)).toBe(true);
  } finally {
    await browser.close();
  }
});

test("the opt-in battlefield lighting and scout dispatch remain presentation controls", async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.route("**/api/queen-think", route => route.fulfill({ json: { action: "wait", reply: "Your move." } }));
  await page.goto("/?visual=battle#ruby");
  const tools = page.locator(".ruby-visual-tools");
  await expect(tools).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "END TURN", exact: true })).toBeVisible({ timeout: 20_000 });
  const sun = () => page.evaluate(() => {
    const scene = (window as any).__debugScene;
    return scene.children.find((child: any) => child.isDirectionalLight && child.castShadow).color.getHex();
  });
  await expect.poll(sun).toBe(0xffbb86);
  await tools.getByRole("button", { name: "Lighting, automatic" }).click();
  await tools.getByRole("button", { name: "Lighting, Dawn" }).click();
  await expect.poll(sun).toBe(0xfffae2);
  await tools.getByRole("button", { name: "Lighting, Daylight" }).click();
  await expect.poll(sun).toBe(0xef9a73);

  const turns = page.locator(".ruby-turn-limit");
  const before = await turns.innerText();
  await tools.getByRole("button", { name: "Spy dispatch" }).click();
  await expect(page.getByRole("heading", { name: "The southern crossing" })).toBeVisible();
  await expect(turns).toHaveText(before);
  await page.screenshot({ path: info.outputPath("dusk-dispatch.png") });
  await tools.getByRole("button", { name: "Spy dispatch" }).click();
  await expect(page.getByRole("heading", { name: "The southern crossing" })).toHaveCount(0);

  await page.goto("/?regular=1#ruby");
  await expect(page.getByRole("button", { name: "END TURN", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(tools).toHaveCount(0);
});
