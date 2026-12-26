import { expect, it } from "vitest";
import { battleClaims, speechTopic } from "../server/speech-topic";
import { letterWords } from "../server/letter-words";

const probes = {
  aim: [
    "what r u plotting this time", "ok whats the big master plan", "spill ur strategy pls",
    "what exactly is ur endgame", "whats ur endgme here tho", "what exactly are ya scheming",
    "so whats the masterplan rn",
  ],
  read: [
    "see a pattern in how i play yet", "am i super predictable", "what does my playstyle say about me",
    "you picked up on my habits yet", "how predictable have i been lately", "what have u picked up about how i play",
    "do u see any patterns in my marches",
  ],
  recall: [
    "recap that last move of mine", "yo where did my guys wind up", "remind me of my latest play",
    "where did my army go lol", "remind me where my last march went", "where did my guys just end up",
    "recap my most recent play pls",
  ],
  advice: [
    "any pointers for a noob", "got some tactical tips", "help me play smarter",
    "advice for a complete beginner pls", "got any tactical pointers for me", "got advce for a rookie like me",
    "any pointers on what i shld do",
  ],
  bait: [
    "is this all a trap", "r u trying to bait me here", "you trying to lure me over",
    "did u lay a trap", "are u trying to lure me in", "u laying a trapp for me",
    "is this a setup or what",
  ],
  repair: [
    "can i ever earn ur trust again", "how can i make amends now", "can we finally bury that hatchet",
    "how do i get into ur good graces", "how do i get back in your good graces", "any way i can regain ur trust",
    "can we bury the hatchet already",
  ],
  other: [
    "how many turns do i have", "whats your kingdom called", "is there any way to win",
    "are you angry", "what are the rules here", "is my army safe",
    "show me my score", "where did you learn that", "how do i train my army",
    "how do i get my gems back", "why did my army vanish", "my guys are stuck",
    "how many soldiers do i have", "lets talk about it", "how do i know you mean it",
    "are you laying siege", "i dont want advice", "can i send troops",
    "i accept if", "how do i earn gems", "where did your army go",
    "when do i get to play", "what does this mean", "what did your guys just do",
  ],
};

for (const [expected, questions] of Object.entries(probes)) {
  it.each(questions)(expected + " | %s", question => {
    expect(speechTopic(letterWords(question)) ?? "other").toBe(expected);
  });
}

it("separates mixed speech without reversing the speaker or losing negation",()=>{
  expect([...battleClaims("I know hwo you fight and I have spies in your kingdom. Watch out..")]).toEqual(["study","spies","threat"]);
  for (const line of ["do you have spies in my kingdom?", "my guards", "you beat me", "i never had spies", "before that?", "still think that was smart?"])
    expect([...battleClaims(line)]).toEqual([]);
});

it("keeps casual speech separate from traps and personal attacks",()=>{
  expect(speechTopic("this is putting me to sleep")).toBeUndefined();
  for (const text of ["im a noob","any pointers for a noob","im a dumbass"])
    expect(battleClaims(text).has("insult")).toBe(false);
  expect(battleClaims("ur a joke man").has("insult")).toBe(true);
});

it("distinguishes direct slurs from self-criticism, quotation and denial",()=>{
  for (const text of ["you retard","u retart","r u retarded","u r a moron","i bet ur family regrets having u","you fight like my nan"]) {
    expect([...battleClaims(text)],text).toEqual(["insult"]);
  }
  for (const text of ["im such a retard","he said you were a moron","i didnt call you a retard","you called me a retard"])
    expect(battleClaims(text).has("insult"),text).toBe(false);
});
