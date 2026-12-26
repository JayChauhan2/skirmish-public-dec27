import { describe, expect, it } from "vitest";
import { resolveMarch } from "../server/battle-army";
import { marchCapacity, resolveClash } from "../server/battle-combat";
import { MATCH_TURN_LIMIT, playerTurnsRemaining, PLAYER_RESULT_MS, rivalMayRespond, WINGS_AT } from "../server/battle-clock";
import { produceHomeTroop, recruitmentStep, setHomeTroopChoice } from "../server/battle-production";
import { battleReport, courtAlert, defenseNote, fieldQuestion, scoreDetail } from "../src/battleReport";
import { localDecision } from "../src/localDecision";

describe("battle feedback", () => {
  it("gives Blue all 25 orders and keeps the upgrade on Blue’s third order", () => {
    let blue = 0, red = 0;
    for (let remaining = MATCH_TURN_LIMIT; remaining > 0; remaining--) {
      expect(playerTurnsRemaining(remaining)).toBe(25 - blue);
      if (remaining % 2) blue++;
      else red++;
      if (remaining - 1 === WINGS_AT) expect([blue,red]).toEqual([3,2]);
    }
    expect([blue, red, playerTurnsRemaining(0)]).toEqual([25,24,0]);
  });
  it("blocks even an instant rival until arrival, combat and the reading pause finish", () => {
    expect(PLAYER_RESULT_MS).toBeGreaterThanOrEqual(1500);
    for (const [moving, fighting, pending] of [[1,0,0],[0,1,0],[0,0,1]])
      expect(rivalMayRespond(moving,fighting,Boolean(pending),0,10000)).toBe(false);
    expect(rivalMayRespond(0,0,false,PLAYER_RESULT_MS,1499)).toBe(false);
    expect(rivalMayRespond(0,0,false,PLAYER_RESULT_MS,PLAYER_RESULT_MS)).toBe(true);
  });
  it("adds three to two friendly guards up to the actual site cap", () => {
    expect(resolveClash(marchCapacity(3,"outpost",2,true),2,true).finalTroops).toBe(5);
    expect(resolveClash(marchCapacity(3,"home",2,true),2,true).finalTroops).toBe(4);
  });
  it("distinguishes ordinary 3 vs 2, bridge stalemate, archers and a real recapture", () => {
    const attackers = Array(3).fill("pikeman");
    const guards = Array(2).fill("pikeman");
    const first = resolveMarch(attackers, guards);
    expect(first).toMatchObject({captured:true, finalTroops:1, attackerFalls:2, roster:["pikeman"]});
    expect(resolveMarch(guards, first.roster)).toMatchObject({captured:true,finalTroops:1});
    const bridge = resolveMarch(attackers, guards, [], {defenderBonus:1});
    expect(bridge).toMatchObject({captured:false,finalTroops:0,attackerFalls:3});
    expect(battleReport("A","Ruby",true,false,0,3,2)).toContain("Ruby still controls A");
    expect(defenseNote(true,false)).toContain("bridge");
    expect(resolveMarch(attackers,["archer","archer"])).toMatchObject({captured:false,roster:["archer"]});
    expect(defenseNote(false,true)).toContain("Archers");
  });
  it("preserves mixed rosters when training switches, pauses and reaches capacity", () => {
    const site = {owner:"player" as const,monumentKind:"home" as const,troops:2,roster:["archer","pikeman"]};
    let progress = 0;
    for (let round=1; round<=7; round++) {
      if (round === 2) expect(setHomeTroopChoice(site,"player","archer")).toBe(true);
      if (round === 5) expect(setHomeTroopChoice(site,"player","pikeman")).toBe(true);
      const step = recruitmentStep(progress,12,round===3,site.troops>=4);
      progress = step.progress;
      if (step.recruited) Object.assign(site,produceHomeTroop(site,"player"));
      expect(site.troops).toBe(round<4 ? 2 : round<7 ? 3 : 4);
    }
    expect(site.roster).toEqual(["archer","pikeman","archer","pikeman"]);
    expect(produceHomeTroop(site,"player")).toBeUndefined();
  });
  it("unpacks a 14–18 score and prioritizes real offers over predicted threats", () => {
    expect(scoreDetail(14,12)).toBe("12 sites + 2 bonus = 14");
    expect(scoreDetail(18,15)).toBe("15 sites + 3 bonus = 18");
    expect(courtAlert(false,false,"Home B")).toBeUndefined();
    expect(courtAlert(false,false,"Home B",2)).toContain("2 pikemen");
    expect(courtAlert(false,true,"Home B",2)).toContain("route");
    expect(courtAlert(true,true,"Home B",2)).toContain("border");
  });
  it.each([
    ["hey ruby what should i do next?", "advice"], ["i dont understand","advice"],
    ["why is it 14-18?", "score"], ["what did u just do?", "rival"],
    ["i moved 3 pikemen and got zero","march"],["when do my archers spown?", "training"],
    ["can we stop fighting for two turns","peace"], ["can u leave my outpost A alone pls","protect"],
    ["what do you want from me","terms"], ["Move 3 from A to B", undefined],
    ["I offer 2 troops if you spare my castle", undefined], ["I don't want peace",undefined],
  ])("routes %s without turning a question into an order", (text, expected) => {
    expect(fieldQuestion(text!)).toBe(expected);
  });
  it.each(["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"])("keeps %s in character and avoids consecutive repeats offline", async opponent => {
    const state = {mode:"chat",opponent,playerTurnsLeft:49,monuments:[
      {name:"Castle",owner:"player",kind:"castle",troops:5},
      {name:"Palace",owner:"ruby",kind:"castle",troops:5},
    ]};
    let answer = await localDecision({...state,message:"Who are you?"}) as {reply:string;mind:unknown};
    expect(answer.reply).toContain(opponent);
    const replies = new Set<string>();
    for (let i=0;i<3;i++) {
      answer = await localDecision({...state,message:"hello",mind:answer.mind}) as typeof answer;
      replies.add(answer.reply);
    }
    expect(replies.size).toBe(3);
    expect(await localDecision({...state,message:"How many turns are left?"})).toMatchObject({reply:"You have 25 turns left."});
  });
});
