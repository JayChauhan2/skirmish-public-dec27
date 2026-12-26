import { expect, test } from "@playwright/test";
import { openCourt } from "./openCourt";

for (const decision of ["ACCEPT TRUCE", "REFUSE", "expired"]) {
  test("Blockade counter " + decision, async ({ page }, info) => {
    test.setTimeout(90000);
    const { click } = await openCourt(page, "Empress Ruby");
    // A ruler ahead on troops can refuse to open negotiations at all.
    await page.evaluate(() =>
      (window as any).__debugScene.traverse(({ userData: s }: any) => {
        if (s.monumentId && s.owner === "ruby" && s.troops > 1)
          Object.assign(s, { troops: 1, roster: ["pikeman"] });
      }),
    );
    await click("Propose a truce");
    await click("Send terms");
    const sheet = page.getByLabel("Proposed deal terms");
    await sheet.getByText("Ask about these terms").click({ timeout: 10000 });
    const input = sheet.getByRole("textbox");
    const ask = async (line: string) => {
      await input.fill(line);
      await input.press("Enter");
      await expect(input).toHaveValue("");
    };
    await ask("I'd remove my blockade for a truce");
    await expect(sheet.getByRole("status")).toContainText(
      "no matching blockade",
    );
    await page.evaluate(() => {
      const { field, expedition } = (window as any).__campaign();
      for (const side of ["player", "ruby"])
        expedition.effects.push({
          kind: "blockade",
          side,
          until: expedition.round + 2,
          power: 1,
          target: field.posts.find(
            (p: any) => p.owner !== side && p.kind === "home",
          ).id,
        });
    });
    const board = () =>
      page.evaluate(() => {
        const { field, expedition } = (window as any).__campaign();
        return {
          truce: field.truce,
          fleets: expedition.effects
            .filter((e: any) => e.kind === "blockade")
            .map((e: any) => e.side),
        };
      });
    await ask("I'd remove my blockade for a truce");
    await expect(sheet).toContainText("Signing lifts your blockade");
    await expect(sheet.getByRole("status")).toContainText(/ships|river/);
    await page.screenshot({ path: info.outputPath("terms.jpg") });
    await ask("what does this cost?");
    await expect(sheet.getByRole("status")).toContainText("lift the blockade");
    expect(await board()).toEqual({ truce: false, fleets: ["player", "ruby"] });
    if (decision === "expired")
      await page.evaluate(() => {
        (window as any).__campaign().expedition.effects[0].until = 0;
      });
    await click(decision === "REFUSE" ? "REFUSE" : "ACCEPT TRUCE");
    await expect(sheet).toBeHidden();
    const accepted = decision === "ACCEPT TRUCE";
    expect(await board()).toEqual({
      truce: accepted,
      fleets: accepted ? ["ruby"] : ["player", "ruby"],
    });
  });
}
