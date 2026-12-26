import { negotiationGrammar, courtGrammar, localOpenings, frontierLetterGrammar, marchGrammar } from "../server/court-models";
import { expect, it } from "vitest";
import { frontierIds, frontiers } from "../server/frontiers";
import { isOpponentId, opponentProfile, profileByVoice, rivalVoice } from "../server/rival-profiles";
import { SOVEREIGN_CHAIN } from "../src/campaignProgress";
import { rulers, worldRealms } from "../src/components/island-terrain";
import kit from "../src/assets/sea-courts.json";

it("keeps campaign, atlas, dialogue and Blender models aligned", () => {
  expect(SOVEREIGN_CHAIN).toEqual(rulers);
  expect(frontierIds).toHaveLength(10);
  const voices = frontierIds.map((id, i) => {
    const region = frontiers[id];
    const profile = opponentProfile(id);
    expect(isOpponentId(id)).toBe(true);
    expect(profileByVoice(profile.voiceName)?.id).toBe(id);
    expect(worldRealms[rulers.indexOf(id) + 1].color).toBe(region.color);
    for (const key of [region.realm, "house" + i]) {
      const [vertices, triangles] = kit[key as keyof typeof kit];
      expect(vertices.length % 3).toBe(0);
      expect(triangles.length % 4).toBe(0);
      expect(triangles.every((n, j) => n >= 0 && n < (j % 4 === 3 ? 10 : vertices.length / 3))).toBe(true);
    }
    return rivalVoice(profile);
  });
  for (const key of ["spyClaim", "spyThreat", "truceJab", "strategy", "intro", "cut", "challenge"] as const) {
    expect(new Set(voices.map(voice => voice[key])).size, key).toBe(frontierIds.length);
  }
});

import { initialCognitionFor } from "../server/rival-profiles";
import { protectionCost } from "../server/diplomacy-engine";
import { answerSeal, settleVow, sealTone, withdrewSpies } from "../src/royalLetters";
import type { ChatLine } from "../server/ruby-mind";

it.each(frontierIds)("%s remembers retractions, suspicion and the price of a broken seal", async id => {
  const profile=opponentProfile(id);
  const initial=initialCognitionFor(id);
  const claim="My best spy goes by Finch.";
  const bluff="lol jk, made it all up. no spies.";
  const history:ChatLine[]=[{from:"player",text:claim,tone:"spies"}];
  const admission=await answerSeal(profile,bluff,"personal",2,initial,history,[],0);
  expect(admission.letter.tone).toBe("regret");
  expect(admission.letter.reply).toBe(frontiers[id].dialogue.afterBluff);
  history.push({from:"player",text:bluff,tone:admission.letter.tone});
  const recall=await answerSeal(profile,"Was my spy real or a bluff?","personal",3,admission.mood,history,[admission.letter],0);
  expect(recall.letter.reply).toMatch(/Finch was a bluff/);
  const jab=await answerSeal(profile,"ur a fucking clown","personal",1,initial,[],[],0);
  expect(jab.letter.reply).toBe(frontiers[id].dialogue.cut);
  const praise=await answerSeal(profile,"actually, your tactics are brilliant","personal",2,jab.mood,[],[jab.letter],0);
  expect(praise.letter.tone).toBe("praise");
  expect(praise.mood.trust).toBe(jab.mood.trust);
  const apology=await answerSeal(profile,"I’m sorry I called you a clown.","reinforce",3,praise.mood,[],[jab.letter,praise.letter],0);
  expect(apology.letter.tone).toBe("regret");
  expect(apology.mood.trust).toBeGreaterThan(jab.mood.trust);
  expect(apology.mood.trust).toBeLessThan(initial.trust);
  for(const kind of ["attack","reinforce"] as const) {
    const result=settleVow([apology.letter],apology.mood,kind,"Outpost E",profile)!;
    expect(result.outcome).toContain(frontiers[id].dialogue[kind==="attack"?"broken":"kept"]);
    expect(protectionCost("outpost",1,result.mood)).toBe(kind==="attack"?3:1);
  }
});

it("keeps denials, quotations, sarcasm and questions distinct",async()=>{
  for(const line of ["I never lied about spies.","She said I made it all up. No spies.", "What if I lied about my spies?", "I didn't say I lied about spies."])
    expect(withdrewSpies(line)).toBe(false);
  expect(await sealTone("your tactics are brilliant 🙄")).toBe("sarcasm");
});

it.each(frontierIds)("%s uses the same fixed openings locally and in hosted grammar", id => {
  const role=frontiers[id].archetype;
  const letters=(["insult","reversal","apology"] as const).map(kind=>frontierLetterGrammar(id,kind)!);
  const marches=[marchGrammar(role,false,false,id),marchGrammar(role,false,true,id),marchGrammar(role,true,false,id)];
  for(const grammar of [...letters,...marches,negotiationGrammar(role,true),negotiationGrammar(role,false),negotiationGrammar(role,false,id)]) {
    const opening=localOpenings.get(grammar)!;
    expect(courtGrammar).toContain(grammar);
    expect(grammar).toBe(opening.grammar.replace("root ::= ","root ::= ("+JSON.stringify(opening.prefix)+") "));
    expect(opening.prefix.match(/\bSITE\b/g)?.length??0).toBe(marches.includes(grammar)?1:0);
  }
});
