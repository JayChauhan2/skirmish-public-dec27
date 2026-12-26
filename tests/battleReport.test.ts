import { expect, it } from "vitest";
import { convoyReply, convoyOffer, rivalCanConcede, battleReport, battleLosses, comebackAdvice, requiredCapture, finalMoveAdvice } from "../src/battleReport";

it("keeps losses in the player's perspective and names the side in control", () => {
  expect(battleReport("Home A","Ruby",false,true,2,1,3)).toBe("Ruby captured Home A with 2 troops. You lost 3 troops and Ruby lost 1 troop.");
  expect(battleReport("Home A","Ruby",false,false,0,1,1)).toBe("You still control Home A, but it’s undefended. Each side lost 1 troop.");
  expect(battleReport("Home A","Ruby",true,true,1,0,0)).toBe("You captured Home A with 1 troop.");
  expect(battleReport("Home A","Ruby",true,false,1,2,0)).toBe("Ruby held Home A with 1 troop. You lost 2 troops.");
  expect(battleReport("Outpost X","Cinder",true,false,0,1,0,true)).toBe("The bridge blocked one hit. Cinder kept Outpost X. You lost 1 troop.");
  expect(battleLosses("Cinder",0,1)).toBe("Cinder loses 1 troop.");
});

it("limits final advice to outcomes the available capture can achieve", () => {
  const capture = { name: "Outpost A", points: 1 };
  expect(finalMoveAdvice(-1, capture)).toContain("End turn to win");
  expect(finalMoveAdvice(0)).toContain("moves first in overtime");
  expect(finalMoveAdvice(2)).toContain("Archers can’t capture");
  expect(finalMoveAdvice(2, capture)).toContain("force overtime");
  expect(finalMoveAdvice(3, capture)).toContain("behind");
  expect(finalMoveAdvice(3, { ...capture, points: 2 })).toContain("Take Outpost A to win");
});

it("counts Blue’s remaining moves before recommending a defense", () => {
  expect([4,6,8,10].map(gap => requiredCapture(gap, 3))).toEqual([0,1,2,3]);
  expect(comebackAdvice(2, 3)).toContain("to tie");
  expect(comebackAdvice(4, 3)).toContain("ties");
  expect(comebackAdvice(6, 3)).toContain("capture this turn");
  expect(comebackAdvice(8, 3)).toContain("stronghold this turn");
  expect(comebackAdvice(10, 3)).toContain("won’t close");
  expect(comebackAdvice(0, 3)).toBeUndefined();
  expect(comebackAdvice(4, 1)).toBeUndefined();
});

it("offers an early victory only when even a tie is out of reach", () => {
  expect(rivalCanConcede(8,5)).toBe(false);
  expect(rivalCanConcede(9,5)).toBe(true);
  expect(rivalCanConcede(9,6)).toBe(false);
  expect(rivalCanConcede(10,1)).toBe(false);
});

it("warns about a counterattack before accepting a contested delivery", () => {
  expect(convoyOffer("Ruby","Cinder","Outpost B",false,true)).toContain("Cinder could take it back");
  expect(convoyOffer("Ruby","Cinder","Outpost B",false,false)).toContain("Take Outpost B and hold it");
  expect(convoyOffer("Ruby","Cinder","Outpost B",true)).toContain("Hold Outpost B");
});

it("each court remembers who received the cart at the named site",async()=>{
  const {opponentProfile}=await import("../server/rival-profiles");
  const replies = (["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const).flatMap(ruler=>
    [true,false].map(kept=>convoyReply(opponentProfile(ruler),"North Ford",kept)));
  expect(new Set(replies).size).toBe(8);
  for(const reply of replies) expect(reply).toContain("North Ford");
});

it("reserves a six-point swing for each enemy castle, including recaptures", () => {
  expect(requiredCapture(6,1,1)).toBe(3);
  expect(requiredCapture(10,3,1)).toBe(2);
  expect(comebackAdvice(12,3,2)).toContain("Only a castle");
  expect(rivalCanConcede(6,2,1)).toBe(false);
  expect(rivalCanConcede(7,2,1)).toBe(true);
  expect(finalMoveAdvice(6,{name:"Palace",points:3})).toContain("overtime");
});
