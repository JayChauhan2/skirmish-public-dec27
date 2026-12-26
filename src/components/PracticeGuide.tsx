import { UnitDrill } from "./FieldRanks";
import { BATTLE_GEMS, MATCH_REWARDS, matchRewardBreakdown } from "../../server/kingdom-economy";
import { useEffect, useState } from "react";
import { Icon3D } from "./Icon3D";
import { potionIconKind } from "../icons3d";
import { POTION_METADATA_MAP } from "../battleLoadoutSession";
import "./practice-guide.css";
import { Rowan } from "./BattleGuide";

const LINES = [
  "This is your castle. You’re Blue. I’m Rowan, your scout.",
  "This is your home. Train pikemen here to capture sites. For archers, tap Attack and choose how many arrows to fire.",
  "This is your outpost. Move pikemen here before they can attack.",
  "Select the marked home, then the outpost. Choose Move Here.",
  "Your pikemen are ready. In battle, Ruby moves next. Here she waits.",
  "Select the marked enemy to preview Smart Attack.",
  "This is Diplomacy. Choose Offer troops for protection to make Ruby a deal.",
  "Open Write a letter in Diplomacy. Each battle gives you three seals. Try one here for free.",
  "These are potions. Try one for free. It won’t use your turn.",
  "A neighboring kingdom sends a supply cart. Hold the marked site next turn to get up to three pikemen. If Ruby takes it first, she gets them.",
  "Check food beside your gems. Open Orders, pick a battalion, then a marked site.",
  "These are gems. Spend them on potions and landmarks. Buy Healing here with practice gems.",
  "Take every site or lead on points when time runs out.",
];

export const PRACTICE_LAST_STEP = LINES.length - 1;
/** Steps where the player must give an order, not press Next. */
export const PRACTICE_WAIT_STEPS = new Set([3, 5]);
/** Step that opens a sample diplomatic exchange. */
export const PRACTICE_CHAT_STEP = 6;
export const PRACTICE_LETTER_STEP = 7;
export const PRACTICE_POTION_STEP = 8;
export const PRACTICE_CONVOY_STEP = 9;

function ScoutDrill({ step, previewed }: { step: number; previewed: boolean }) {
  const limit = step === 3 ? 20 : 15;
  const [left, setLeft] = useState(limit);
  const [paused, setPaused] = useState(false);
  const running = !paused && !previewed && left > 0;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setLeft(seconds => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  if (!left || paused || previewed) {
    return <strong className="scout-result" role="status">
      {left && !paused ? step === 3 ? "✦ Swift march" : "✦ Quick strike" : "At your pace"}
    </strong>;
  }
  return (
    <button type="button" className="scout-drill" data-urgent={left <= 5 || undefined}
      aria-label="Turn off this countdown" title="Optional drill · Tap to turn off"
      onClick={() => setPaused(true)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" opacity=".25" />
        <circle cx="12" cy="12" r="9" pathLength="1" strokeDasharray={`${left / limit} 1`} />
      </svg>
      {step === 3 ? "Plan a march" : "Line up a strike"} · {left}s
    </button>
  );
}

export const PracticeGuide = ({
  step,
  onPotion,
  onBack,
  onNext,
  onSkip,
  onProtectionChoice,
  onLeaveProtection,
  guidedSpotlight = false,
  marching = false,
  previewed = false,
  returnToKingdom,
  spotlight = false,
  hint = "",
  drafted = false,
}: {
  step: number;
  returnToKingdom?: boolean;
  onPotion: (name: string) => string;
  onBack: () => void;
  onNext: () => void;
  /** Leave the lesson. */
  onSkip: () => void;
  onProtectionChoice: (choice: "accept" | "refuse") => boolean;
  onLeaveProtection?: () => void;
  guidedSpotlight?: boolean;
  marching?: boolean;
  previewed?: boolean;
  /** Dim-field intro: card stays bright and pulses until Next. */
  spotlight?: boolean;
  /** Suggested march command or the site in Ruby’s counteroffer. */
  hint?: string;
  drafted?: boolean;
}) => {
  const [bought, setBought] = useState(false);
  const shopping = step === PRACTICE_LAST_STEP - 1;
  const [result, setResult] = useState<keyof typeof MATCH_REWARDS>("victory");
  const purse = matchRewardBreakdown(result, { captures: 1 }).gems;
  const [effect, setEffect] = useState("");
  const [decision, setDecision] = useState<"cost" | "accept" | "refuse">();
  const offer = step === PRACTICE_CHAT_STEP && hint;
  const last = step >= PRACTICE_LAST_STEP;
  const sending = step === PRACTICE_CHAT_STEP && drafted && !offer;
  const waiting = PRACTICE_WAIT_STEPS.has(step) || step === PRACTICE_CHAT_STEP && decision !== "accept" && decision !== "refuse";
  const line = marching ? "Watch your pikemen reach the site."
    : guidedSpotlight && step === 5 && effect ? "Now select the marked site to preview Smart Attack."
    : guidedSpotlight && (step === 3 || step === 5) && hint ? hint
    : guidedSpotlight && last && returnToKingdom ? "Open Map Builder to choose a bonus for your next battle."
    : last && returnToKingdom ? "Let’s set up your kingdom in Map Builder. Choose the Banner and tap Save to start each battle with an extra troop at Bridge A."
    : shopping && bought ? `You have ${purse - 120} practice gems left. Healing adds up to two pikemen. Your real gems are untouched.`
    : sending ? "Send the terms. See what Ruby agrees to protect." : offer
    ? decision === "accept" ? `Your castle sent three pikemen. In a battle, this deal would stop Ruby from attacking ${hint} for her next three turns.`
      : decision === "refuse" ? `You keep your pikemen, but Ruby can still attack ${hint}.`
      : decision === "cost" ? `Pay three pikemen from your castle. Ruby agrees to spare ${hint} for her next three turns. You can still move.`
      : "Accept to save the site or refuse to keep your troops."
    : LINES[Math.min(step, LINES.length - 1)] ?? LINES[0];
  return (
    <aside
      className={`practice-guide${spotlight ? " practice-guide-spotlight" : ""}`}
      role="dialog"
      aria-label="Practice"
      data-intro={step === 0 || undefined}
    >
      <Rowan className="practice-rowan-portrait" card={{ title: line, gesture: last ? "cheer" : waiting ? "point" : "explain" }} />
      <div>
        <div className="practice-guide-head">
          <span>Rowan</span>
          {guidedSpotlight && PRACTICE_WAIT_STEPS.has(step) &&
            <ScoutDrill key={step} step={step} previewed={previewed || marching} />}
        </div>
        <p aria-live="polite">{line}</p>{step===PRACTICE_CONVOY_STEP+1&&<UnitDrill/>}
        {guidedSpotlight && step === 5 && !marching && (
          effect ? <p role="status">{effect}</p> : (
            <div className="practice-guide-actions">
              <button type="button" className="quiet" onClick={() => setEffect(onPotion("FIRE POTION"))}>TRY FIRE</button>
            </div>
          )
        )}
        {guidedSpotlight && last && hint && <p role="status">{hint}</p>}
        {offer && decision !== "accept" && decision !== "refuse" && (
          <div className="practice-guide-actions">
            {!decision && <button type="button" onClick={() => setDecision("cost")}>WHAT DOES IT COST?</button>}
            <button type="button" onClick={() => { if (onProtectionChoice("refuse")) setDecision("refuse"); }}>REFUSE</button>
            <button type="button" onClick={() => { if (onProtectionChoice("accept")) setDecision("accept"); }}>ACCEPT TERMS</button>
          </div>
        )}
        {step === 0 && <p>Win by holding every site or leading on points after your 25th turn.</p>}
        {step === 2 && <p>Sites score 1, strongholds 2, castles 3. Lose your castle and they gain your 3 points. Take it back to recover them.</p>}
        {step === PRACTICE_POTION_STEP && <>
          <div className="practice-flasks">
            {["HEALING POTION", "RAPID FIRE POTION", "FIRE POTION", "FREEZE POTION"].map(name =>
              <button type="button" key={name} title={POTION_METADATA_MAP[name]!.detail} onClick={() => setEffect(onPotion(name))}>
                <Icon3D kind={potionIconKind(name)} size={26} />{POTION_METADATA_MAP[name]!.name.replace(" Potion","")}
              </button>)}
          </div>
          <p role="status">{effect || "Try Fire to weaken a site before attacking."}</p>
        </>}
        {shopping && !bought && <>
          <div className="practice-guide-actions">
            {(["victory","draw","defeat"] as const).map((key,i) =>
              <button key={key} aria-pressed={key === result} className={key === result ? "" : "quiet"} onClick={() => setResult(key)}>{["WIN","DRAW","LOSS"][i]}</button>)}
          </div>
          <p role="status">{result === "defeat" ? `You lose the ${BATTLE_GEMS.capture} capture gems. Your savings stay safe.`
            : `${MATCH_REWARDS[result].gems} + ${BATTLE_GEMS.capture} for the capture = ${purse} practice gems.`}</p>
          <div className="practice-guide-actions">{purse >= 120
            ? <button type="button" onClick={() => setBought(true)}>BUY HEALING · 120</button>
            : <button type="button" onClick={() => setResult("victory")}>TRY A WIN</button>}</div>
        </>}
        <button type="button" className="practice-guide-skip" onClick={onSkip}>
          SKIP PRACTICE
        </button>
        <div className="practice-guide-actions">
          {!returnToKingdom && <button type="button" className="quiet" onClick={onBack}>EXIT</button>}
          {onLeaveProtection && waiting && <button type="button" className="quiet" onClick={onLeaveProtection}>SKIP DEAL</button>}
          {!waiting && (!shopping || bought) && (
            <button type="button" onClick={onNext}>
              {last ? returnToKingdom ? "OPEN MAP BUILDER" : "LET'S FIGHT" : "NEXT"}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
