import { useEffect, useState } from "react";
import { GAME_DATA } from "../../server/game-data";
import { STRONGHOLD_ROLE_META } from "../../server/stronghold-roles";
import portrait from "../assets/rowan.webp";
import { Rowan } from "./BattleGuide";
import "./field-coach.css";

// Keep every clause of multi-event reports and signed terms visible.
export function BattleText({text}: {text: string}) {
  if (text.length <= 120) return text;
  return text.split(/(?<=[.!?])\s+/).map((part, index) =>
    index ? <span key={index} className="battle-text-detail"> {part}</span> : part);
}

export type ScoutReport = {
  previousGap?: number;
  clock?: number;
  turn: number;
  alert?: string;
  rival: string;
  forecast: string;
  locateForecast?: () => void;
  openingShrine?: { label: string; locate: () => void };
  rivalRefill?: { ready: boolean; canTake: boolean; site: string; potion: string; locate: () => void };
  last: string;
  markHome?: () => void;
  focusName?: string;
  focus?: () => void;
  lesson: string;
  sites: () => { name: string; owner: string; roster: string; detail: string; locate: () => void }[];
};

const pages = ["Advice", "Map", "Troops", "Help"] as const;
type Page = typeof pages[number];

export function FieldCoach({report, auto, pending, score, remaining}: {
  report: ScoutReport; auto: boolean; pending: boolean; score: string; remaining: number;
}) {
  const [showRival, setShowRival] = useState(false);
  const [muted, setMuted] = useState(false);
  const [page, setPage] = useState<Page | undefined>(auto && report.turn === 1 && !pending ? "Advice" : undefined);
  const { turn, rival, forecast, last, focus, lesson } = report;
  useEffect(() => {
    if (!auto || muted || turn !== 1 || pending) setPage(undefined);
  }, [auto, muted, turn, pending]);
  useEffect(() => {
    if (!page) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setPage(undefined); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [page]);
  const locate = (fn: () => void) => { setPage(undefined); fn(); };
  const alert = !muted && !pending && report.alert;
  if (!page) return (
    <button type="button" className="field-help" aria-label="Ask Rowan"
      title={alert ? `Ask Rowan about this: ${alert}` : "Ask Rowan"} onClick={() => setPage("Advice")}>
      <img src={portrait} alt="" draggable={false} />
      {alert && <span className="field-alert" role="status" aria-label={alert}>!</span>}
    </button>
  );
  return <aside className="field-coach" aria-label="Rowan’s battle guide">
    <div className="field-head">
      <Rowan className="field-portrait" card={{title:page, gesture:page === "Map" ? "point" : "explain"}} />
      <div><strong>Rowan</strong><small>{score} · {remaining} turn{remaining === 1 ? "" : "s"} left</small></div>
      <button aria-label="Close guide" onClick={() => setPage(undefined)}>×</button>
    </div>
    <nav>{pages.map(p => <button key={p} aria-pressed={p===page} onClick={() => { setPage(p); setShowRival(false); }}>{p}</button>)}</nav>
    <div className="field-scroll" key={page}>
    {page === "Advice" && <>
      <h3>{pending ? "Do you want this deal?" : turn === 1 ? `You’re blue. Beat ${rival} on points.` : remaining === 1 ? "This is the last turn." : `Your turn ${turn}`}</h3>
      <p>{pending ? `Read ${rival}’s terms. You can accept or refuse.` : <BattleText text={lesson} />}</p>
      {turn === 1 && !pending && <p>Each shield shows how many troops are there.</p>}
      {last && turn > 1 && !pending && <p className="field-news"><BattleText text={last} /></p>}
      {forecast && turn > 1 && !pending && <p className="field-news"><BattleText text={forecast} /> {report.locateForecast && <button className="field-locate" onClick={() => locate(report.locateForecast!)}>Show on map</button>}</p>}
    </>}
    {page === "Map" && <>
      <p>Tap a place to see it on the map. This won’t use your turn.</p>
      <nav aria-label="Show sites by owner">
        <button aria-pressed={!showRival} onClick={() => setShowRival(false)}>Your sites</button>
        <button aria-pressed={showRival} onClick={() => setShowRival(true)}>{rival}’s sites</button>
      </nav>
      {report.sites().filter(s => (s.owner !== "player") === showRival).map(s => <button key={s.name} data-side={s.owner} onClick={() => locate(s.locate)}>
        <b>{s.name}</b>
        <small>{s.roster}</small><small>{s.detail}</small>
      </button>)}
    </>}
    {page === "Troops" && <>
      <h3>Which troops do I need?</h3>
      <p><b>Pikemen</b> capture enemy sites or reinforce blue ones.</p>
      <p><b>Archers</b> shoot without moving. They need time to reload and can’t capture sites.</p>
      <details><summary>How do I train more?</summary>
        <p>Tap a blue home and choose which troop it trains next. A home normally adds one troop every three rounds. Damage pauses training for that round.</p>
        <p>Open Map to see when the next troop arrives. If a home is full, move pikemen out to make room.</p>
      </details>
      <details><summary>Which troops have an advantage?</summary>
        {GAME_DATA.troops.filter(t => t.counters.length).map(t => <p key={t.id}>{t.id === "archer" ? "An" : "A"} <b>{t.name}</b> deals 50% more damage against {t.counters.map(id => id === "archer" ? "an archer" : "a " + id).join(" or ")}.</p>)}
        <p>Scouts help defend a site. Medics deal no damage.</p>
      </details>
    </>}
    {page === "Help" && <>
      <h3>How do I win?</h3>
      <p>Hold more points than {rival} after your 25th turn, or take every site. Most sites are worth 1 point. Strongholds are worth 2. Castles are worth 3.</p>
      <details><summary>How do turns and ties work?</summary>
        <p>You get 25 turns. {rival} moves between yours. A round ends after both sides play.</p>
        <p>If the score is tied, the first side to pull ahead in the next 3 turns wins. If nobody does, it’s a draw. Surrendering counts as a loss.</p>
      </details>
      <details><summary>How do I defend a site?</summary>
        <p>Tap a blue site with pikemen. Choose Move Troops, then tap the blue site you want to defend. Check how many troops you’ll leave behind.</p>
        <p>A red path shows where {rival} might move. It’s a prediction, so you decide whether to respond.</p>
      </details>
      <details><summary>How do I attack?</summary>
        <p>Tap an enemy site. Smart Attack looks for pikemen who can take it or archers who can weaken it.</p>
        <p>Check the preview. If the attack fails, you lose all the pikemen you send. Confirm to use your turn or cancel for free.</p>
      </details>
      <details><summary>What can I ask for in Diplomacy?</summary>
        <p>Ask {rival} for a truce to stop attacks on both sides. To keep one site safe, open Diplomacy and choose Offer troops for protection.</p>
        <p>Check the price and how long the deal lasts. You’re only protected once both sides agree.</p>
      </details>
      <details><summary>How do I use potions?</summary>
        <p>Drag a potion onto a site before you move. Drop it on empty ground to cancel. You still get your turn.</p>
        <p><b>Healing</b> adds up to 2 pikemen. <b>Rapid Fire</b> reloads your archers and shortens their next wait.</p>
        <p><b>Fire</b> removes up to 2 defenders. <b>Freeze</b> stops troops at one enemy site from moving or shooting next turn.</p>
        <p>Hold the Shrine to get a used potion back. {rival} starts with 3 random potions.</p>
      </details>
      <details><summary>Why do different sites matter?</summary>
        <p>Lose your castle and 3 points go to your rival. Take it back to reclaim them. Homes train troops. Outposts let pikemen reach farther.</p>
        {Object.values(STRONGHOLD_ROLE_META).map(role => <p key={role.label}>{role.blurb}</p>)}
      </details>
      <details><summary>Who gets reinforcements?</summary>
        <p>When extra troops are on the way, hold the marked site next turn to get up to 3 pikemen. They need empty spaces to join.</p>
      </details>
    </>}
    </div>
    <footer>
      {auto && !muted && turn === 1 && <button onClick={() => setMuted(true)}>Stop tips</button>}
      <button onClick={() => {
        setPage(undefined);
        if (page === "Advice" && !pending) report.markHome?.();
      }}>Back to battle</button>
      {page === "Advice" && focus && !pending && <button title="Show on map without moving troops" onClick={() => locate(focus)}>Show {report.focusName}</button>}
    </footer>
  </aside>;
}
