import { useEffect, useRef } from "react";
import type { MatchStory } from "../../server/match-story";
import { sessionOutcomeMeta, type SessionOutcome } from "../../server/session-outcome";
import type { CampaignDelta } from "../campaignProgress";
import { icon3dUrl } from "../icons3d";
import gem from "../assets/gem.png";
import playerKeep from "../assets/player-keep.webp";
import rubyKeep from "../assets/ruby-keep.webp";
export type { SessionOutcome };

type EndStats = {
  monumentsCaptured: number;
  troopsMarched: number;
  troopsLost: number;
  troopsKilled: number;
  peakTerritory: number;
};

export type ScoreChange = { player: number; ruby: number; site?: string };

// Walk back to the start of the final lead. A negotiated transfer has no capture label.
export function scoreHighlight(changes: ScoreChange[], rival: string) {
  const lead = (s: ScoreChange) => Math.sign(s.player - s.ruby);
  let i = changes.length - 1;
  if (i < 1) return;
  const final = lead(changes[i]);
  while (i > 0 && lead(changes[i - 1]) === final) i--;
  if (!i) return;
  const { player, ruby, site } = changes[i];
  if (!site) return;
  const blue = player > changes[i - 1].player;
  const verb = changes[i - 1].site === site ? "retook" : "took";
  const actor = blue ? "You" : rival;
  const score = blue ? [player, ruby] : [ruby, player];
  if (final && i === changes.length - 1)
    return `${actor} ${verb} ${site} to take the lead, ${score.join("–")}.`;
  return final
    ? `${actor} ${verb} ${site} and kept the lead from ${score.join("–")} onward.`
    : `${actor} ${verb} ${site} to tie the score at ${player}–${ruby}.`;
}

type BattleEndCardProps = {
  changes?: ScoreChange[];
  onRematch?: () => void;
  outcome: SessionOutcome;
  citations: string[];
  letters?: import("../royalLetters").RoyalLetter[];
  rivalShortName: string;
  holdings: { player: number; ruby: number };
  stats: EndStats;
  campaignDelta?: CampaignDelta;
  rewardGems?: number;
  rewardLines?: string[];
  wins?: number;
  turnsPlayed?: number;
  overtime?: boolean;
  decisiveSite?: string;
  practice?: boolean;
  onReturn: () => void;
  onExportReplay?: () => void;
};

function verdict({ outcome, rivalShortName: rival, holdings, overtime, decisiveSite }: BattleEndCardProps) {
  switch (outcome) {
    case "territory_victory":
    case "territory_defeat": {
      const leader = outcome === "territory_victory" ? "You" : rival;
      const margin = Math.abs(holdings.player - holdings.ruby);
      const gap = `${margin} ${margin === 1 ? "point" : "points"}`;
      if (!overtime) return `${leader} led by ${gap} after the last turn.`;
      const play = decisiveSite ? `captured ${decisiveSite} and took` : "took";
      return `${leader} ${play} the first lead in overtime, winning by ${gap}.`;
    }
    case "stalemate": return "Neither side took the lead in overtime.";
    case "total_conquest": return "You captured every site.";
    case "overrun": return `${rival} captured every site.`;
    case "sued_for_peace": return `${rival} surrendered.`;
    case "terms_sealed": return `You and ${rival} agreed to peace terms.`;
    case "yielded": return `You surrendered to ${rival}.`;
  }
}

export function BattleEndCard(props: BattleEndCardProps) {
  const { outcome, citations, rivalShortName, holdings, stats, campaignDelta, rewardGems, rewardLines, turnsPlayed, practice, onReturn, onExportReplay } = props;
  const side = sessionOutcomeMeta(outcome).side;
  const heading = side === "victory" ? "Victory" : side === "draw" ? "Draw" : "Defeat";
  const highlight = !props.overtime && ["territory_victory", "territory_defeat", "total_conquest", "overrun"].includes(outcome)
    ? scoreHighlight(props.changes ?? [], rivalShortName) : undefined;
  const total = holdings.player + holdings.ruby;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const report = dialog.current;
    report?.showModal();
    return () => report?.close();
  }, []);
  const records = [
    ["Sites taken", stats.monumentsCaptured], ["Troops sent", stats.troopsMarched],
    ["Enemy losses", stats.troopsKilled], ["Your losses", stats.troopsLost],
  ] as const;
  const notes = citations.map(line => line.trim()).filter(Boolean).slice(0, 2);

  return (
    <dialog ref={dialog} className={`ruby-battle-result result-${side}`} aria-labelledby="ruby-result-heading" onCancel={event => event.preventDefault()}>
      <article className="ruby-end-card">
        <div className="ruby-end-body" tabIndex={0} role="region" aria-label="Battle report">
          <div className="ruby-end-hero">
            <div className="ruby-end-art" aria-hidden="true">
              {side !== "defeat" && <img src={playerKeep} alt="" />}
              {side !== "victory" && <img src={rubyKeep} alt="" />}
            </div>
            <div className="ruby-end-verdict">
              {practice && <span>Practice</span>}
              <h1 id="ruby-result-heading">{heading}</h1>
              <p>{verdict(props)}</p>
            </div>
          </div>
          <section className="ruby-end-score" aria-label="Final score">
            <div><span>You</span><b>{holdings.player}</b></div>
            <div className="ruby-end-score-center"><span>Final score</span><div className="ruby-end-score-track" aria-hidden="true"><i style={{ width: `${total ? holdings.player / total * 100 : 50}%` }} /></div></div>
            <div><span>{rivalShortName}</span><b>{holdings.ruby}</b></div>
          </section>
          {rewardGems === 0 && outcome !== "yielded" && <p className="ruby-end-highlight">{rewardLines?.find(line => line.startsWith("You lost")) ?? "A loss earns no gems."} Your savings are safe.</p>}
          {campaignDelta && <p className="ruby-end-highlight">
            {props.wins !== undefined && `You have ${props.wins} total ${props.wins === 1 ? "win" : "wins"}. `}
            {campaignDelta.standing}
          </p>}
          {highlight && <p className="ruby-end-highlight"><strong>Turning point</strong> {highlight}</p>}
          {!!props.letters?.length && <details className="ruby-end-record">
            <summary>Royal letters <small>{props.letters.length} sealed</small></summary>
            {props.letters.map((letter,index)=><p key={index}>
              <strong>Turn {letter.turn} · {letter.effect}</strong><br/>
              {rivalShortName} wrote “{letter.reply}”
              {letter.vow!=="personal" && <><br/>{letter.outcome ?? "The battle ended before your next march."}</>}
            </p>)}
          </details>}
          <details className="ruby-end-record">
            <summary>Battle record{turnsPlayed !== undefined && <small>{turnsPlayed} {turnsPlayed === 1 ? "turn" : "turns"}</small>}</summary>
            <dl>{records.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            {notes.map(line => <p key={line}>{line}</p>)}
            {rewardLines && rewardLines.length > 1 && rewardLines.map(line => <p key={line}>{line}</p>)}
          </details>
          {campaignDelta?.kind === "unlock" && <p className="ruby-end-highlight">{campaignDelta.headline}</p>}
          {campaignDelta && campaignDelta.kind !== "unlock" && <details className="ruby-end-record"><summary>{campaignDelta.label}</summary><p><strong>{campaignDelta.headline}</strong></p>{campaignDelta.detail && <p>{campaignDelta.detail}</p>}</details>}
          {!practice && <p className="ruby-end-feedback-nudge">Please fill out the short feedback form after you return to the kingdom.</p>}
        </div>
        <footer className="ruby-end-footer">
          {rewardGems !== undefined && <strong><img src={icon3dUrl("gem") || gem} alt="" />{rewardGems > 0 ? "+" : ""}{rewardGems} gems</strong>}
          {onExportReplay && <button type="button" onClick={onExportReplay}>Download replay</button>}
          <button type="button" onClick={onReturn} autoFocus={!props.onRematch}>Return to kingdom</button>
          {props.onRematch && <button type="button" onClick={props.onRematch} autoFocus>Rematch</button>}
        </footer>
      </article>
    </dialog>
  );
}

export const endCardFromStory = (story: MatchStory, extras: Omit<BattleEndCardProps, "outcome" | "citations">): BattleEndCardProps => ({ ...story, ...extras });
