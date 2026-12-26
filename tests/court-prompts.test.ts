import { describe, expect, it } from "vitest";
import { advanceDiplomacyTurn, readDiplomacyState } from "../server/diplomacy-engine";
import { OPPONENT_PROFILES, rivalVoice } from "../server/rival-profiles";
import { courtPrompt, fieldQuestion, showCourtPrompt, type CourtSituation } from "../src/battleReport";

describe.each(Object.values(OPPONENT_PROFILES))("$shortName initiates field chat", profile => {
  const voice = rivalVoice(profile);
  const base: CourtSituation = {
    turn: 6, remaining: 39, overtime: false, gap: 0, previousGap: 0,
    diplomacy: readDiplomacyState({turn:6}), castle: false, canPropose:true,
  };
  const prompt = (s: Partial<CourtSituation>) => courtPrompt(profile, {...base,...s});
  it("leaves quiet rounds alone and prioritizes real decisions over predictions", () => {
    expect(prompt({})).toBeUndefined();
    const pressure = {pressure:"Home B", threatened:"Home B"};
    expect(prompt({threatened:"Home B"})).toBeUndefined();
    expect(prompt(pressure)?.line).toContain("Home B");
    expect(prompt({...pressure, price:2})?.line).toContain("2 pikemen");
    expect(prompt({...pressure, price:2, canPropose:false})?.kind).toBe("pressure");
    const offers = {...pressure,price:2,convoy:"Hold Home B for 3 pikemen."};
    expect(prompt(offers)?.kind).toBe("convoy");
    expect(prompt({...offers,castle:true})?.line).toBe(voice.castleWarning);
    expect(prompt({...offers,castle:true,border:"Outpost A"})?.line).toContain("Outpost A");
  });
  it("uses the real deal clock and forgets expired and superseded warnings", () => {
    for (const clause of [{kind:"ceasefire"},{kind:"spare",from:"ruby",monument:"P-B"}]) {
      const diplomacy = readDiplomacyState({turn:6,deals:[{id:"deal-5-1",status:"active",proposedOnTurn:5,
        proposedBy:"player",clauses:[clause],expiry:{endsAfterTurn:6}}]});
      const scene = {diplomacy,castle:clause.kind==="ceasefire",gap:6,previousGap:6};
      expect(prompt(scene)?.line).toContain(voice.expiry);
      const next = advanceDiplomacyTurn(diplomacy).state;
      expect(prompt({diplomacy:next})).toBeUndefined();
      expect(prompt({...scene,diplomacy:{...diplomacy,turn:5}})).toBeUndefined();
    }
  });
  it("recognizes a fresh broken pledge once, even without a treaty id", () => {
    const diplomacy = {...base.diplomacy,history:[{type:"breached" as const,turn:5,summary:"Player crossed the NORTH BRIDGE."}]};
    expect(prompt({diplomacy})?.line).toBe(voice.breach);
    expect(prompt({diplomacy:{...diplomacy,turn:7}})).toBeUndefined();
  });
  it("tracks changes in the lead and never sells a pause on the last move", () => {
    expect(prompt({gap:-2})?.line).toContain("ahead by 2");
    expect(prompt({gap:0,previousGap:2})?.line).toContain("level");
    expect(prompt({gap:4,threatened:"Home B",price:2})?.line).toContain(voice.regroup);
    expect(prompt({gap:4,previousGap:4})).toBeUndefined();
    expect(prompt({gap:4,canPropose:false})?.kind).toBe("lead");
    expect(prompt({gap:4,remaining:3})?.kind).toBe("lead");
    expect(prompt({gap:4,remaining:1,castle:true})?.line).toContain(voice.lastCall);
    expect(prompt({remaining:1,overtime:true})?.line).toContain("overtime");
    expect(prompt({remaining:0,castle:true})).toBeUndefined();
  });
  it("keeps dismissal local, spaces nudges and lets urgent events through", () => {
    const a = prompt({pressure:"Outpost A"})!;
    expect(showCourtPrompt(a,a,[a.id])).toBe(false);
    expect(showCourtPrompt(prompt({turn:7,pressure:"Home B"})!,a,[a.id])).toBe(false);
    const repeat = prompt({turn:8,pressure:"Outpost A"})!;
    expect(repeat.line).toBe(a.line);
    expect(showCourtPrompt(repeat,a,[a.id])).toBe(true);
    expect(showCourtPrompt(prompt({turn:7,castle:true})!,a,[a.id])).toBe(true);
    const offer = prompt({border:"Home A"})!;
    expect(showCourtPrompt(prompt({border:"Home B"})!,offer,[offer.id])).toBe(true);
    expect(showCourtPrompt(prompt({turn:7,border:"Home A"})!,offer,[offer.id])).toBe(true);
  });
  it("routes every tactical follow-up to a question without changing diplomacy", () => {
    const before = structuredClone(base);
    for (const scene of [{castle:true},{gap:4},{gap:2},{gap:-2},{remaining:1},{pressure:"Home B"}]) {
      expect(["advice","danger","castle","peace"]).toContain(fieldQuestion(prompt(scene)!.question!));
    }
    expect(base).toEqual(before);
  });
});
