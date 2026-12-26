import { useEffect } from "react";
import type { GuideGesture } from "./GuideSprite";
import rowan from "../assets/rowan.webp";
import { guideBlip, guideChirp } from "../guideVoice";

/** First live battle. Rowan uses the same production and march controls as normal play. */
import { UnitDrill } from "./FieldRanks";
export type GuideStage = "off" | "waiting" | "homes" | "move" | "archers" | "attack" | "convoy" | "units" | "letters" | "leaving";

const sessionKey = "skirmish.rowan.session.v1";
let shown = false;
export type LobbyTourStage = "builder" | "gems" | "record" | "battle";
export function pendingLobbyTour(): LobbyTourStage | undefined {
  try {
    const stage = sessionStorage.getItem(sessionKey);
    if (stage === "lobby" || stage === "builder") return "builder";
    if (stage === "gems" || stage === "record" || stage === "battle") return stage;
  } catch { /* Storage disabled */ }
}

export function sessionLessonSeen() {
  try { return shown || sessionStorage.getItem(sessionKey) === "1" || Boolean(pendingLobbyTour()); }
  catch { return shown; }
}
export function markSessionLesson(stage?: LobbyTourStage) {
  shown = true;
  try { sessionStorage.setItem(sessionKey, stage ?? "1"); } catch { /* Storage disabled */ }
}

export const GUIDE_DONE_KEY = "skirmish.guide.done.v1";
const guideKey = (testerId?: string) => testerId ? `${GUIDE_DONE_KEY}:${testerId}` : GUIDE_DONE_KEY;

export const guideAlreadySeen = (testerId?: string) => {
  try {
    return sessionLessonSeen() || window.localStorage.getItem(guideKey(testerId)) === "1";
  } catch {
    return false;
  }
};

export const markGuideSeen = (testerId?: string) => {
  try {
    window.localStorage.setItem(guideKey(testerId), "1");
  } catch {
    /* private window: the guide simply shows again next time */
  }
};

const cards = {
  homes: {
    title: "Train troops",
    text: "Pikemen move between sites. Archers shoot from here. Choose your next recruit.",
    gesture: "point",
  },
  move: {
    title: "Move pikemen",
    text: "Tap Move Troops, pick a site marked Move, then tap Move Here.",
    gesture: "point",
  },
  archers: {
    title: "Fire arrows",
    text: "Tap Attack, pick a target and choose how many arrows to fire. Each archer carries one.",
    gesture: "point",
  },
  convoy: {
    title: "Neighboring kingdoms",
    text: "Neighbors send supply carts. Pick a route you can defend or pass. Whoever holds the marked site next turn gets up to three pikemen.",
    gesture: "explain",
  },
  units:{title:"Move your battalions",text:"Check food beside your gems. Open Orders, pick a battalion, then a marked site.",gesture:"point"},
  letters: {
    title: "Three royal seals",
    text: "Open Diplomacy and choose Write a letter. Each letter costs one seal, no turn. Your words shape trust. Read replies in the Battle log.",
    gesture: "explain",
  },
  attack: {
    title: "Take ground",
    text: "Send pikemen to orange sites. Survivors capture them. Lead on points to win.",
    gesture: "explain",
  },
} satisfies Record<"homes" | "move" | "archers" | "attack" | "convoy" | "units" | "letters", { title: string; text: string; gesture: GuideGesture }>;

export const BattleGuide = ({
  stage,
  rivalName,
  offerStanding = false,
  onNext,
  onSkip,
}: {
  stage: Exclude<GuideStage, "waiting" | "off">;
  rivalName: string;
  offerStanding?: boolean;
  onNext: () => void;
  onSkip: () => void;
}) => {
  const leaving = stage === "leaving";
  const card = stage === "leaving" ? undefined : cards[stage];

  return (
    <>
      {card && <div key={stage} className="ruby-guide-focus" data-stage={stage} aria-hidden="true" />}
      <div className={`ruby-guide${leaving ? " leaving" : ""}`} role="dialog" aria-label="Rowan, your field scout">
        <Rowan card={card} className="ruby-guide-sprite" />
        {card && !leaving && (
          <div className="ruby-guide-card" key={stage}>
            <div className="ruby-guide-title">
              <b>Rowan</b>
              <span>{card.title}</span>
            </div>
            <p>{offerStanding && stage !== "units" && stage !== "convoy" && stage !== "letters" ? `Open Diplomacy to answer ${rivalName}’s offer.` : card.text}</p>{stage==="units"&&<UnitDrill/>}
            <div className="ruby-guide-actions">
              {stage !== "letters" && (
                <button type="button" className="ruby-guide-next" onClick={onNext}>Next</button>
              )}
              {stage === "letters" ? (
                <button type="button" className="ruby-guide-next" onClick={onNext}>Got it</button>
              ) : (
                <button type="button" className="ruby-guide-skip" onClick={onSkip}>Skip guide</button>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export function Rowan({card,className}:{card?:{title:string;gesture:GuideGesture};className:string}) {
  useEffect(() => {
    const frame = requestAnimationFrame(() => guideChirp(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const title = card?.title;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (title) guideBlip(title[0]);
      else guideChirp(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [title, card?.gesture]);

  return <img src={rowan} className={className} data-rowan={card?.gesture ?? "wave"}
    alt="" draggable={false} fetchPriority="high" />;
}
