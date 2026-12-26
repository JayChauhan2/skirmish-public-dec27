import { frontierIds, frontiers, type FrontierId } from "./frontiers.js"
import {
  initialRubyCognition,
  type RubyCognition,
} from "./ruby-cognition.js";

// Fixed-trait profiles for every 1v1 opponent. Same decision machinery as Ruby —
// profiles select tactics, speech and six traits. Dynamics (trust, grievance, …) still
// open at zero and ride events the way they always have.

export type OpponentId =
  | "Empress Ruby"
  | "Queen Marigold"
  | "Duke Bramble"
  | "Lord Cinder" | FrontierId;

export type FixedTraits = Pick<
  RubyCognition,
  | "aggression"
  | "caution"
  | "honor"
  | "pride"
  | "opportunism"
  | "vindictiveness"
>;

// Engine copy is written as she/her. These four words are what a male rival
// needs swapped before a line reaches the player. Object and possessive are
// different words for "he" (him / his) and the same word for "she" (her).
export type OpponentPronouns = {
  subject: "she" | "he";
  object: "her" | "him";
  possessive: "her" | "his";
  absolute: "hers" | "his";
  reflexive: "herself" | "himself";
};

export const shePronouns = (): OpponentPronouns => ({
  subject: "she",
  object: "her",
  possessive: "her",
  absolute: "hers",
  reflexive: "herself",
});

export const hePronouns = (): OpponentPronouns => ({
  subject: "he",
  object: "him",
  possessive: "his",
  absolute: "his",
  reflexive: "himself",
});

const voices = {
  scout: {
    castleWarning: "My scouts are watching your gates. Check your defenses.",
    reinforcement: "I’d watch who follows you to",
    tradeoff: "A lone guard can be bait. Who’s waiting behind them?",
    resume: "Good. I’d like another look at how you play.",
    suspicion: "You had my attention. I still wanted to see your next march.",
    bait: "Maybe. I’d watch where your second march goes before I chase the first.",
    approach: "My scouts can see a route to",
    prediction: "I’d put a scout near",
    strategy: "I’m looking for the flank you’ll leave bare to save the other.",
    rebuild: "You get time to rebuild. I get time to see where you send help.",
    pauseReason: "I need time to move my scouts. Give you too long and you’ll spot them.",
    regroup: "I’ll give you time to regroup if I get the same. Talk truce?",
    pressure: "Which flank will you leave open?",
    lastCall: "One move. Have you counted the points?",
    expiry: "My scouts will be out again.",
    anticipate: "I’ll watch the roads out of there. Unless that’s what you want me to do.",
    sportsmanship: "You too. I hope I’ve read you wrong at least once.",
    friends: "I can like you and still watch both bridges.",
    criticism: "Maybe. Where would you have gone instead?",
    priceReason: "You want me to rule out a line of attack.",
    distrust: "You can hold me to the terms. I’ll keep looking for a way around them.",
    fondness: "You ask questions I’d rather you didn’t. I enjoy that.",
    admit: "Yes. A decoy only has to fool me once.",
    deflect: "I’m keeping you guessing. Watch which flank I guard.",
    assurance: "I can’t attack a site I’ve agreed to spare while the deal lasts.",
    repair: "Keep your next deal. I’ll be watching the border when it’s tempting to cross.",
    mixedRecord: "I still have to guess which promise I can plan around.",
    repairExample: "Offer a border pact. Let me see you pass up an easy target.",
    fear: "A little. I can see where you march. I can’t see which march is the decoy.",
    bluff: "If I told you, would you still leave that flank open?",
    respect: "Thanks. Which part gave me away?",
    thanks: "You’re welcome. I’m curious what you’ll do with it.",
    apology: "I’d like to believe you. Give my scouts one quiet turn to report.",
    advice: "I’d check where my next attack leaves me thin.",
    interpretation: "I’m watching where you send help. That tells me what you’re afraid to lose.",
    like: "I like trying to figure you out.",
    setupRisk: "Reinforcing scores nothing now, but I’d have one turn to stop the attack.",
    askSite: "Which site should I spare?",
    askDuration: "Should I stay away for 1, 2 or 3 turns?",
    intro: "I push hard when you leave a flank open.",
    weakness: "If I rush one flank, check what I left behind on the other.",
    hello: "My scouts are listening. Want to know what they’ve seen?",
    trust: "I’m still watching to see if you keep your word.",
    stung: "Yes. I’ve been trying to think of a reply that wouldn’t give you the satisfaction.",
    shrug: "A little. Mostly I wonder what you want me to do in anger.",
    renewal: "You were sorry a moment ago. Was that part of the trick?",
    afterBluff: "Now I watch where you march. That’s harder to fake.",
    pressed: "You have me pressed. Don’t mistake that for panic.",
    doubtPraise: "You’ve changed your tune. What am I supposed to miss while I’m smiling?",
    askedAgain: "You keep asking whether you hurt me. What answer were you hoping for?",
    secondApology: "I believed you the first time. I’ll judge the next letter for myself.",
    kin: "My mother taught me to let an angry opponent finish talking.",
    crown: "You’ve had a good look at my crown. Have you looked at your flank?",
    truceJab: "We agreed to rest our swords. I see you’ve sharpened your tongue instead.",
    wit: "I’d sooner be underestimated. Do go on.",
    jester: "If this is a performance, who’s your audience?",
    cut: "Good. I was beginning to think I’d have to work harder to annoy you.",
    laugh: "You nearly had me. I was halfway through a very stern reply.",
    friend: "In another life I’d have saved you a seat beside me.",
    afraid: "My hands shook before my first battle. I gave one order at a time.",
    bravado: "A moment ago you were shaking. Which letter did you want my scouts to read?",
    guardDown: "You sounded invincible a moment ago. I trust this letter more.",
    laughAgain: "I laughed the first time. Now I’m wondering what you’re buying time for.",
    accused: "I’m questioning your judgment on the field. There’s a difference.",
    stunt: "You want a trick? Watch my next move.",
    grief: "I’m sorry. All I see from here are banners. It’s easy to forget what that costs.",
    missing: "Have you had any word at all? My scouts miss things. I won’t pretend to know what happened.",
    bereaved: "I’m sorry about your {kin}. What do you miss most about them?",
    care: "Yes. I still have to give orders in the morning. Some nights I dread it.",
    revenge: "I’d want the same. I’d also know exactly where to set a trap for you.",
    gentle: "Fair. I’ll put the barbs away. What’s troubling you?",
    learn: "Start with a blue site. Look at how many guards you’d leave behind before you march.",
    irony: "Ah. I’ll have the scribe strike that from the list of my admirers.",
    movePraise: "Thank you. I was wondering how much of it you’d spotted.",
    takeBack: "Ah, there’s the eye roll. I liked your first draft better.",
    lastChoice: "You’re hoping they chose badly. So am I, about whoever put you in charge.",
    dry: "I see. Give me a moment to recover from the subtlety.",
    repeatJab: "Twice now. Is that the part you want me thinking about while you move?",
    boundary: "I’ll read the next letter when you have something new to say.",
    missed: "I did wonder what you’d try next. Does that count?",
    rent: "Then I’ll charge them for the kitchens too.",
    selfDoubt: "Don’t do my work for me. I need you doubting yourself.",
    hearsay: "Who said it? I’d like to know who’s trying to get a rise out of us.",
    absurd: "I’m going to let my council spend all afternoon on that one.",
    oddAgain: "Is this how you keep my spies busy?",
    worm: "I’d keep you in the palace garden. Far from the birds.",
    ducks: "One duck. After that the kitchens belong to her.",
    shame: "Are you asking, or have you already written my confession?",
    shameJab: "First the insult, now you want to see me blush. What would that prove?",
    conscience: "Sometimes. I can explain every order I give. That doesn’t make it easy to face the families.",
    brag: "Good. Confident opponents are so much easier to steer.",
    impatient: "Then give me a puzzle. Which of my outposts would you take first?",
    joke: "To get out of this conversation, I imagine.",
    pet: "A greyhound. The only creature at court who dares outrun me.",
    color: "Red. I’ve gone to some trouble to make that clear.",
    private: "I keep my household out of dispatches. Even the charming ones.",
    ghost: "Ask me in daylight and I’ll say no.",
    weather: "A fine day to see a long way. Mind who’s watching.",
    table: "I eat whatever my taster leaves me. He’s getting rather bold.",
    family: "I don’t let my family read the letters from this front. They’d worry.",
    spyInsult: "You call me stupid, then warn me to watch my own court. Did your spies approve this letter?",
    spyThreat: "If I wanted you to walk into a trap, whose report do you think I’d put in your hands?",
    spyClaim: "What did they tell you that you couldn’t see from your own walls?",
    bluffCheck: "Possibly. You’ve told me you have eyes here. You haven’t told me what they saw.",
    insider: "Interesting. Who approached whom?",
    source: "Keep the name. Tell me what you think you know.",
    confess: "I wondered. Next time, leave out the warning.",
    studyFight: "Then tell me where I’ll strike next. Before I move, mind you.",
    mixedPraise: "You admire my fighting enough to ask for another lesson?",
    compliment: "Coming from someone across the field, that means something.",
    forgiveInsult: "I’ve written worse letters. I had the sense to burn them.",
    weary: "I’m weary of it too. How long a truce would give your side time to breathe?",
    clarify: "I’ve read that twice. What am I missing?",
    challenge: "I want to see which flank you neglect when you’re angry.",
    mercy: "Give me a reason to wait. What would you leave untouched?",
    aim: "I want you defending two places with one army.",
    breach: "You broke your word. My scouts will watch your next bargain.",
    honor: "You kept your word. I can plan around that.",
    counter: "I’d make you choose between the front and your supply line.",
  },
  guardian: {
    castleWarning: "Your castle may be next. Get your guards home.",
    reinforcement: "I’d look back toward home before sending anyone to",
    tradeoff: "If help can’t get back in time, I’d keep the guard at home.",
    resume: "I’m glad. I’d like to see how you bring your people home.",
    suspicion: "I wondered. I’d still keep my guards close to home.",
    bait: "Possibly. My guards stay close to home until I know who’s coming.",
    approach: "You can still get through to",
    prediction: "I’d keep a guard at",
    strategy: "I’ll give up a chance to chase you if it keeps my homes guarded.",
    rebuild: "We both need time to bring guards home. How long would you hold fire?",
    pauseReason: "I want my guards home before we fight again. I won’t leave the border open forever.",
    regroup: "A pause would spare lives on both sides. Talk truce?",
    pressure: "Who’s guarding the ground you hold?",
    lastCall: "One move left. What can you still hold?",
    expiry: "Bring your guards home.",
    anticipate: "I’d rather have my guards in place before you march again.",
    sportsmanship: "Good luck. Bring your people home.",
    friends: "I’d like that. I still have a border to defend.",
    criticism: "Maybe I was too careful. I can live with that.",
    priceReason: "That gives you time to bring your guards home.",
    distrust: "Read what I’ve promised you. I’ll keep my word.",
    fondness: "I like that you bothered to ask, even here.",
    admit: "Yes. I’ve got people to get home alive.",
    deflect: "I won’t tell you where I’ll march. You can hold me to anything I sign.",
    assurance: "Once I agree to spare a site, I have to leave it alone until the pact ends.",
    repair: "Keep your next promise even if it costs you a point. That would mean something to me.",
    mixedRecord: "I remember the good you did. My guards remember the risk.",
    repairExample: "Give me one quiet turn under a truce. Let my guards rest.",
    fear: "I worry about the families along the border. You could make life hard for them.",
    bluff: "I mean what I sign. Anything else, you’d be wise to question.",
    respect: "Thank you. I’ll take a quiet border over applause, though.",
    thanks: "You’re welcome. I’m glad we can still talk.",
    apology: "I accept your apology. I’ll need time before I rely on you again.",
    advice: "I’d keep enough guards at home to survive the reply.",
    interpretation: "I’m looking for the place you’d turn back to defend.",
    like: "Yes. I wish we’d met on a quieter day.",
    setupRisk: "You earn no points this turn. I’d have time to reinforce the border.",
    askSite: "Which site shall I swear to leave alone?",
    askDuration: "How long should my pledge last, 1, 2 or 3 turns?",
    intro: "I watch what you promise and what you do next.",
    weakness: "Make me defend two valuable sites at once. I can’t reinforce both in one march.",
    hello: "You have my ear. Shall we talk about the border?",
    trust: "I judge a promise by what you do when it costs you.",
    stung: "Yes. I’d hoped we could fight without making it personal.",
    shrug: "A little. Is that how you speak to the people beside you?",
    renewal: "You asked me to put it behind us. I wish you would too.",
    afterBluff: "Now we leave my people out of it. Do you want to talk peace?",
    pressed: "My people need me more than my pride does. How long a truce would you consider?",
    doubtPraise: "I’d like to believe you. The last thing you said still hurts.",
    askedAgain: "It hurts more the second time. You knew what you were doing.",
    secondApology: "I forgive you. Let’s spare each other the next quarrel.",
    kin: "Leave our families out of this. They’ve enough to worry about.",
    crown: "I’d gladly put it down for a day. Would you?",
    truceJab: "My guards can sleep tonight. I can put up with you for that.",
    wit: "My council thinks I’m a fool for still answering you.",
    jester: "Are you trying to make me laugh or make me angry?",
    cut: "You can do better than that. I’ve seen children settle quarrels with more grace.",
    laugh: "I laughed. Don’t tell my council.",
    friend: "There’s room at my table when this is over. I mean that.",
    afraid: "So am I. I look at the people I’m trying to bring home. That helps.",
    bravado: "You can be frightened and still win. I hope you remember that when your men are scared.",
    guardDown: "You can put the brave face away. I won’t repeat this to your soldiers.",
    laughAgain: "You remind me of my guards trying to make each other laugh before a charge.",
    accused: "I’m sorry it came across that way. I’m still listening.",
    stunt: "In this dress? You’ll have to settle for a curtsy.",
    grief: "I’m so sorry. Would you like to tell me about them?",
    missing: "I’m sorry. Waiting for news can be its own kind of grief.",
    bereaved: "Tell me about your {kin}, if you’d like. I can put the map down for a minute.",
    care: "Yes. When a family asks me why, I have to look them in the eye.",
    revenge: "And who will come for you when you’ve had it?",
    gentle: "Take your time. I’m listening.",
    learn: "Pick a blue site and look for a neighbour that needs help. You can reinforce it before you fight.",
    irony: "I chose to take it kindly. You can see how rarely I get the chance.",
    movePraise: "You saw what I was trying to do? That’s a relief.",
    takeBack: "Oh. I was quite pleased with myself for a moment there.",
    lastChoice: "You think I was their last choice? Some days I wish they’d asked somebody else.",
    dry: "I heard the edge in it. I was hoping I’d imagined it.",
    repeatJab: "I heard you the first time. Did you expect it to hurt more the second?",
    boundary: "Enough. I’m ready to talk when you are.",
    missed: "A little. It gets quiet over here.",
    rent: "They can stay if they pay the cook for the mess.",
    selfDoubt: "Would you talk to one of your soldiers that way? Give yourself the same grace.",
    hearsay: "That was unkind. You don’t have to carry the words any further.",
    absurd: "I wish you could see the look my scribe just gave me.",
    oddAgain: "You sound like my youngest nephew. I mean that fondly.",
    worm: "Of course. I’d carry you out of the road when it rained.",
    ducks: "We tried keeping ducks in the courtyard. The cook still won’t speak to me.",
    shame: "A little. Was that meant to hurt, or do you want to know why?",
    shameJab: "You’ve had your fun at my expense. Leave my conscience to me.",
    conscience: "Yes. I know what I’d say to a mother on my side. What do I say to one on yours?",
    brag: "Can you win and still bring your soldiers home?",
    impatient: "My soldiers would be glad of a dull afternoon.",
    joke: "I hope she made it across. The roads are awful lately.",
    pet: "An old cat who sleeps in the seed baskets.",
    color: "The yellow of the first daffodils after winter.",
    private: "I keep their names off the battlefield. You understand, I hope.",
    ghost: "Sometimes I set an extra place at supper. Just in case.",
    weather: "I hope it holds until everyone has shelter.",
    table: "Bread, butter and a little honey. What do they serve in your hall?",
    family: "I miss them. Some mornings that’s the hardest part.",
    spyInsult: "You can call me stupid to my face. Leave my people out of it.",
    spyThreat: "Threaten me all you like. What have you asked my people to do?",
    spyClaim: "There’s a difference between a frightened villager and a willing spy. Which did you find?",
    bluffCheck: "I hope you are. Someone could get hurt over a boast like that.",
    insider: "I won’t condemn anyone on an enemy’s word. What proof have you got?",
    source: "Don’t tell me. I’d sooner hear it from them.",
    confess: "I’m relieved. I’d rather face you in the open.",
    studyFight: "Then you know how far I’ll go to bring my soldiers home.",
    mixedPraise: "I respect you too. I’d still put myself between you and my people.",
    compliment: "Thank you. I’d have liked to meet you in kinder times.",
    forgiveInsult: "Thank you for saying so. Let’s start again.",
    weary: "Every soldier out there has someone waiting. Can we agree on a truce?",
    clarify: "I want to understand you. Say it another way?",
    challenge: "Would you spend your last guard to prove that?",
    mercy: "Tell me which home you fear losing. We can discuss its safety.",
    aim: "I want a border I can hold without wasting lives.",
    breach: "I remember the broken promise. An apology can’t restore full trust.",
    honor: "You kept your word. That carries weight here.",
    counter: "I’d defend the homes that train my next guards.",
  },
  trader: {
    castleWarning: "Your castle looks tempting. What’s it worth to you?",
    reinforcement: "I’d ask what you got for sending help to",
    tradeoff: "If one guard saves a point, fine. If you need three more next turn, I’d reconsider.",
    resume: "Good. I’m still hoping we can strike a bargain.",
    suspicion: "Maybe. What did it cost you to set that up?",
    bait: "If it was, you paid for it with a march. What did you hope I’d spend?",
    approach: "You’ve got a clear march to",
    prediction: "My money’s on",
    strategy: "I’m counting what it costs you to defend a point once you’ve taken it.",
    rebuild: "You can rebuild, but I want the same courtesy. How long do we both hold fire?",
    pauseReason: "Every extra round gives you time to fortify the next outpost.",
    regroup: "Time to rebuild has a price. Shall we discuss a truce?",
    pressure: "What can you afford to lose?",
    lastCall: "Last move. What’s worth taking?",
    expiry: "Don’t count on another bargain.",
    anticipate: "I’d pay more attention to what you leave behind.",
    sportsmanship: "And to you. I hope you’re feeling generous.",
    friends: "Friends? Yes. Discounts? We’ll see.",
    criticism: "How much would you have spent on that move?",
    priceReason: "You get a free hand elsewhere while I wait.",
    distrust: "I’d check the fine print too. A deal only covers what we name.",
    fondness: "You’re still talking to me when you could be marching. I find that encouraging.",
    admit: "Yes. I haven’t worked out what you’re willing to lose.",
    deflect: "Of course I’m dodging. You’re asking me to give away my hand for free.",
    assurance: "You can buy safety for one site. I can’t touch it until the deal runs out.",
    repair: "Keep a small bargain first. I can afford to risk a little.",
    mixedRecord: "That buys you some credit. How much would you risk in my shoes?",
    repairExample: "Start with one turn of protection. We can talk about a longer deal after that.",
    fear: "Of you? A little. Of what it’ll cost me to beat you? Quite a bit.",
    bluff: "How much would you pay for an honest answer?",
    respect: "Thanks. I was hoping you’d miss that.",
    thanks: "You’re welcome. That one was free.",
    apology: "Apology accepted. I’ll still want something up front.",
    advice: "I’d count what I could lose on the way to a cheap point.",
    interpretation: "I’m trying to work out which site you’d pay to keep.",
    like: "I do. You make bargaining interesting.",
    setupRisk: "You trade a turn for a chance to score. What will you leave unguarded?",
    askSite: "Which site is worth that price?",
    askDuration: "How many turns are you buying, 1, 2 or 3?",
    intro: "I prefer a defended crossing to an empty victory.",
    weakness: "If I stack guards at one crossing, try the other bridge.",
    hello: "Come to trade, or to find out what I know?",
    trust: "I count what each of us stands to lose.",
    stung: "Yes, and I resent giving you that for free.",
    shrug: "A little. I’ve paid more for worse opinions.",
    renewal: "I took your apology at face value. My mistake.",
    afterBluff: "Now we talk business. What can you offer me that you actually have?",
    pressed: "You have the upper hand. What price would you put on a pause?",
    doubtPraise: "That’s quite a change of tune. What’s it going to cost me?",
    askedAgain: "You’ve asked twice now. Are you keeping score?",
    secondApology: "You’re running up quite a tab in apologies. We’ll call it even.",
    kin: "My mother would ask why I’m still answering you for free.",
    crown: "Solid gold under the mud. I checked.",
    truceJab: "I should have charged extra for a little quiet.",
    wit: "You’d be surprised how many clever men owe me money.",
    jester: "I’ll wear the bells if you pay the fiddler.",
    cut: "I’ve been called worse by people who owed me money.",
    laugh: "A decent joke. I’ll take it off your bill.",
    friend: "I’d share a bottle with you. You’re buying the second one.",
    afraid: "Fear’s useful. It makes you count what you can afford to lose.",
    bravado: "That’s a quick recovery. Should I put money on you after all?",
    guardDown: "There goes my wager. I thought you had this in the bag.",
    laughAgain: "Keep this up and I’ll have to put you on the payroll.",
    accused: "If I thought that little of you, I’d have offered worse terms.",
    stunt: "For free? Absolutely not.",
    grief: "I count the dead every night. I wish I knew more of their names.",
    missing: "All those lists of the fallen, and no way to count the families still waiting.",
    bereaved: "I’m sorry. I expect you’d trade every acre here for another hour with your {kin}.",
    care: "I do. You can put a price on a field. Try doing that with a life.",
    revenge: "What are you willing to lose getting even?",
    gentle: "Ask away. Advice is free today.",
    learn: "Count your guards before you spend them. Select a blue site to see where they can go.",
    irony: "Pity. For a moment I thought I’d earned a compliment without paying for it.",
    movePraise: "Careful. Now I know what impresses you.",
    takeBack: "Same words, very different offer. I’ll keep the first one.",
    lastChoice: "They liked my figures. I suspect you’d have preferred a duke who couldn’t count.",
    dry: "Ah. I’ll read the fine print next time.",
    repeatJab: "I should start charging your messenger for repeat deliveries.",
    boundary: "Save the ink. We’ve settled what you think of me.",
    missed: "Your absence was terrible for trade.",
    rent: "In silver? Send the whole flock.",
    selfDoubt: "One bad call doesn’t bankrupt a kingdom. What can you still save?",
    hearsay: "I’d pay more attention to who profits from passing that along.",
    absurd: "I charge extra for answering questions like that.",
    oddAgain: "Who’s paying for this ink?",
    worm: "You’d earn your keep in the compost heap. We’d get along fine.",
    ducks: "Depends. Are they paying rent?",
    shame: "Depends. What exactly are you charging me with?",
    shameJab: "You got your insult in. Do you want a receipt?",
    conscience: "Aye. The books balance a lot more easily than my conscience.",
    brag: "I’ll take that wager. What odds are you giving me?",
    impatient: "You’re the one with the move. What’s keeping you?",
    joke: "I charge a toll on this side.",
    pet: "A terrier. Good nose for rats, dreadful judge of men.",
    color: "Gold. Especially in stacks of twenty.",
    private: "Fishing for an heir to ransom? You’ll have to buy me dinner first.",
    ghost: "One of my debtors died last spring. I’d like to believe.",
    weather: "I’d pay good money for a dry pair of boots.",
    table: "I’ll trade you a wedge of cheese for a decent loaf.",
    family: "My family miss me most when the bills come due.",
    spyInsult: "You spent good silver putting spies in my court, then warned me in writing. Which of us did you call stupid?",
    spyThreat: "Ask your spies what I pay a double agent. Then read their reports again.",
    spyClaim: "I hope you pay by the secret. By the day gets expensive.",
    bluffCheck: "Ink costs less than a spy. Tell me one thing you couldn’t see from your side of the field.",
    insider: "What are you paying? I’d hate to lose a good officer over a few coppers.",
    source: "Keep the name. What did you buy?",
    confess: "A pity. I was hoping you’d take a few wages off my hands.",
    studyFight: "Knowing how I fight is cheap. Stopping me costs troops.",
    mixedPraise: "A compliment and a threat in the same letter. Saving on postage?",
    compliment: "Careful. A few more kind words and I might give you a fair price.",
    forgiveInsult: "Apology accepted. I won’t charge you for the insult.",
    weary: "Nobody counts the empty chairs when they tally a victory. How long a truce do you want?",
    clarify: "Plain words, please. What do you want from me?",
    challenge: "Please, spend your best troops proving me wrong.",
    mercy: "A quiet border might save us both a few pikemen.",
    aim: "I want the outpost you leave empty to take another.",
    breach: "Your last broken promise still figures in my price.",
    honor: "You kept your word. That makes the next bargain less risky.",
    counter: "I’d wait for a guard to leave, then take the empty site.",
  },
  raider: {
    castleWarning: "I’ve got my eye on your gates. Who’ll stop me?",
    reinforcement: "I’d look for a way to strike from",
    tradeoff: "I’d rather make you chase me than sit there waiting for a fight.",
    resume: "Good. I was hoping for another round with you.",
    suspicion: "I saw an opening. I wasn’t sure whether you’d left it on purpose.",
    bait: "You had my attention. Getting me to commit the whole charge is harder.",
    approach: "You could strike",
    prediction: "I reckon you’ll hit",
    strategy: "I’m looking for a gap wide enough to get past your front line.",
    rebuild: "Time for you to rebuild means time for me to mass a charge. Still want it?",
    pauseReason: "I need a breather. I don’t want you building a wall while I take it.",
    regroup: "Need a breather? Ask for a truce while you can.",
    pressure: "Can you hold that line?",
    lastCall: "Last move. Going to make it count?",
    expiry: "Sharpen your pikes.",
    anticipate: "I’d sooner hit you there than wait for you to come to me.",
    sportsmanship: "You too. Make me earn it.",
    friends: "Ask me again over a drink when the fighting’s done.",
    criticism: "Maybe. Let’s see what you do about it.",
    priceReason: "You’re asking me to let a target sit there.",
    distrust: "You can hold me to a pact. Outside it, I’ll take my chances.",
    fondness: "You’ve got the nerve to ask me that in the middle of a fight.",
    admit: "Yes. I’d hate to have you at my gates.",
    deflect: "I’m keeping my plans to myself. You’ll see soon enough.",
    assurance: "If I agree to spare a site, even I have to wait until the deal ends.",
    repair: "Keep your next deal to the bitter end. Then we’ll talk.",
    mixedRecord: "Aye. I’ll shake your hand. I still won’t turn my back on you.",
    repairExample: "Ask for a truce. Hold your fire even if I leave a gate wide open.",
    fear: "Aye, a little. I’d be a fool to let you near my gates.",
    bluff: "Call it and see. I’ve been itching for a fight.",
    respect: "Ha, you saw it too. Your turn.",
    thanks: "Any time. Now give me a fight.",
    apology: "I’m still sore about it. Glad you said it, though.",
    advice: "I’d look for a thin guard and hit before help arrives.",
    interpretation: "I’m wondering who’s left to stop me if I charge.",
    like: "Aye. I’d share a drink with you after this.",
    setupRisk: "No points yet. That gives me one march to strike first.",
    askSite: "Which site do you want my soldiers to avoid?",
    askDuration: "How long do I hold them back, 1, 2 or 3 turns?",
    intro: "Leave a weak garrison and I’ll test it.",
    weakness: "Leave a tempting target in reach, then make sure you can take it back.",
    hello: "You caught me on my way out. What do you need?",
    trust: "I’ll trust you once I’ve seen you keep a deal.",
    stung: "Of course it stung. I’m proud of this crown.",
    shrug: "A scratch. You’ll have to swing harder.",
    renewal: "Well, that was a short peace.",
    afterBluff: "Now you try it with a sword. Let’s see how steady your hand is.",
    pressed: "You’ve got me cornered. I can still swing.",
    doubtPraise: "One minute you’re at my throat, the next you’re raising a toast. Which is it?",
    askedAgain: "It did. You’ve had your answer twice. Now what?",
    secondApology: "All right. Next time, take a breath before you pick up the pen.",
    kin: "I’d rather face you than my grandmother. She fights dirty.",
    crown: "Come get it. I’ll even bow so you can reach.",
    truceJab: "Save some of that for when the truce ends.",
    wit: "Good. You won’t need to think too hard to beat me, then.",
    jester: "Laugh while you can. I intend to enjoy my turn.",
    cut: "Oh, I’m going to enjoy beating you.",
    laugh: "Ha! You should hear what my men call me.",
    friend: "I like you too. Try to survive this, will you?",
    afraid: "I’m scared every time. I just happen to be loud about it.",
    bravado: "That’s more like it. Bring the nerves with you. I always do.",
    guardDown: "So much for being invincible. Takes guts to admit it.",
    laughAgain: "Save one for supper. My lot could use a laugh.",
    accused: "I’ll call you a rival. You’ve earned that much.",
    stunt: "In full armor? Once. Then my men have to roll me home.",
    grief: "Damn. I had a clever answer ready. It can wait.",
    missing: "I wish I knew what to tell you. Waiting by the gate is hell.",
    bereaved: "Your {kin}? Hell. I’m sorry. I’ll spare you the speech about glory.",
    care: "Aye. I remember every face on my first march.",
    revenge: "Then come for me. Leave the ones who had no say in it out of this.",
    gentle: "All right. No more ribbing. What’s the trouble?",
    learn: "Tap one of your blue sites. See where you can march? Check the defenders before you commit.",
    irony: "Ha! Too late. I’ve already told the lads you admire me.",
    movePraise: "Ha! I was hoping you caught that.",
    takeBack: "Too late. I read the first one out to the lads.",
    lastChoice: "They wanted someone who could win a fight. Care to help me prove them right?",
    dry: "Right. Wink next time. It’s a long way across the field.",
    repeatJab: "Aye, that’s what you said. Got a second verse?",
    boundary: "Give your poor messenger a rest.",
    missed: "Of course. Nobody else here gives me a decent argument.",
    rent: "They can pay the night watch. Nobody will sleep anyway.",
    selfDoubt: "Ease up. I’m supposed to be the one giving you hell.",
    hearsay: "Let whoever said it come here and say it louder.",
    absurd: "Hang on. I’ve got to read that one out to the lads.",
    oddAgain: "Have you been at the camp ale?",
    worm: "I’d guard you with my life. Unless we went fishing.",
    ducks: "Enough to wake the dead. One, in my experience.",
    shame: "For which part? You’ll have to narrow it down.",
    shameJab: "You’ve called me worse. Try saying it from this side of the wall.",
    conscience: "Ask me when the shouting stops. That’s when it gets to me.",
    brag: "Finally, someone almost as proud as I am.",
    impatient: "You want excitement? Come for my crown.",
    joke: "Because I dared it to.",
    pet: "I had a hawk. She had other plans.",
    color: "Orange, just before the coals go white.",
    private: "You’re getting awfully personal for someone still in range.",
    ghost: "I’ve buried friends I still hear laughing. Does that count?",
    weather: "Rain or shine, we fight.",
    table: "I’d kill for a hot pie. Figuratively, for once.",
    family: "Of course. Who else is going to start an argument at supper?",
    spyInsult: "Stupid, am I? Send your spies to the front. They can watch us settle that.",
    spyThreat: "Bring your spies along. I want witnesses.",
    spyClaim: "Good. Have them tell you which gate I’m coming through.",
    bluffCheck: "I’ll believe you when you beat me to my next target.",
    insider: "Then you’ve found someone brave enough to lie to both of us.",
    source: "Keep your secret. Let’s see what it wins you.",
    confess: "Ha! For a moment there I almost looked over my shoulder.",
    studyFight: "Good. I hate having to teach the same lesson twice.",
    mixedPraise: "You like the way I fight? Come closer.",
    compliment: "Say that again when the dust settles. I’ll buy the first drink.",
    forgiveInsult: "Forget it. I’ve heard worse at my own table.",
    weary: "I’m tired too. Give me a reason to call a truce.",
    clarify: "Speak plainly. What are you getting at?",
    challenge: "Then come through my gates. I’ll be waiting.",
    mercy: "You want time to rebuild. What do I get?",
    aim: "I want a road straight to your keep.",
    breach: "You broke your word. I’m still sore about it.",
    honor: "You stood by your word. I respect that.",
    counter: "I’d press the weakest garrison before it gets another guard.",
  },
};

export const rivalVoice = (profile: OpponentProfile) => ({
  ...voices[profile.archetype], ...profile.dialogue,
});

export type OpponentProfile = {
  id: OpponentId;
  archetype: keyof typeof voices;
  dialogue?: Partial<typeof voices.scout>;
  displayName: string;
  // Shorter label for monument prefixes and tight HUD copy.
  shortName: string;
  realm: string;
  // How briefing / chat copy should address them.
  voiceName: string;
  pronouns: OpponentPronouns;
  // A public, enduring belief that makes a rival's choices and voice cohere.
  // It is context for the model, never a deterministic rule that chooses a
  // move on its behalf.
  doctrine: string;
  fixedTraits: FixedTraits;
};

const capitalise = (word: string) =>
  word.length ? word[0].toUpperCase() + word.slice(1) : word;

// Name swap plus pronoun swap for a line written about Ruby. Bare "her" is
// treated as possessive ("her strength"), which is how the engine's reasons
// use it. Object "her" ("offer her terms") must be written with
// `pronouns.object` at the template, not passed through here.
export const inOpponentVoice = (line: string, profile: OpponentProfile) => {
  const named = line.replace(/(?<!Empress )\bRuby\b/g, profile.shortName);
  const pronouns = profile.pronouns;
  if (pronouns.subject === "she") return named;
  return named
    .replace(/\bherself\b/g, pronouns.reflexive)
    .replace(/\bHerself\b/g, capitalise(pronouns.reflexive))
    .replace(/\bhers\b/g, pronouns.absolute)
    .replace(/\bHers\b/g, capitalise(pronouns.absolute))
    .replace(/\bShe\b/g, capitalise(pronouns.subject))
    .replace(/\bshe\b/g, pronouns.subject)
    .replace(/\bHer\b/g, capitalise(pronouns.possessive))
    .replace(/\bher\b/g, pronouns.possessive);
};

const rubyTraits = (): FixedTraits => {
  const opening = initialRubyCognition();
  return {
    aggression: opening.aggression,
    caution: opening.caution,
    honor: opening.honor,
    pride: opening.pride,
    opportunism: opening.opportunism,
    vindictiveness: opening.vindictiveness,
  };
};

export const OPPONENT_PROFILES: Record<OpponentId, OpponentProfile> = {
  "Empress Ruby": {
    id: "Empress Ruby",
    archetype: "scout",
    displayName: "Empress Ruby",
    shortName: "Ruby",
    realm: "CRIMSON COURT",
    voiceName: "Empress Ruby",
    pronouns: shePronouns(),
    doctrine: "Victory is making every choice feel inevitable.",
    fixedTraits: rubyTraits(),
  },
  // Sunstone — measured, keeps her word, hard to bait into a bad attack.
  "Queen Marigold": {
    id: "Queen Marigold",
    archetype: "guardian",
    dialogue: { honor: "You kept your word. That carries weight in Sunstone." },
    displayName: "Queen Marigold",
    shortName: "Marigold",
    realm: "SUNSTONE KINGDOM",
    voiceName: "Queen Marigold",
    pronouns: shePronouns(),
    doctrine: "An oath and an army are both wasted when spent carelessly.",
    fixedTraits: {
      aggression: 0.45,
      caution: 0.78,
      honor: 0.92,
      pride: 0.7,
      opportunism: 0.35,
      vindictiveness: 0.28,
    },
  },
  // Frostpine — waits for the cheap deal, less loyal to a sealed oath.
  "Duke Bramble": {
    id: "Duke Bramble",
    archetype: "trader",
    displayName: "Duke Bramble",
    shortName: "Bramble",
    realm: "FROSTPINE REALM",
    voiceName: "Duke Bramble",
    pronouns: hePronouns(),
    doctrine: "The cheapest victory is the one an enemy makes possible.",
    fixedTraits: {
      aggression: 0.55,
      caution: 0.7,
      honor: 0.4,
      pride: 0.5,
      opportunism: 0.88,
      vindictiveness: 0.45,
    },
  },
  // Emberforge — strikes hard, remembers insults, burns bridges.
  "Lord Cinder": {
    id: "Lord Cinder",
    archetype: "raider",
    displayName: "Lord Cinder",
    shortName: "Cinder",
    realm: "EMBERFORGE EMPIRE",
    voiceName: "Lord Cinder",
    pronouns: hePronouns(),
    doctrine: "Mercy costs more than fire.",
    fixedTraits: {
      aggression: 0.95,
      caution: 0.28,
      honor: 0.3,
      pride: 0.85,
      opportunism: 0.7,
      vindictiveness: 0.92,
    },
  },
  ...Object.fromEntries<OpponentProfile>(frontierIds.map(id=>{
    const f=frontiers[id];
    const [aggression,caution,honor,pride,opportunism,vindictiveness]=f.traits;
    return [id,{id,displayName:id,shortName:id.split(" ")[1],voiceName:id,realm:f.realm.toUpperCase(),
      pronouns:f.female?shePronouns():hePronouns(),archetype:f.archetype,doctrine:f.doctrine,dialogue:f.dialogue,
      fixedTraits:{aggression,caution,honor,pride,opportunism,vindictiveness}} satisfies OpponentProfile];
  })) as Record<FrontierId,OpponentProfile>,
};

export const isOpponentId = (value: unknown): value is OpponentId =>
  typeof value === "string" && Object.hasOwn(OPPONENT_PROFILES, value);

export const opponentProfile = (id: OpponentId = "Empress Ruby"): OpponentProfile =>
  OPPONENT_PROFILES[isOpponentId(id) ? id : "Empress Ruby"];

// Briefings are handed a voice name, not an id. An unknown name stays Ruby so
// a prompt written for her is not rewritten into someone else's pronouns.
export const profileByVoice = (name?: string): OpponentProfile | undefined => {
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed) return undefined;
  return (Object.values(OPPONENT_PROFILES) as OpponentProfile[]).find(
    (profile) =>
      profile.voiceName === trimmed ||
      profile.displayName === trimmed ||
      profile.shortName === trimmed ||
      profile.id === trimmed,
  );
};

// Fresh cognition for a match open: rival's fixed traits, board dynamics at zero.
export const initialCognitionFor = (id: OpponentId = "Empress Ruby"): RubyCognition => {
  const opening = initialRubyCognition();
  return { ...opening, ...opponentProfile(id).fixedTraits };
};

// A personal jab can have a subject, even when the tone classifier supplies the intent.
export function retorts(v:ReturnType<typeof rivalVoice>,text:string) {
  const subject = /\b(?:mother|mom|mama|mommy|family|grandma|grandmother|father|dad|parents)\b/i.test(text) ? v.kin
    : /\bcrown\b/i.test(text) ? v.crown
    : /\b(?:brains?|braindead|retard(?:ed)?|retart|moron|smarter|smart|clever|stupid|wit|intelligence)\b/i.test(text) ? v.wit
    : /\b(?:clown|joke|jester|muppet|circus)\b/i.test(text) ? v.jester : v.cut;
  return [...new Set([subject,v.cut,v.challenge,v.counter])];
}

export function retaliationWeight(grievance: number, vindictiveness: number) {
  return Math.min(1, Math.max(0, grievance) * 3) * vindictiveness;
}
