import { expect, it } from "vitest";
import { isDryLand, riverCenterX, riverHalfWidth } from "../server/hex-board";
import { supplyApproach } from "../src/components/SupplyCart";

it("keeps the escort on land even when the donor is across the river", () => {
  for (const bank of [-1, 1]) for (let z = -40; z <= 40; z++) {
    const x = riverCenterX(z) + bank * (riverHalfWidth(z) + 1);
    const a = supplyApproach({x,z}, bank === 1 ? Math.PI : 0, []);
    for (let d = 2.55; d <= 14.05; d += .25) for (const offset of [-1.3,1.3]) {
      if (!isDryLand({x:x+d*Math.cos(a)+offset*Math.sin(a), z:z-d*Math.sin(a)+offset*Math.cos(a)}))
        throw Error(`Wet escort at ${x},${z}`);
    }
  }
  expect(supplyApproach({x:0,z:0},0,[{x:8,z:0}])).not.toBe(0);
});
