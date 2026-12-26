import { letterWords } from "./letter-words.js";
// Speech only. The model has no labels for actions, offers or consent.
const examples = {
    aim: ["plotting", "endgame", "what is your plan", "your strategy", "tell me the endgame", "are you plotting something", "whats your endgame", "explain the endgame here", "what are you scheming", "tell me your master plan", "what is your masterplan", "whats the big idea", "what are you plotting", "whats your strategy"],
    read: ["my habits", "what habits have you noticed", "am i predictable", "what patterns do you see", "how do i play", "what have you picked up about me", "what does my play style tell you", "spot any patterns in how i play", "do i seem predictable"],
    recall: ["where did my men go", "where is my army now", "where did my army end up", "remind me of my last march", "recap my last play", "where did my guys go", "what was my most recent move", "where did my last march go"],
    advice: ["any advice for a rookie", "give me some pointers", "got tactical advice", "what should i do", "got any pointers", "any tips for a beginner", "help me play better"],
    bait: ["are you luring me in", "is this a trap", "is it a setup", "is this your setup", "another setup", "are you laying a trap", "are you trying to bait me", "trying to lure me", "did you set me up"],
    repair: ["good graces", "how do i get your trust back", "get in your good graces", "how do i regain your trust", "am i back in your good graces", "get back in your good graces", "can we bury the hatchet", "how can i earn your trust", "can i make amends", "will you trust me again"],
    other: ["why did i lose my army", "what happened to my army", "my army disappeared", "what happened to my guys", "what is your name", "who is your leader", "where do my guys spawn", "how do i play again", "whats your score", "what is your kingdom", "how are you doing", "how are my guys doing", "how do i play this game", "what do you mean", "what is this", "what have you done", "how are you", "who are you", "how do i win", "do you see me", "does this work", "where did you go", "i trust you", "what is my score", "how do i end the game"],
};
function features(text) {
    const tokens = text.replace(/\br you\b/g, "are you").replace(/\b(?:exactly|actually|seriously|really|this time)\b/g, "").split(/\s+/);
    const grams = new Set(tokens.map(t => "=" + t));
    for (const word of tokens) {
        const padded = "^" + word + "$";
        for (let i = 0; i < word.length; i++)
            grams.add(padded.slice(i, i + 3));
    }
    return [...grams];
}
// Fit once per worker. Unit-length features keep long messages from dominating.
function train(examples) {
    const labels = Object.keys(examples);
    const weights = labels.map(() => new Map());
    function scores(x) {
        return weights.map(row => x.reduce((sum, g) => sum + (row.get(g) ?? 0), 0) / Math.sqrt(x.length));
    }
    const rows = labels.flatMap((label, y) => examples[label].map((line) => ({ x: features(line), y })));
    for (let epoch = 0; epoch < 16; epoch++) {
        for (const { x, y } of rows) {
            const mass = scores(x).map(Math.exp);
            const total = mass.reduce((a, b) => a + b);
            weights.forEach((row, i) => {
                const step = .55 * (Number(i === y) - mass[i] / total) / Math.sqrt(x.length);
                for (const g of x)
                    row.set(g, (row.get(g) ?? 0) + step);
            });
        }
    }
    return (s) => {
        const values = scores(features(s));
        const [best, second] = [...values].sort((a, b) => b - a);
        const label = labels[values.indexOf(best)];
        if (label !== "other" && best >= 2.1 && best - second >= 1.3)
            return label;
    };
}
const classify = train(examples);
export function speechTopic(s) {
    if (s.length < 7 || s.length > 100 || /\b(?:no|not|dont|never|fight|peace|ceasefire|treaty|expires|ends|rounds|turns|long|score|cost|spawn|price|payment|potion|gems|reinforce|retreat|capture|spare|pledge|cancel|refuse|sign|signed|confirm|conjure|yield|trade|terms|tribute|concede|quit|end turn|orders|unless|if|but|and|yes|accept|agree|reject|surrender|truce|offer|deal|pay|send|attack|give|take|protect|cede|withdraw|from|troops|castle|outpost|home|\d+)\b/.test(s))
        return;
    if (/\bmove\b/.test(s) && !/\b(?:last|previous|recent) move\b/.test(s))
        return;
    const topic = classify(s);
    if (topic === "bait" && !/\b(?:trap\w*|bait\w*|lur\w*|setup|set (?:me )?up|ambush\w*|trick\w*|decoy\w*|feint\w*)\b/.test(s))
        return;
    return topic;
}
// Read each claim separately. A threat and a claim of infiltration can coexist.
const claim = train({
    spies: ["i have a spy", "ive planted spies in your kingdom", "my agents have infiltrated the court", "my spies report", "my spies say", "my spies tell me", "i have spies in your realm", "ive got a spy in your kingdom", "my scouts say", "my spies", "i have spies", "ive got spies inside your court", "my agents are in your city",
        "i have a spy in your camp", "my spies are watching you", "i have eyes inside your walls",
        "my eyes are everywhere", "ive got people in your kingdom", "my informants tell me everything",
        "i have a mole in your palace", "my scouts report back", "ive got eyes on your army"],
    insider: ["your general works for me", "i bought your captain", "your guards are on my payroll",
        "one of your men talks to me", "your council answers to me", "your captain is my spy",
        "i bribed your guards", "your commander is in my pocket"],
    insult: ["youre an idiot", "youre a coward", "youre pathetic", "you are stupid", "your crown is a joke", "you fight like a child", "you fight like a coward", "you are a disgrace", "youre a lousy ruler", "you dont deserve that crown"],
    threat: ["i will beat you", "i can crush you", "ill beat you", "i will crush you", "ill kick your ass", "im going to destroy you",
        "i will wipe the floor with you", "ill burn your kingdom down", "ill take your crown",
        "youre finished", "watch out", "youre going down", "im coming for you", "youre a dead man"],
    study: ["i know how you battle", "i know the way you fight", "i know your tactics", "i know how you fight", "ive studied your strategy",
        "i know all your moves", "i can read you", "i know your every move", "i know how you play"],
    praise: ["you have my respect", "i admire your courage", "you fight well", "you fight like a lion",
        "youre a worthy opponent", "you are a great ruler", "i underestimated you", "i salute you",
        "you have earned my respect", "i admire how you fight", "i respect you", "you are formidable"],
    regret: ["i was out of line", "i went too far", "i shouldnt have said that", "sorry about the insults",
        "i take that back", "my apologies for the threat", "i regret saying that", "that was uncalled for"],
    weary: ["too many men have died", "weve both lost too many men", "im tired of fighting", "im sick of this war", "too many lives lost", "enough blood has been shed",
        "how many more must die", "i hate this war", "i dont want to fight anymore", "our people are suffering"],
    other: ["what are you doing", "your spies", "what did your scouts see", "i have a plan",
        "how do i beat you", "you have spies", "you will beat me", "my kingdom", "you have a spy",
        "ill help you", "i know", "what is your strategy", "i have an idea", "my guards", "you are right",
        "can you read me", "i have a question", "i will defend my kingdom", "i am watching you"],
});
export function battleClaims(text) {
    const found = new Set();
    for (const part of text.split(/[.!?,;\n]|\b(?:and|but|because)\b/i)) {
        const line = letterWords(part).replace(/\bhwo\b/g, "how");
        // A direct jab is different from quoting one or calling yourself a name.
        if (/^(?:(?:you|youre|you are|you r|your|are you|r you) (?:a |an |such a |actually |absolute |fucking ){0,2}(?:retard(?:ed)?|retart|moron|braindead|dumb bitch|bellend|stupid|slow or something)|(?:i bet )?your (?:family|parents|mother) regrets? (?:having|raising) you|what the fuck is wrong with you|you fight like (?:my|a) (?:nan|grandma|toddler)|do you (?:even )?have a brain|your (?:army|troops) (?:is|are) (?:ass|garbage|trash))$/.test(line)) {
            found.add("insult");
            continue;
        }
        if (/^(?:you fight like a coward|bravo genius you (?:left|lost|forgot|abandoned) .+|youre .*hiding behind a crown|(?:wow |nice |great |brilliant ).*(?:losing|getting crushed)|(?:(?:you|youre|you are|your|ur) (?:a |such a )?)?(?:dumbass|dogshit|noob)|go sit at the kids table|(?:youre|your|ur) a joke(?: man)?|go cry to (?:mommy|mama))$/.test(line) && !/\b(?:not|never|dont)\b/.test(line))
            found.add("insult");
        if (/^(?:you fought bravely|hats? off to you|you made that look easy|(?:cant lie )?that was impressive|you got (?:some )?(?:serious )?skills|i misjudged your ability)$/.test(line))
            found.add("praise");
        if (/^(?:i dont want to fight anymore|.*(?:bring|see) my (?:men|people|friends) (?:home|alive)|can we end this without more blood)/.test(line))
            found.add("weary");
        if (/^(?:i (?:spoke|wrote|said that) (?:in anger|out of anger)|i lost my temper|i was wrong to (?:mock|insult|belittle|doubt) you|that came out wrong|i didnt mean it like that)$/.test(line))
            found.add("regret");
        if (/^(?:better |you better )?sleep with one eye open$/.test(line))
            found.add("threat");
        if (/^(?:guess whos paying your (?:sentries|guards|men)|i know what goes on behind your doors)$/.test(line))
            found.add("insider");
        if (!line || /\b(?:no|not|never|dont|wont|cant|wouldnt|didnt|if|without|unless)\b|^(?:what|why|how|who|where|do|does|are|is|did|can|could|will|would|should)\b/.test(line))
            continue;
        if (/^you (?:have |have earned |earned )my respect$/.test(line))
            found.add("praise");
        if (/^(?:you (?:have|know|think|said)|your spies|i heard you)\b/.test(line))
            continue;
        const label = claim(line.replace(/^(my (?:spies|scouts|agents|informants)) (?:say|tell|report)\b.*$/, "$1"))
            ?? claim(line.split(" ").slice(0, 4).join(" "));
        // Word order matters for who made the threat and who claims the spies.
        if (/^(?:i|ive|we|weve) (?:have |got |have got |planted |sent )?(?:a |some |my )?(?:spy|spies|agents|informants|mole|eyes)\b/.test(line)
            || /^(?:my|our) (?:scouts?|spies|spy|agents?|informants?|moles?) (?:say|tell|report|are|have|know|read|reads|intercept(?:s|ed)?|steal|stole|copied|saw|watch(?:es|ed)?|follow(?:s|ed)?|found|infiltrated)\b/.test(line))
            found.add("spies");
        if (/^(?:i|we) (?:will|can|shall|am going to) (?:beat|crush|destroy|defeat) you\b/.test(line))
            found.add("threat");
        if (/^i know how you (?:play|fight|think)\b/.test(line))
            found.add("study");
        if (label === "spies" && !/\b(?:spies|spy|agents?|informants?|scouts?|mole|eyes|people|inside man)\b/.test(line))
            continue;
        if (label === "insider" && !/\b(?:me|mine|my|i|us|our|coin|money|bought|bribed)\b/.test(line))
            continue;
        if (label === "study" && !/\b(?:you|your)\b/.test(line))
            continue;
        if (label === "study" && !/\b(?:i|ive|we|weve)\b/.test(line))
            continue;
        if (label === "insult" && !/^you/.test(line))
            continue;
        if (label === "praise" && /coward|idiot|fool|stupid|trash|weak|pathetic/.test(line))
            continue;
        if (label === "regret" && !/^(?:i |im |sorry|my |that was uncalled)/.test(line))
            continue;
        if (label)
            found.add(label);
    }
    return found;
}
//# sourceMappingURL=speech-topic.js.map