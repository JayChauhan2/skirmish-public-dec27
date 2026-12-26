import { readRubyCognition } from "./ruby-cognition.js";
import { battleClaims, speechTopic } from "./speech-topic.js";
import { letterWords as words, rulerName } from "./letter-words.js";
import { activeDeals, activeProtectedMonuments, playerPromisedMonuments } from "./diplomacy-engine.js";
import { forecastPlayer, readFollowThrough, readMarchEvents, retakeEstimate, defenseEstimate } from "./player-trajectory.js";
import { opponentProfile, rivalVoice, retorts } from "./rival-profiles.js";
// Only speech. Never infer consent, a quantity, or a target from an earlier letter.
const earlier = /^(?:and |what about )?(?:(?:the |my )?(?:move |march |one )?before (?:that|it|then)|(?:the |my )?(?:previous|earlier) (?:one|move|march))$/;
const proof = /^(?:(?:ok|then) )?(?:prove it|show me|show me the evidence|back (?:it|that) up|how do you know|give me an example|what makes you so sure)$/;
const pushback = /^(?:i (?:dont|do not) buy (?:that|it)|that makes no sense|why there|why that one|dont change the subject|give me a straight answer|answer me|stop dodging|why are you dancing around my question)$/;
const predictionQuestion = /^(?:what (?:do you think |would you guess )?(?:ill|i will|im going to) (?:hit|attack|do|take)(?: next)?|what(?:s| is) my next (?:target|move)|what will i (?:attack|take|hit|do) next|where (?:will i|am i going to) (?:go|hit|attack|strike)(?: next)?|predict my next move|can you (?:guess|read|predict) my next (?:target|move)|what have you learned from my (?:moves|marches))$/;
function topic(text) {
    const greeting = /^(?:hi|yo+|hey+|hello|sup|wassup)[ ,!]+([a-z ]+?)[!?. ]*$/i.exec(text);
    if (greeting && (rulerName(greeting[1]) || /^(?:man|mate|there|dude|bro)$/i.test(greeting[1])))
        return "hello";
    const s = words(text).replace(/^(?:nah |no )?(?:im asking about |i mean |i meant )/, "");
    if (/^(?:which (?:one|outpost) did i (?:attack|reinforce)|(?:do you (?:even )?remember )?where i sent my (?:guys|troops|men)|where did i send my (?:guys|men|troops))$/.test(s))
        return "recall";
    if (/^(?:(?:youre wrong )?i was setting a trap|could you tell (?:that|it) was a (?:trap|feint)|i think youre baiting me|are you baiting me)$/.test(s))
        return "bait";
    if (predictionQuestion.test(s))
        return "read";
    if (earlier.test(s) || /^(?:what did you see me do|(?:are you|you) (?:even )?paying attention|you said i (?:attacked|reinforced) where|where did i (?:attack|reinforce)(?: last)?)$/.test(s))
        return "recall";
    if (/^(?:what if (?:that|it|this) (?:was|is) (?:a )?(?:bait|decoy|trap|feint)|did you (?:fall for it|take the bait)|(?:that|it) was (?:a )?(?:decoy|bait|feint|trap))$/.test(s))
        return "bait";
    if (/^(?:are we (?:square|cool|good|even)(?: or nah)?|are you still holding (?:it|that) against me)$/.test(s))
        return "reconcile";
    if (/^(?:what (?:do|would) you (?:want|need|get) in return|what would it take|what do i give you|what would you take|what will it cost me)$/.test(s))
        return "exchange";
    if (/^(?:can i (?:get|have) (?:some |a little )?(?:space|time)|(?:time |i need time )?to (?:regroup|rebuild|recover)|let me (?:regroup|rebuild)|give me some space)$/.test(s))
        return "mercy";
    if (/^(?:would|will|can) you (?:keep your (?:end|word|promise)|honou?r (?:it|that|the deal))$/.test(s))
        return "distrust";
    if (/^(?:and )?what (?:does|did) (?:that|it) tell you$/.test(s))
        return "read";
    if (/^(?:what (?:do|would) you stand to gain|whats your end game|what are you really after)$/.test(s))
        return "aim";
    if (/\b(?:your (?:angle|plans|play here|real reason|next play|agenda)|what are you (?:getting|trying to get) (?:out of|outta)|what are you up to|what are you playing at|whats in it for you)\b/.test(s))
        return "aim";
    if (/\b(?:open book|read me like|see (?:right )?through me|watching my moves|how did you know|figured me out|what makes you so sure)\b/.test(s))
        return "read";
    if (/\b(?:stab me in the back|backstab|playing me|double cross|sell me out|betray me|your word worth|trust you|i dont buy it)\b/.test(s))
        return "distrust";
    if (/\b(?:call it even|bury the hatchet|clean slate|water under the bridge)\b/.test(s))
        return "repair";
    if (/\b(?:i need a breather|room to breathe|time to (?:breathe|regroup|rebuild)|a (?:minute|second) to breathe|i need (?:some )?time|breathing room|back off|lay off)\b/.test(s))
        return "mercy";
    if (/\b(?:im cooked|am i cooked|how bad is it|last chance|what would you (?:have done|do differently)|in my shoes)\b/.test(s))
        return "advice";
    if (/^(?:my (?:last )?(?:move|march)|what did i just do)$/.test(s))
        return "recall";
    if (/^(?:a deal|bargaining|the deal|your terms|whats the catch|terms|the price)$/.test(s))
        return "bargain";
    if (/^(?:your strategy|your moves?|your plan)$/.test(s))
        return "aim";
    if (/^(?:hi|hello|yo|hey|sup|wassup|whats up|good (?:morning|evening)|greetings)(?: (?:there|bro|man|mate|dude))?$/.test(s))
        return "hello";
    if (/^(?:good luck|gl|glhf|gg|ggs|good game|well played)(?: have fun| wp)?$/.test(s))
        return "sportsmanship";
    if (/\b(?:bad|terrible|stupid|awful|dumb|horrible|not a good) (?:move|play|call|shot)\b/.test(s))
        return "criticism";
    if (/^(?:i (?:dont|cant) (?:trust|believe) you|can i trust you|why should i trust you)$/.test(s))
        return "distrust";
    if (/^(?:i thought we were friends|are we (?:still )?friends|arent we friends|youre my friend)$/.test(s))
        return "friends";
    if (/^(?:you played me|you tricked me|you fooled me)$/.test(s))
        return "tricked";
    if (/^do you regret (?:it|that)$/.test(s))
        return "regret";
    if (/^(?:you sound like a (?:bot|robot)|are you (?:a |an )?(?:bot|robot|ai))$/.test(s))
        return "bot";
    if (/^(?:did you (?:just )?compliment me|was that a compliment)$/.test(s))
        return "compliment";
    if (/^(?:i dont like you|im not scared of you)$/.test(s))
        return "challenge";
    if (/^(?:what would you do (?:in my shoes|if you were me|in my place)|any tips for me)$/.test(s))
        return "advice";
    if (/^(?:do you (?:even )?remember (?:what i did|my last move)|what did i do last)$/.test(s))
        return "recall";
    if (/^(?:i (?:messed|screwed) up|that was my fault|sorry|my fault|i owe you an apology)\b/.test(s))
        return "sorry";
    if (/\b(?:make (?:this|it|things) right|earn (?:it|your trust) back)\b/.test(s))
        return "repair";
    if (/\bi kept (?:my word|my promise|our deal|my end)\b/.test(s))
        return "kept";
    if (/^(?:(?:do|would|could) )?you (?:even |still )?like me\b/.test(s))
        return "like";
    if (/^(?:thanks|thank you|ty|thx|cheers|appreciate it)\b/.test(s))
        return "thanks";
    if (/\b(?:nice|good|great|smart|clever|sick|clean|solid|sweet) (?:one|move|play|shot|save|call)\b/.test(s))
        return "respect";
    if (/\b(?:are you|you|r you|your|youre) (?:actually |really |not )?(?:scared|afraid|nervous|terrified)\b/.test(s))
        return "fear";
    if (/\b(?:you|your|youre) (?:just )?(?:bluffing|capping)\b/.test(s))
        return "bluff";
    if (/^(?:are you (?:still )?(?:mad|angry|upset)(?: at me| with me)?|(?:does that mean |do )?you hate me|do you like me)\b/.test(s))
        return "feelings";
    if (/\b(?:your (?:biggest |greatest )?weakness|how (?:can|do) i beat you|what scares you)\b/.test(s))
        return "weakness";
    if (/^(?:how (?:can|do) i (?:make (?:it|this) up to you|win (?:back )?your trust|fix (?:this|things)|earn (?:back )?your trust)|can we (?:start over|start fresh|try again)|are we (?:cool|good|even)|can you trust me again)\b/.test(s))
        return "repair";
    if (/^(?:i (?:am |was )?(?:so )?(?:sorry|wrong)|im (?:really |so )?sorry|my bad|forgive me|can you forgive me|i apologize|give me another chance)\b/.test(s))
        return "sorry";
    if (/\b(?:trust me|trust us|earn your trust|believe me|you trust|my word|i lied|i betrayed you|my promises?|i kept my end|my reputation|you remember (?:our|my) (?:deal|promise))\b/.test(s))
        return "trust";
    if (/\b(?:give me a break|show (?:me )?mercy|go easy|leave me alone|mercy|spare me|stop attacking me|dont (?:hurt|attack|kill) me|lets be friends|be my friend|be allies|work together|on (?:your|my) side)\b/.test(s))
        return "mercy";
    if (/\b(?:bluffing|bluff|cap|capping|coward|scared|afraid|weak|pathetic|suck|trash|hate you|youre finished|youre dead|you will lose|youll lose|you cant win|you cant beat me|ill (?:destroy|beat|crush|burn|end) you|im (?:gonna|going to) (?:win|destroy you|beat you))\b/.test(s))
        return "challenge";
    if (/\b(?:gg|good game|well played|nice (?:one|move|play|shot)|respect you|youre (?:good|smart|clever|tough)|thank you|thanks|i like you)\b/.test(s))
        return "respect";
    if (/\b(?:your (?:plan|goal|motive|endgame|strategy|game plan)|what (?:are you (?:after|planning)|do you really want)|why (?:are you (?:so )?(?:aggressive|defensive|hostile)|fight|are we fighting|are you (?:here|fighting)))\b/.test(s))
        return "aim";
    if (/\b(?:my (?:strengths?|strong points?)|what are you hiding|read me|predict me|whats my tell|what gave me away|do i have a tell|what am i going to do next|can you predict my next move|figured me out|what (?:did|have) (?:you|your scouts) (?:notice|see|seen|learn|learned|find)|my (?:weakness|mistake|biggest mistake|blind spot)|am i predictable|what am i doing wrong|what do you think of me)\b/.test(s))
        return "read";
    return speechTopic(s);
}
function lossOfKin(line) {
    const kin = /\bmy (?:little |older |younger |best )?(brother|sister|father|mother|son|daughter|husband|wife|friend|cousin|dad|mom)\b/.exec(line);
    if (!kin)
        return;
    const before = line.slice(0, kin.index), after = line.slice(kin.index + kin[0].length);
    if (!before && /^ (?:died|fell in battle|was killed|is dead|never came home)\b/.test(after))
        return kin[1];
    if (/^(?:i (?:just )?(?:lost|buried)|you killed) $/.test(before) && /^(?:$| (?:in (?:battle|combat|the war|the fighting)|at (?:war|the gates)|yesterday|today|last (?:night|week|month|year)|during the (?:war|siege|battle))\b)/.test(after))
        return kin[1];
}
export function rulerReply(text, rival, mind, diplomacy, events, state, preference, truce, pending, cognition) {
    const sites = state.monuments ?? [];
    // Leave concrete orders, named terms and rule questions to their own readers.
    const s = words(text);
    if (/^(?:what if i dont trust (?:you|them)|i dont trust (?:your )?(?:spies|scouts))$/.test(s))
        return truce ? "Check the active truce. Neither of us can attack while it lasts." : "Check the battle record. My scouts can describe your moves, but you decide what to believe.";
    const { memory } = diplomacy;
    const history = mind.chat ?? [];
    const letters = history.filter(line => line.from === "player").slice(-10);
    const player = letters.map(line => words(line.text));
    const priorWords = player.at(-1) ?? "";
    const profile = opponentProfile(rival);
    const voice = rivalVoice(profile);
    const recent = history.filter(line => line.from === "ruby").slice(-32).map(line => line.text);
    const firstFresh = (...lines) => lines.find(line => !recent.includes(line)) ??
        lines.reduce((oldest, line) => recent.lastIndexOf(line) < recent.lastIndexOf(oldest) ? line : oldest);
    const record = memory.playerBrokeDeals ? voice.breach : memory.playerHonoredDeals ? voice.honor : voice.trust;
    const terms = pending ? "My offer still stands. Read the terms before you decide."
        : truce ? "Our truce already protects both sides. Use it to reinforce."
            : "Ask for a border deal to spare one site each, or propose a truce.";
    const marches = readMarchEvents(events);
    const moves = marches.slice(-4);
    const attacks = moves.filter(m => m.kind === "attack").length;
    const last = moves.at(-1);
    const site = sites.find(m => m.name === last?.target);
    function siteLabel(site, kind = site?.kind) {
        const label = site?.displayName;
        if (!label)
            return "that " + (kind ?? "site");
        return /^[a-z]\d*$/i.test(label) && kind !== "castle"
            ? (kind === "home" ? "Home " : "Outpost ") + label : label;
    }
    const place = (move) => siteLabel(sites.find(m => m.name === move.target), move.targetKind);
    const describe = (move) => (move.kind === "attack" ? "attacked " : "reinforced ") + place(move);
    const observation = last ? "You " + describe(last) + "." : "I haven’t seen you march yet.";
    const previous = moves.at(-2);
    const sequence = previous && last ? "You " + describe(previous) + ", then " + describe(last) + "." : observation;
    const detail = last ? observation + " " + voice.interpretation : observation + " " + voice.aim;
    const kept = memory.playerHonoredDeals;
    const broken = memory.playerBrokeDeals;
    const evidence = kept || broken ? `I remember our deals. ${kept} kept and ${broken} broken.`
        : "We haven’t settled a deal yet. I’m still getting to know you.";
    // Resolve references against live garrisons. Keep U as a map label.
    const namedSite = (raw) => /^(who (?:owns|holds|controls)|did i (?:take|capture)|do i (?:own|hold)|how many (?:guys|troops|guards|men|soldiers) (?:are )?(?:at|in|on)|can i trust (?:you|u) to leave|(?:no )?i (?:mean|meant)) ((?:(?:outpost|home) )?[a-z]\d*|castle|palace)(?: alone| now)?$/.exec(words(raw, true));
    const followSite = /^(?:how many (?:men |guys |troops |guards |soldiers )?(?:are |did i leave )?there(?: now)?|who(?:se is it| (?:owns|holds|controls) (?:it|that|the place)(?: now)?)|(?:do i|do you) (?:still )?hold it|(?:do you )?(?:still )?think that was (?:smart|wise)|what makes you think i care about it|would you risk losing it|what if i (?:leave|abandon) it)$/;
    const named = namedSite(text);
    if (named || followSite.test(s)) {
        let label = named?.[2];
        let query = s;
        let offset = 1;
        let focus;
        for (const line of letters.slice().reverse()) {
            const msg = words(line.text);
            const earlierSite = namedSite(line.text);
            if (label) {
                if (earlierSite && /i (?:mean|meant)/.test(query))
                    query = earlierSite[1];
                break;
            }
            if (earlierSite) {
                label = earlierSite[2];
                break;
            }
            if (followSite.test(msg) || topic(msg) === "bait" || proof.test(msg))
                continue;
            if (earlier.test(msg)) {
                offset++;
                continue;
            }
            if (topic(msg) === "recall" || /^(?:what was|where was) my last (?:move|march)$/.test(msg)) {
                const kind = /attack/.test(msg) ? "attack" : /reinforce/.test(msg) ? "reinforce" : undefined;
                const index = kind ? marches.findLastIndex(move => move.kind === kind) : marches.length - 1;
                focus = marches[index - offset + 1];
            }
            break;
        }
        const matches = sites.filter(site => {
            if (!label)
                return site.name === focus?.target;
            const display = site.displayName?.toLowerCase();
            return display === label || (site.kind === "home" || site.kind === "outpost") &&
                (site.kind + " " + display === label || display === site.kind + " " + label);
        });
        const current = matches.length === 1 ? matches[0] : undefined;
        if (!current)
            return "Which place do you mean? Name the outpost or ask about your last move.";
        const name = siteLabel(current, focus?.targetKind);
        const owner = current.owner === "player" ? "You hold " : current.owner === "ruby" ? "I hold " : "Neither of us holds ";
        const count = current.troops + (current.troops === 1 ? " soldier" : " soldiers");
        if (/^how many/.test(query))
            return name + " has " + count + " now.";
        const protectedSite = activeProtectedMonuments(diplomacy).includes(current.name);
        if (/^can i trust/.test(query)) {
            if (truce)
                return "Our truce protects " + name + " until it ends.";
            return protectedSite ? "I’ve promised to spare " + name + " while our deal lasts." : "I haven’t promised to spare " + name + ".";
        }
        if (/^did i/.test(query)) {
            const march = marches.slice().reverse().find(move => move.target === current.name);
            return march ? "You " + describe(march) + ". " + owner + name + " now." : owner + name + " now. I have no march there on record.";
        }
        if (named || /^(?:who|do (?:i|you) )/.test(query))
            return owner + name + ".";
        if (/smart|wise/.test(s))
            return owner + name + ". " + (current.owner === "player"
                ? "Worth it if the place you marched from can still hold." : "Was drawing me there worth the cost?");
        if (/care/.test(s))
            return focus ? "I saw you spend a march on " + name + ". I could be wrong about why." : "I’m guessing. What would you defend instead?";
        if (current.owner !== "player")
            return owner + name + ". Do you mean giving up the fight for it?";
        if (/risk/.test(s))
            return current.kind === "castle" ? "I’d keep the castle guarded." : "For a castle, yes. For another outpost, I’d keep " + name + ".";
        return (truce || protectedSite ? "When protection ends, I’ll watch for a way into " + name + "." : "Leave " + name + " thin and I’ll watch for a way in.");
    }
    if (/^what (?:happens )?if i attack anyway$/.test(s)) {
        if (truce)
            return "You can’t attack until the truce ends. You can still reinforce.";
        return playerPromisedMonuments(diplomacy).length ? "Attack a site you promised to spare and I’ll remember the breach." :
            "There’s no truce stopping you. Check the defenders before you commit.";
    }
    if (s === "you said i was predictable")
        return previous ? "A pattern is a hunch. " + sequence + " Will you do it again?" : "I need more than one march to predict you.";
    if (s === "how about this game")
        return sequence + " " + (previous ? voice.interpretation : "That’s too little to call a pattern.");
    const fixing = /^how (?:can|do) i fix that$/.test(s) && /weak/.test(priorWords);
    if (fixing || /^(?:where am i weak|whats my weak spot)$/.test(s)) {
        const blue = sites.filter(site => site.owner === "player" && site.displayName).sort((a, b) => a.troops - b.troops);
        const thin = blue[0];
        if (thin && thin.troops < blue.at(-1).troops) {
            if (fixing)
                return "Reinforce " + siteLabel(thin) + " if you can spare the troops. Check what that leaves behind.";
            return siteLabel(thin) + " has " + thin.troops + (thin.troops === 1 ? " guard. " : " guards. ") + voice.advice;
        }
        return firstFresh(voice.advice, voice.tradeoff, voice.weakness);
    }
    // A verdict on a move contains no troop order. Match the entire remark.
    if (/^(?:wow |oh )?(?:what a |such a |that was a )?(?:genius|great|brilliant|clever|smart|nice|good) move$/.test(s)) {
        if (!text.includes("🙄"))
            return firstFresh(voice.movePraise, voice.compliment, voice.fondness);
        if (s === priorWords && recent.at(-1) === voice.movePraise)
            return voice.takeBack;
        return firstFresh(voice.dry, voice.laugh);
    }
    if (/^(?:a )?round of applause for (?:losing|abandoning) your (?:entire |whole )?(?:flank|army|castle|kingdom)$/.test(s))
        return firstFresh(voice.dry, voice.cut);
    if (/^(?:was (?:every other candidate|everyone else) (?:dead|busy|unavailable) when they (?:picked|chose|crowned) you|were you (?:really )?their last choice)$/.test(s))
        return firstFresh(voice.lastChoice, voice.cut);
    // These hypothetical prices and transformations contain no actual offer.
    if (/^(?:id|i would) give anything to (?:see|have) my (?:men|people|friends|soldiers) (?:alive|back)(?: again)?$/.test(s))
        return truce || pending ? terms : firstFresh(voice.weary, voice.pauseReason);
    if (/^would you (?:still )?(?:love|like) me if i (?:was|were|became) a worm$/.test(s))
        return voice.worm;
    const lastAnswer = recent.at(-1);
    if (lastAnswer === voice.ducks && /^(?:(?:what if )?they (?:can |will )?pay(?: rent)?|yes they do|in silver)$/.test(s))
        return voice.rent;
    if (/^(?:did|do) you miss me$/.test(s))
        return voice.missed;
    if (/^what did i (?:just |last )?tell you$/.test(s) && battleClaims(priorWords).has("spies"))
        return "You said you had spies in my court. I remember the claim. I’m still waiting for proof.";
    // Keep conversational inference out of orders and treaty decisions.
    if (s === "what if im lying" || !/\b(?:truce|peace|treaty|ceasefire|surrender|deal|offer|accept|agree|reject|sign|attack|send|move|march|order|pay|give|withdraw|conjure|cast|turns?|rounds?|unless|if|spare|tribute|cede|pledge|protect|transfer|reinforce|yield|gems?|terms|trade|yes|confirm|cancel)\b/.test(s)) {
        // A correction belongs to the immediately preceding exchange. It cannot undo a pact.
        if (/^(?:thats not what i (?:said|meant)|i didnt say that|not what i meant|you got me wrong|you misread me)$/.test(s))
            return firstFresh("Then I read you wrong. What did you mean?", "Let’s try again. What did I miss?");
        if (/^(?:im not being sarcastic|i (?:wasnt|was not) (?:being )?(?:sarcastic|ironic)|i meant (?:it|that) sincerely|that was a compliment|i meant (?:that|it) as a compliment|i (?:didnt|dont) mean (?:it|that) as an insult)$/.test(s))
            return /compliment/.test(s) || lastAnswer === voice.doubtPraise ? voice.compliment : "Fair enough. I’ll take you at your word on that.";
        if (/^(?:are you (?:being )?sarcastic|(?:was that|is this) sarcasm|did you (?:really )?mean (?:that|it))$/.test(s)) {
            if (lastAnswer && [voice.dry, voice.irony, voice.laugh, voice.jester, voice.wit, voice.rent].includes(lastAnswer))
                return "I was teasing. Did I go too far?";
            if (lastAnswer && [voice.care, voice.conscience, voice.compliment, voice.gentle, voice.grief].includes(lastAnswer))
                return "I meant every word.";
            return "Which part? I’d rather answer plainly than have you guess.";
        }
        if (/^my (?:brother|sister|father|mother|friend|son|daughter|wife|husband) (?:is (?:alive|fine|safe)|didnt die)$/.test(s))
            return "I’m glad to hear it.";
        if (/^i (?:(?:really|still) )?miss my (?:boy|girl|child|dad|mom|brother|sister|father|mother|friend|son|daughter|wife|husband)$/.test(s))
            return "What do you miss most about them?";
        if (/^i lost my (?:brother|sister|friend|son|daughter) (?:in (?:the |a )?crowd|at (?:chess|cards|dice))$/.test(s))
            return /crowd/.test(s) ? "Where did you last see them?" : "Demand a rematch. I would.";
        if (/^my (?:brother|sister|friend|son|daughter) (?:died|is dead)$/.test(s) && text.trim().endsWith("?"))
            return "I can’t confirm that. Who told you?";
        if (/^(?:i need a hint|give me a hint|any hints|got a hint)$/.test(s))
            return firstFresh(voice.advice, voice.tradeoff);
        if (/^(?:i need help|help me|can you help me|i need a hand)$/.test(s))
            return "What’s giving you trouble? Moving soldiers, scoring points, or making a deal?";
        if (/^who do you (?:admire|respect|look up to)$/.test(s))
            return "The captain who knows when to bring everyone home. It takes nerve to turn back.";
        if (/^(?:(?:that|you) made me (?:snort|laugh|giggle)|(?:that|this|you) (?:was|is|are) (?:really |so |absolutely )?(?:hilarious|funny))$/.test(s))
            return firstFresh(voice.laugh, voice.laughAgain);
        if (/^(?:i (?:feel|sound) (?:so |really )?(?:stupid|dumb|silly) (?:asking|saying) (?:this|that)|this (?:may|might) sound (?:dumb|stupid))$/.test(s))
            return firstFresh(voice.selfDoubt, voice.gentle);
        if (/^(?:dont laugh(?: at me)?|im serious|seriously|im being serious|im not joking|stop making fun of me)$/.test(s)
            && lastAnswer && [voice.selfDoubt, voice.learn, voice.laugh, voice.dry, voice.absurd, voice.oddAgain].includes(lastAnswer))
            return firstFresh(voice.gentle, "I won’t laugh. Go on.");
        if (/^(?:(?:its )?my first (?:game|battle|time)|first time playing|im (?:so |completely )?(?:lost|confused)|i dont know how to play|how do i play this game)(?: (?:and )?(?:im lost|here|help|any tips))?$/.test(s))
            return firstFresh(voice.learn, voice.advice);
        if (/^(?:i was (?:being )?(?:sarcastic|ironic|mocking you)|that was (?:sarcasm|irony)|ever heard of sarcasm|that wasnt a compliment)$/.test(s))
            return lastAnswer === voice.compliment || lastAnswer === voice.fondness ? voice.irony : voice.dry;
        if (/^(?:what did i lie about|(?:do you )?remember what i lied about|what was (?:my|the) bluff)$/.test(s)) {
            const index = recent.lastIndexOf(voice.confess);
            return index >= 0
                ? "The spies. You told me you’d made that up. I still won’t name my guards."
                : "I’m not sure which claim you mean. What did you make up?";
        }
        if (/^i (?:lied|was lying|bluffed|was bluffing) about (?:the |my )?(?:spies|spy|mole|informants)$/.test(s))
            return voice.confess;
        if (/^my (?:(?:little|younger|older|best) )?(?:son|daughter|mother|father|brother|sister|friend|husband|wife) never (?:came (?:home|back)|returned)(?: from (?:the )?(?:battle|war|front))?$/.test(s))
            return voice.missing;
        const kin = lossOfKin(s);
        if (kin && !text.includes("?"))
            return voice.bereaved.replace("{kin}", kin);
        const lossAge = player.slice(-6).reverse().findIndex((line, i) => {
            const reply = recent.at(-1 - i);
            if (reply === voice.grief || reply === voice.missing)
                return true;
            const kin = lossOfKin(line);
            return kin && reply === voice.bereaved.replace("{kin}", kin);
        });
        if (lossAge >= 0) {
            const age = /^(?:he|she|they) (?:was|were) (?:only |just )?([1-9]\d?)(?: years old)?$/;
            const years = age.exec(s)?.[1];
            if (years)
                return years + "." + (Number(years) < 25 ? " Far too young. I’m sorry." : " What do you remember most about them?");
            if (/^(?:what was (?:his|her|their) age|how old (?:was|were) (?:he|she|they))$/.test(s)) {
                const stated = player.slice(player.length - lossAge).findLast(line => age.test(line));
                return stated ? "You told me " + age.exec(stated)[1] + ". I was listening." : "You haven’t told me. How old?";
            }
            if (/^(?:do you (?:even |really )?care|does that (?:even )?matter to you)$/.test(s))
                return firstFresh(voice.care, voice.conscience);
        }
        if (/^(?:i (?:want|need|will have) (?:revenge|vengeance)|ill avenge (?:him|her|them))$/.test(s))
            return voice.revenge;
        if (/^(?:of losing my (?:men|army|soldiers|troops)|i dont want (?:them|my men|my soldiers) to die)$/.test(s))
            return truce || pending ? terms : firstFresh(voice.weary, voice.regroup);
        if (/^(?:but )?why(?: is that)?$/.test(s) && lastAnswer === voice.advice) {
            const thin = sites.filter(m => m.owner === "player").sort((a, b) => a.troops - b.troops)[0];
            return thin ? siteLabel(thin) + " has " + thin.troops + (thin.troops === 1 ? " guard. " : " guards. ") + "Count what stays behind before you risk another march." : voice.tradeoff;
        }
        const claims = battleClaims(text);
        if (/^how many ducks (?:can |could |would )?fit in (?:a|the|your|my) (?:castle|palace|tower)$/.test(s))
            return voice.ducks;
        if (/^(?:do you (?:poop|fart)|why is the sky blue|what is a potato)$/.test(s))
            return firstFresh(voice.absurd, voice.oddAgain);
        if (/^(?:can|could|will|would) you (?:do a (?:backflip|flip|cartwheel|handstand)|dance|juggle|stand on your head)$/.test(s))
            return voice.stunt;
        if (/^(?:you say|you said|you think) (?:im|i am) (?:weak|useless|pathetic)$/.test(s))
            return voice.accused;
        if (/^(?:you called me|did you (?:just )?call me|are you calling me|i was called|(?:he|she|they) (?:said you were|called you)) (?:an? )?(?:retard|moron|fool|idiot|loser|clown|dumb|stupid)$/.test(s))
            return /^(?:you |did you |are you )/.test(s) ? voice.accused : voice.hearsay;
        if (/^(?:youre not|you are not|i didnt call you|i never called you|im not calling you) (?:an? )?(?:retard|moron|idiot|fool|clown|stupid|dumb)$/.test(s))
            return "Good. Then we can talk plainly.";
        if (s === "are we the bad guys")
            return voice.conscience;
        if (s === "is this a joke to you")
            return "No. I have people out there too.";
        if (/^are my (?:troops|men|soldiers) (?:dumb|stupid|idiots)$/.test(s))
            return "They go where you send them. Where did you want them to be?";
        if (/^(?:what the (?:hell|fuck)|wtf)$/.test(s))
            return "Which part surprised you? My last move, or the score?";
        if (s === "who hurt you")
            return "How long have you got? We could start with my first fencing master.";
        if (s === "why are you like this")
            return voice.aim;
        if (/^(?:im |i am )(?:(?:such |an? )+)?(?:retard|retarded|moron|idiot|stupid|dumbass)$/.test(s))
            return firstFresh(voice.selfDoubt, voice.advice);
        if (/^your (?:captain|general|guard) is loyal to you$/.test(s))
            return "I’d like to think so. Why bring it up?";
        if (/^i have no eyes (?:on you|in your camp)$/.test(s))
            return "If you did, would you tell me?";
        if (/^i know how to fight$/.test(s))
            return voice.challenge;
        if (/^(?:youre going to get wrecked|youll get wrecked)$/.test(s))
            return voice.challenge;
        if (/^(?:im (?:just )?(?:yanking your chain|pulling your leg)|im winding you up|youre pretty funny.*|im just trolling|chill|relax)$/.test(s))
            return voice.laugh;
        if (/^(?:the only throne you deserve is|your throne is|you belong on) (?:an? |the )?(?:toilet|potty|dung heap|trash heap)$/.test(s))
            return firstFresh(voice.cut, voice.jester);
        if (/^(?:come |wanna |want to |lets )?(?:share|have|grab) (?:a |some )?(?:beer|ale|pint|drink|wine|tea|coffee)(?: with me| together)$/.test(s))
            return firstFresh(voice.friend, voice.fondness);
        if (/^(?:youd make a great friend|i get lonely too|i could use a friend)$/.test(s))
            return voice.friend;
        if (/^(?:i could do this in my sleep|im two steps ahead of (?:you|everyone))$/.test(s))
            return voice.brag;
        if (/^(?:im|i am) (?:just |only )?(?:a kid|a child|a beginner|a noob|new here|new to this)$/.test(s))
            return "Then here’s what I wish someone had told me. " + voice.advice;
        if (/^(?:did you leave the oven on|is the oven still on)$/.test(s))
            return "Oh, hell. I’ll send someone to the kitchens.";
        if (/^(?:why did the chicken cross|tell me a joke|make me laugh)\b/.test(s))
            return voice.joke;
        if (/^(?:do you have|have you got|you have) (?:any |a )?(?:pets?|cats?|dogs?)$/.test(s))
            return voice.pet;
        if (/^(?:what(?:s| is) your favou?rite colou?r|what colou?r do you like)$/.test(s))
            return voice.color;
        if (/^(?:are you married|do you have (?:kids|children|a wife|a husband))$/.test(s))
            return voice.private;
        if (/^(?:do you believe in ghosts|have you seen a ghost)$/.test(s))
            return voice.ghost;
        if (/^i could (?:take|beat) you with one hand/.test(s))
            return voice.brag;
        if (/^(?:some weather|hows the weather|nice weather|what a day|is it raining)\b/.test(s))
            return voice.weather;
        if (/^(?:what did you have for (?:dinner|lunch|breakfast)|i need a snack|did you leave the oven on|what do you eat|what(?:s| is) your favou?rite food|i (?:like|love) (?:bread|cheese|pizza|pineapple)|im hungry)\b/.test(s))
            return voice.table;
        if (/^(?:do you miss your family|does your family miss you|do you have a family)$/.test(s))
            return voice.family;
        if (/^(?:i (?:am|feel) |im |ive never been so )(?:scared|afraid|terrified|frightened|panicking|shaking in my boots|trembling|shaking with fear)\b/.test(s))
            return voice.afraid;
        if (/^(?:this is boring|can we get on with it|i could use a nap|speed it up|hurry up|yawn|give me a challenge|is anything going to happen)\b/.test(s))
            return voice.impatient;
        if (/^(?:i will|ill|im going to) (?:beat|crush|destroy) you$/.test(s))
            claims.add("threat");
        const spies = claims.has("spies");
        const insult = /\b(?:stupid|idiot|fool|moron)\b/.test(s);
        const threat = claims.has("threat") || claims.has("insult");
        const press = /^(?:(?:do )?you (?:really )?(?:think im bluffing|believe me|dont believe me)|why|really|prove it|how do you know|what makes you so sure|what if im lying|you scared yet|are you scared|what do you mean)$/;
        const hide = /^(?:why (?:would|should) i tell you|i wont tell you|im not telling you|youll never know|no names|nice try)\b/;
        const admit = /^(?:i (?:was bluffing|made (?:that|it|it all) up|lied|never had spies)|just kidding|im bluffing|joking)$/;
        const feelings = /^(?:(?:are )?you (?:still )?(?:mad|angry|upset|hurt|offended)|did that sting|did i (?:hurt your (?:pride|feelings)|offend you))\b/;
        const sorry = /^(?:im sorry|sorry|my bad|i apologize|i didnt mean (?:that|it)|i was kidding)$/;
        const regret = claims.has("regret") || sorry.test(s);
        // Reconstruct short-lived hurt from the letters. An apology cools it, never repairs a broken pact.
        const mood = readRubyCognition(cognition);
        let hurt = 0, intelligence = false, thread = true, apologized = false;
        for (const [age, line] of letters.slice(-5).reverse().entries()) {
            const past = words(line.text);
            const tags = battleClaims(line.text);
            const response = recent.at(-1 - age) ?? "";
            if ([voice.cut, voice.kin, voice.crown, voice.wit, voice.jester, voice.renewal].includes(response))
                tags.add("insult");
            if (response === voice.forgiveInsult || response === voice.secondApology)
                tags.add("regret");
            if (response === voice.spyClaim)
                tags.add("spies");
            if (thread && (tags.has("spies") || tags.has("insider")))
                intelligence = true;
            if (!press.test(past) && !hide.test(past))
                thread = false;
            if (tags.has("regret") || sorry.test(past)) {
                apologized = hurt === 0;
                break;
            }
            if (tags.has("insult") || tags.has("threat"))
                hurt += .68 ** age;
        }
        const offended = hurt * profile.fixedTraits.pride + mood.grievance - .4 * mood.trust;
        if (/^(?:(?:are|arent) you (?:ever )?ashamed|do you (?:ever )?feel (?:guilty|ashamed|bad))(?: of yourself| about (?:this|that|it)| for (?:this|that|it))?$/.test(s)) {
            const last = recent.at(-1);
            if (last === voice.weary || last === voice.pauseReason || last === voice.shame)
                return firstFresh(voice.conscience, voice.shame);
            if (hurt && !apologized)
                return firstFresh(voice.shameJab, voice.shrug, voice.shame);
            return firstFresh(voice.shame, voice.conscience);
        }
        if ((lastAnswer === voice.ducks || lastAnswer === voice.rent) && /^(?:i was (?:only )?(?:kidding|joking)|just kidding)$/.test(s))
            return voice.laugh;
        if (admit.test(priorWords) && /^(?:what now|now what|what next|what happens now|where does that leave us)$/.test(s))
            return truce || pending ? terms : voice.afterBluff;
        if (intelligence) {
            if (admit.test(s))
                return voice.confess;
            if (hide.test(s))
                return voice.source;
            if (press.test(s))
                return firstFresh(voice.bluffCheck, voice.spyClaim, voice.spyThreat);
        }
        if (/^(?:im (?:only |just )?kidding|just kidding|dont take it personally|kidding dude|lmfao|lmao|lol)$/.test(s))
            return hurt && offended > .65 ? "Easy to call it a joke after you see it land." : voice.laugh;
        if ((apologized || /kidding|joking/.test(priorWords)) && /^(?:(?:are )?we (?:cool|good)|can we start over)$/.test(s))
            return broken ? voice.breach : "We’re all right. I’ve let it go.";
        if (claims.has("insult") && !claims.has("threat") && !spies && s === priorWords) {
            if (lastAnswer === voice.repeatJab)
                return voice.boundary;
            if (lastAnswer === voice.boundary)
                return "Still the same insult? I’ll wait.";
            return voice.repeatJab;
        }
        if (truce && claims.has("insult") && !claims.has("threat") && !spies)
            return firstFresh(voice.truceJab, ...retorts(voice, s));
        if (truce && claims.has("threat"))
            return "You can threaten me all you like. Our truce still holds.";
        if (claims.has("insider"))
            return firstFresh(voice.insider, voice.source, voice.bluffCheck);
        if (spies) {
            const castle = sites.find(m => m.owner === "ruby" && m.kind === "castle");
            if (castle && /your (?:castle|palace) is empty/.test(s))
                return castle.troops ? "Empty? Count again. I have " + castle.troops + (castle.troops === 1 ? " guard here." : " guards here.") : "They got that much right. What will you do about it?";
            return firstFresh(...(insult && threat ? [voice.spyInsult] : []), ...(threat ? [voice.spyThreat] : []), voice.spyClaim, voice.bluffCheck, voice.source);
        }
        if (/^i (?:have no|dont have (?:any )?) ?spies\b/.test(s))
            return "I’d expect the same answer if you had a dozen.";
        if (/^(?:do you have|have you got) spies\b/.test(s))
            return "Would you name yours to me? " + observation;
        if (threat && claims.has("praise"))
            return voice.mixedPraise;
        if (/^you(?:ve)? earned it$/.test(s) && recent.slice(-2).includes(voice.compliment))
            return "Thank you. I’ll remember you said that.";
        if (/^(?:im not|i (?:am not|wasnt|didnt|dont|never)) (?:saying|say|call|mean) (?:youre|you were|you) (?:an idiot|stupid)$/.test(s))
            return "Fair enough. What did you mean?";
        if (/^(?:did )?you call me (?:stupid|an idiot)$/.test(s))
            return "I question your judgment sometimes. That’s different.";
        if (claims.has("study"))
            return firstFresh(voice.studyFight, voice.counter, voice.challenge);
        if (claims.has("weary"))
            return truce || pending ? terms : firstFresh(voice.weary, voice.pauseReason);
        if (regret && !claims.has("praise") && !threat && (hurt || claims.has("regret"))) {
            if (broken)
                return "I’ll forgive the words. " + voice.breach;
            return offended > 1 && recent.includes(voice.forgiveInsult) ? voice.secondApology : firstFresh(voice.forgiveInsult, voice.secondApology);
        }
        if (feelings.test(s) && (hurt || apologized || mood.grievance > .65)) {
            if (broken)
                return voice.breach;
            if (apologized)
                return "You apologized. I’m willing to leave it there.";
            return firstFresh(offended >= .68 ? voice.stung : voice.shrug, voice.askedAgain);
        }
        if (claims.has("praise"))
            return broken ? voice.breach : hurt && offended > .45 ? voice.doubtPraise : firstFresh(voice.compliment, voice.fondness);
        if (threat && apologized)
            return voice.renewal;
        if (threat && !pending && Math.max(mood.desperation, mood.territorialPressure) > .7)
            return firstFresh(voice.pressed, voice.challenge);
        if (threat && offended > .65)
            return firstFresh("I heard you. " + voice.challenge, voice.counter, voice.aim);
        if (claims.has("insult"))
            return firstFresh(...retorts(voice, s));
        if (threat)
            return firstFresh(voice.challenge, voice.counter, voice.aim);
    }
    if (/^(?:i will|ill) (?:beat|destroy|crush) you if you attack me$/.test(s))
        return truce ? terms : voice.challenge;
    if (/^(?:do )?you (?:seriously |really )?think im (?:dumb|stupid|an idiot)$/.test(s))
        return "No. " + voice.fondness;
    if (/^(?:you dont get it|you misunderstood me|you missed my point)$/.test(s))
        return "I missed your point. What did I get wrong?";
    if (/^why do you (?:keep )?attacking me$/.test(s))
        return firstFresh(voice.aim, voice.strategy, voice.counter);
    if (/^(?:do|will|can) you forgive me$/.test(s))
        return broken ? voice.repair : "We’re fine. You haven’t broken a promise to me.";
    if (/^why do you care$/.test(s))
        return voice.trust;
    if (/^i was bluffing$/.test(s))
        return voice.suspicion;
    if (/^can we call it a day$/.test(s))
        return "Do you want a truce or to end the battle? Nothing’s changed.";
    if (/^(?:nah |no )?i (?:wanna|want to) keep playing$/.test(s))
        return voice.resume;
    if (/^(?:is it too late for me|if you were me)$/.test(s))
        return firstFresh(voice.advice, voice.weakness, voice.tradeoff, voice.counter);
    const accusation = /^(?:you (?:already )?broke your (?:word|promise)(?: once| before)?|(?:are )?you (?:going to |gonna )?(?:stab me in the back|betray me) again)$/;
    if (accusation.test(s) || (/^when was that$/.test(s) && accusation.test(priorWords))) {
        const breach = diplomacy.history.slice().reverse().find(event => event.type === "breached");
        if (breach)
            return "A deal broke on turn " + breach.turn + ". " + (truce ? "Our current truce still holds." : "Which promise did you mean?");
        return s === "when was that" ? "I can’t give you a turn. There’s no breach in this battle’s record."
            : "I don’t see a broken treaty in this battle. Which promise do you mean?";
    }
    if (/^(?:are you saying you (?:wont|will not) (?:hit|attack) me|(?:does that mean )?(?:were safe|are we safe)|i never signed anything|are we at peace)$/.test(s)) {
        if (truce)
            return "Our truce is active. Neither side can attack until it ends.";
        if (activeDeals(diplomacy).length)
            return "Our agreement covers only its written terms. There’s no general truce.";
        if (pending)
            return "My offer is still unsigned. We can both attack.";
        if (s.startsWith("i never"))
            return "Neither of us owes the other anything right now.";
        if (diplomacy.deals.some(deal => deal.clauses.some(c => c.kind === "ceasefire") && deal.status === "honored"))
            return "Our truce ended. We can both attack again.";
        return s.includes("safe") ? "No. We’ve talked, but neither of us has agreed to stop fighting." : "No. Until we agree to a truce, I may still attack.";
    }
    const duration = /^(?:for )?how long$/;
    if (duration.test(s) && /^(?:exchange|mercy|bargain)$/.test(topic(priorWords) ?? ""))
        return pending || truce ? terms : "Start with one round. That gives us each a move to reinforce. Nothing’s signed.";
    if (/^(?:one|two|three|[123])(?: rounds?| turns?)?$/.test(s) && duration.test(priorWords) &&
        /^(?:exchange|mercy|bargain)$/.test(topic(player.at(-2) ?? "") ?? ""))
        return pending || truce ? terms : "You want " + s.split(" ")[0] + (/^(one|1)\b/.test(s) ? " round" : " rounds") + "? Send a truce proposal so we can settle the terms.";
    if (/^(?:you keep repeating yourself|stop repeating yourself)$/.test(s))
        return "Fair. I’ll leave it there.";
    if (s === "that wasnt a question")
        return "Understood. I’ll take you at your word.";
    if (s === "can we talk about the elephant in the room")
        return "Say it plainly. What’s bothering you?";
    const speech = /^(?:give me (?:a (?:minute|second) to breathe|some breathing room)|(?:if )?you were in my shoes (?:rn )?what would you do|am i an open book to you|what would you do if you were me)$/.test(s);
    const subject = topic(text);
    const question = (subject === "recall" && /^(?:remind me|where|recap) .*my last march(?: went| go)?$/.test(s)) || predictionQuestion.test(s) || subject === "bait" || subject === "recall" || subject === "exchange" || earlier.test(s) || pushback.test(s) ||
        /^(?:what (?:do|would) you stand to gain|give me some space)$/.test(s);
    if (!speech && !question && (!s || /^(?:attack|move|cast|use|raise|give|pay|trade|spare (?!me)|protect|take|deploy|fire|freeze|heal|pledge|promise|cede|confirm|decline|cancel|refuse|summon)\b/.test(s) || /\b(?:\d+|outpost|home|castle|pikem\w+|archers?|troops?|from|to [a-z]|send|march|offer|accept|reject|withdraw|agree|surrender|yield|rumor|summon|conjure|if|unless|truce|ceasefire|how many|what happens)\b/.test(s)))
        return;
    if (/^(?:do you know who i am|who am i|what do you know about me)$/.test(s))
        return "You command the blue kingdom. Ask what my spies saw if you want my read on your moves.";
    const continuation = /^(?:why|how|really|be real with me|what makes you so sure|why are you dancing around my question|is that it|thats it|what else you got|go on|and|like what|how so|what do you mean|explain|tell me more|prove it|what else|show me|what about me|yeah|yes|sure|go ahead|yes tell me|and then|what makes you say that|why do you think that|how do you know|show me the evidence|why is that|what did they see|be honest|no seriously|seriously|youre dodging the question|you keep saying the same thing|you already said that|no really|why though|why not|wdym|elaborate|is there anything i can do|stop repeating yourself|thats not what i asked)$/;
    const continues = (message) => continuation.test(message) || proof.test(message) || pushback.test(message);
    const follow = continues(s);
    const prior = follow && history.at(-1)?.from === "ruby" ? history.slice(-16).reverse()
        .find(line => line.from === "player" && !continues(words(line.text))) : undefined;
    const lastTopic = prior && topic(prior.text);
    const clarifying = history.at(-1)?.text.endsWith("Was that the move you meant?");
    const intent = clarifying && /^(?:yes|yeah|sure)$/.test(s) ? "read" : (follow && lastTopic) || subject;
    if (follow && pending && /^(?:yes|yeah|sure)$/.test(s))
        return;
    if (/^(?:did you (?:just )?lie|your lying|youre lying|you lied|liar|you lie|i dont believe you)$/.test(s)) {
        if (truce)
            return "Check the active truce. Neither of us can attack while it lasts.";
        return "Check the battle record against my words. Ask what my spies saw, then compare it with your last march.";
    }
    if (!intent)
        return;
    if (s === "thats not what i asked")
        return "I misunderstood. Which part did I miss?";
    if (intent === "bait" && /baiting me/.test(s))
        return voice.strategy;
    if (intent === "bait" && follow)
        return voice.aim;
    if (intent === "bait" && /fall for|take the bait|could you tell/.test(s))
        return firstFresh(voice.suspicion, "I knew it was possible. Only you knew for sure.");
    if (intent === "bait" && /setting a trap|was a (?:decoy|bait|feint|trap)$/.test(s) && !s.startsWith("what if"))
        return last ? "So " + place(last) + " was the lure. Where did you want me to go?" : "What were you hoping I’d do?";
    if (intent === "bait")
        return firstFresh(voice.bait, voice.strategy, voice.suspicion);
    if (intent === "reconcile") {
        if (pushback.test(s))
            return broken ? "No. You broke your word. " + voice.repair : "Yes. We’re rivals, but I have no quarrel with you.";
        if (broken)
            return firstFresh("Not yet. " + voice.repair, evidence, voice.repairExample);
        return firstFresh(kept ? "Yes. " + voice.honor : "We’re square. You haven’t broken a deal with me.", "Yes. I still intend to win.", "No grudge. " + voice.friends);
    }
    if (intent === "exchange")
        return pending || truce ? terms :
            firstFresh("Hold your attacks while I hold mine. How long do you need?", voice.pauseReason, voice.regroup);
    if (intent === "recall" && earlier.test(s)) {
        let offset = 2;
        for (const line of history.slice().reverse()) {
            if (line.from !== "player")
                continue;
            if (!earlier.test(words(line.text)))
                break;
            offset++;
        }
        const move = marches.at(-offset);
        return move ? firstFresh("Before that, you " + describe(move) + ".", "Go back one more march and you’ll see you " + describe(move) + ".") : "I have no earlier march on record.";
    }
    if (intent === "recall" && /\b(?:attacked|attack|reinforced|reinforce)\b/.test(s)) {
        const attack = s.includes("attack");
        const move = marches.slice().reverse().find(m => m.kind === (attack ? "attack" : "reinforce"));
        return move ? firstFresh("You " + describe(move) + ".", place(move) + ". That was your last " + (attack ? "attack." : "reinforcement.")) : "I have no " + (attack ? "attack" : "reinforcement") + " on record.";
    }
    if (intent === "recall" && proof.test(s))
        return previous ? sequence : detail;
    if (intent === "aim") {
        if (/\b(?:asking about|i mean|i meant)\b/.test(s))
            return firstFresh(voice.strategy, voice.counter, voice.aim, last ? "If I draw more of your army to " + place(last) + ", where will you pull them from?" : voice.weakness);
        if (follow || /\b(?:gain|getting out|getting outta)\b/.test(s))
            return firstFresh(voice.counter, voice.strategy, voice.aim);
        return firstFresh(voice.aim, voice.strategy, voice.counter);
    }
    if (intent === "bargain" && s === "whats the catch" && !pending && !truce)
        return voice.priceReason + " What are you offering in return?";
    if (intent === "bargain")
        return firstFresh(terms, voice.priceReason, voice.regroup);
    if (intent === "friends")
        return firstFresh(voice.friends, voice.like, voice.fondness);
    if (intent === "sportsmanship")
        return firstFresh(voice.sportsmanship, "Well played.", voice.respect);
    if (intent === "criticism")
        return firstFresh(voice.criticism, voice.aim, voice.counter);
    if (intent === "tricked")
        return firstFresh("What did you think I’d do?", voice.aim, voice.counter);
    if (intent === "regret")
        return firstFresh("Which part? " + voice.aim, voice.weakness, voice.counter);
    if (intent === "bot")
        return firstFresh("Yes, I’m the local opponent playing " + profile.displayName + ".", detail, voice.aim);
    if (intent === "compliment")
        return firstFresh(voice.like, voice.fondness);
    if (intent === "distrust")
        return firstFresh(truce ? "Our truce blocks attacks on both sides." : voice.distrust, voice.assurance, terms);
    if (intent === "recall")
        return firstFresh(observation, detail, sequence, previous && last ? "First you " + describe(previous) + ". Then you " + describe(last) + "." : observation);
    if (intent === "advice" && last && (/differently|have done/.test(s) || pushback.test(s))) {
        if (last.kind === "reinforce") {
            const source = sites.find(m => m.name === last.source);
            const origin = source?.owner === "player" && source.displayName
                ? siteLabel(source) + " has " + source.troops + (source.troops === 1 ? " soldier left. " : " soldiers left. ") : "";
            return firstFresh(voice.reinforcement + " " + place(last) + ".", origin + voice.tradeoff, voice.advice);
        }
        return firstFresh("Before hitting " + place(last) + ", I’d count who could take it back.", voice.advice, voice.weakness);
    }
    if (intent === "advice")
        return firstFresh(voice.advice, voice.weakness, voice.counter);
    if (intent === "like")
        return firstFresh(voice.like, voice.fondness, detail);
    if (intent === "thanks")
        return firstFresh(voice.thanks, "Glad it helped.", "Of course.");
    if (intent === "respect")
        return firstFresh(voice.respect, voice.aim, voice.counter);
    if (intent === "fear")
        return firstFresh(voice.fear, ...(follow ? [detail, voice.admit] : [voice.admit, detail]), voice.counter);
    if (intent === "bluff")
        return firstFresh(voice.bluff, voice.deflect, voice.counter, detail);
    if (intent === "kept")
        return firstFresh(!kept ? evidence : broken
            ? `${kept} kept and ${broken} broken. ${voice.mixedRecord}`
            : voice.honor, record, evidence);
    const read = moves.length < 2 ? "I need two marches before I’ll call it a pattern."
        : attacks === moves.length ? "You keep attacking. Who guards the ground behind you?"
            : !attacks ? "You keep reinforcing. I have time to build up too."
                : moves.at(-1)?.kind === "attack" ? "You went on the offensive last. Will you hold what you have?"
                    : "You reinforced last. Are you building a launch point?";
    const assessment = attacks && attacks < moves.length ? read : observation + " " + read;
    if (follow && intent === "hello") {
        const offer = pending ? "Review my offer before you decide." : voice.aim;
        const scout = last ? detail : observation + " " + read;
        return firstFresh(...(profile.archetype === "scout" ? [scout, offer] : [offer, scout]), voice.counter, voice.trust + " " + terms, voice.challenge);
    }
    if (intent === "feelings")
        return firstFresh((memory.playerBrokeDeals ? "I’m wary. " : "No grudge. ") + record, "I don’t hate you. " + voice.trust, voice.aim);
    if (intent === "weakness")
        return firstFresh(voice.weakness, voice.aim, voice.counter);
    if (intent === "repair") {
        if (/^can we (?:start over|start fresh|try again)/.test(s)) {
            return broken ? firstFresh("We can try. " + record, evidence, voice.repair) : firstFresh(record, voice.trust, terms);
        }
        const path = memory.playerBrokeDeals ? (pending || truce ? terms : voice.repairExample)
            : "Keep a deal through its final turn and I’ll count it in your favor.";
        return firstFresh(voice.repair, path, record, voice.trust);
    }
    if (intent === "trust" || intent === "sorry") {
        if (follow && s === "is there anything i can do")
            return voice.repair;
        if (follow)
            return firstFresh(evidence, broken ? voice.repair : voice.trust, record, terms);
        if (intent === "sorry" && s === "sorry" && !broken && !priorWords)
            return "It’s all right. You haven’t broken a deal with me.";
        if (intent === "sorry")
            return broken ? firstFresh("You broke your word. " + voice.apology, voice.repair, evidence)
                : firstFresh(voice.forgiveInsult, voice.secondApology, voice.gentle);
        return firstFresh(record, evidence, voice.repair, voice.trust);
    }
    if (intent === "mercy") {
        if (truce || pending)
            return terms;
        if (/rebuild|regroup|recover/.test(s))
            return firstFresh(voice.rebuild, voice.pauseReason, voice.regroup);
        return firstFresh(voice.mercy, voice.regroup, voice.rebuild, voice.pauseReason);
    }
    if (follow && intent === "challenge" && !moves.length)
        return firstFresh(voice.counter, voice.aim, "You haven’t moved yet. Show me which flank you’ll commit to.", voice.challenge);
    if (follow && intent === "challenge")
        return firstFresh(voice.counter, assessment, voice.aim);
    if (intent === "read") {
        const pattern = readFollowThrough(marches, preference);
        const prediction = predictionQuestion.test(s) || /next (?:move|target)|(?:hit|attack|do|take|go|strike) next|predict me|am i predictable|read me/.test(s);
        if (truce && prediction)
            return firstFresh("While our truce holds, you can reinforce but you can’t attack.", observation, voice.rebuild);
        if (prediction || follow || /learned from my/.test(s)) {
            const retakes = retakeEstimate(marches);
            const defense = defenseEstimate(marches);
            const recent = marches.filter(m => m.kind === "attack").slice(-4);
            const forecast = preference && recent.length >= 2 ? forecastPlayer(state, marches, truce, undefined, preference) : undefined;
            const preferred = forecast?.preferred;
            const reads = [];
            if (preferred && preferred.confidence >= .5 && forecast?.readiness === "tracking") {
                const protectedSites = playerPromisedMonuments(diplomacy);
                const target = forecast.targets.map(t => sites.find(site => site.name === t.name))
                    .find(site => site?.kind === preferred.kind && site.displayName && !protectedSites.includes(site.name));
                if (target) {
                    const name = siteLabel(target);
                    const count = recent.filter(m => m.targetKind === preferred.kind).length;
                    const habit = count === recent.length
                        ? "Your last " + count + " attacks all went for " + preferred.kind + "s."
                        : count ? "You went for " + preferred.kind + "s on " + count + " of your last " + recent.length + " attacks."
                            : "I think you’ll switch to " + preferred.kind + "s after that run at " + place(recent.at(-1)) + ".";
                    reads.push(voice.prediction + " " + name + ".", habit + " " + voice.approach + " " + name + ".");
                }
            }
            if (retakes && retakes.opportunities >= 2 && retakes.probability > .65)
                reads.push("You tried to take back lost ground " + retakes.attempts + " times in " + retakes.opportunities + " chances. I’d watch the place you just lost.");
            if (defense && defense.opportunities >= 2 && defense.probability > .65)
                reads.push("You reinforced the site under threat " + defense.attempts + " times in " + defense.opportunities + " chances. I could use that to draw you away.");
            if (reads.length && (!pattern || prediction || pattern.weight <= 0 || (prior && predictionQuestion.test(words(prior.text)))))
                return firstFresh(...reads, sequence, voice.strategy);
        }
        if (pattern) {
            const reason = pattern.weight > 0 && site?.owner === "player" && !truce
                ? voice.anticipate : voice.interpretation;
            const evidence = `I saw ${pattern.samples} similar openings. You followed up with an attack from the same outpost ${pattern.hits} ${pattern.hits === 1 ? "time" : "times"}.`;
            return firstFresh(observation + " " + reason, pattern.summary, evidence, voice.counter);
        }
        if (proof.test(s))
            return firstFresh(sequence, detail, assessment);
        if (/watching my moves/.test(s))
            return firstFresh(observation, sequence, detail);
        if (/tell you|open book/.test(s))
            return firstFresh(voice.interpretation, detail, assessment);
        return firstFresh(assessment, voice.interpretation, detail, sequence);
    }
    return firstFresh(voice[intent], observation + " " + voice.counter, voice.aim, read, voice.trust);
}
//# sourceMappingURL=rival-dialogue.js.map