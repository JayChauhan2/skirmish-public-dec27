import { expect, test } from "@playwright/test";
import { frontierIds, frontiers } from "../../server/frontiers";
import { openCourt } from "./openCourt";

for (const ruler of frontierIds) {
  test(ruler + " enters from the campaign and answers a sealed letter", async ({ page }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    const { court, click } = await openCourt(page, ruler);
    await expect(page.locator("[data-rival]").first()).toHaveAttribute("data-rival", ruler.split(" ")[1]);
    await click("Write a letter · 3 left");
    await court.getByLabel("Royal letter").fill("I have spies in your kingdom. Watch your back.");
    await click("Seal and send");
    await expect(court.locator(".royal-scroll")).toContainText("2 of 3 seals left", { timeout: 30000 });
    const answer = await court.locator(".royal-answer").last().innerText();
    console.log(ruler, answer);
    if (!process.env.SKIRMISH_TEST_QWEN) expect(answer).toContain(frontiers[ruler].dialogue.spyClaim);
    expect(answer).toContain(ruler.split(" ")[1]);
    await expect(page.locator("[data-world-ready=true]").first()).toBeAttached({timeout:15000});
    await expect.poll(() => page.evaluate(() => {
      const signals: string[] = [];
      (window as any).__debugScene.traverse((node: any) => {
        if (node.userData.courtColor !== undefined) signals.push(node.userData.signal);
      });
      return signals;
    })).toContain("defiance");
    expect(errors).toEqual([]);
  });
}
