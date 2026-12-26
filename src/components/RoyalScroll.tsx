import { useState } from "react";
import { pendingVow, SEALS, sealError, type RoyalLetter, type Vow } from "../royalLetters";

// A rehearsal owns its draft and never reaches the live send handler.
export function PracticeLetter() {
  const [draft,edit]=useState("Watch the road. My pikemen march at dawn.");
  const [vow,choose]=useState<Vow>("personal");
  const [target,chooseTarget]=useState("");
  const [stage,show]=useState<"menu"|"write"|"sealed">("menu");
  return <div className="ruby-letter-body" aria-label="Practice letter">
    {stage==="menu" ? <button type="button" onClick={()=>show("write")}>Write a letter · {SEALS} left</button>
      : stage==="write" ? <>
        <p>Practice only. Try a pledge or attach a warning. Sending costs no turn.</p>
        <RoyalScroll letters={[]} name="Empress Ruby" draft={draft} edit={edit} vow={vow}
          choose={v=>{choose(v);chooseTarget("");}} targets={["Bridge A"]} target={target} chooseTarget={chooseTarget}
          blocked={false} waiting={false} truce={false} send={()=>show("sealed")}/>
      </> : <>
        <p role="status">Practice seal used · {SEALS-1} left. {target ? "Ruby may defend "+target+". Attack there within two rounds or lose trust." : vow==="personal" ? "Your words can change Ruby’s trust." : "Ruby will check whether you "+vow+" on your next march. Keep your word to pay one fewer pikeman for protection."}</p>
        <p>In battle, open Diplomacy, then Battle log to reread letters and replies.</p>
        <button type="button" onClick={()=>show("write")}>Try again</button>
      </>}
  </div>;
}

export function SealRecord({letter,name}:{letter:RoyalLetter;name:string}) {
  return <article className="royal-record">
    <strong>Turn {letter.turn} · {letter.effect}</strong>
    <p>{letter.text}</p>
    <blockquote className="royal-answer" key={letter.text}>{letter.reply}<footer>— {name}</footer></blockquote>
    {letter.warning && <strong>Warning sent · {letter.warning} within two rounds</strong>}
    {letter.vow!=="personal" && <strong>Sworn to {letter.vow} · {letter.outcome ?? "Awaiting your next march"}</strong>}
  </article>;
}

export function RoyalScroll({letters,name,draft,edit,vow,choose,send,blocked,waiting,truce,targets=[],target="",chooseTarget}:{
  letters:RoyalLetter[];name:string;draft:string;edit:(s:string)=>void;vow:Vow;choose:(v:Vow)=>void;
  targets?:string[];target?:string;chooseTarget?:(s:string)=>void;
  send:()=>void;blocked:boolean;waiting:boolean;truce:boolean;
}) {
  const left=SEALS-letters.length;
  const error=sealError(draft,letters);
  const last=letters.at(-1);
  return <section className="royal-scroll">
    <h3>To {name} · {left} of {SEALS} seals left</h3>
    <div aria-live="polite">{last && <SealRecord name={name} letter={last}/>}</div>
    {left>0 ? <form onSubmit={e=>{e.preventDefault();if (!blocked && !error) send();}}>
      <textarea rows={3} aria-label="Royal letter" placeholder="Your Majesty…" maxLength={300} readOnly={waiting}
        value={draft} onChange={e=>edit(e.target.value)}/>
      {draft && error && <p role="alert">{error}</p>}
      {pendingVow(letters) ? <p>Your next march will test your word.</p> :
        <select aria-label="Pledge your next march" value={vow} disabled={waiting} onChange={e=>choose(e.target.value as Vow)}>
          <option value="personal">Personal letter</option>
          <option value="reinforce">I swear to reinforce next</option>
          {!truce && <option value="attack">I swear to attack next</option>}
        </select>}
      {!!targets.length && vow==="personal" && <select aria-label="Attach an attack warning" value={target} disabled={waiting} onChange={e=>chooseTarget?.(e.target.value)}>
        <option value="">No attack warning</option>
        {targets.map(site=><option key={site} value={site}>Warn of attack on {site}</option>)}
      </select>}
      <p>{target?"They may move to defend it. Attack there within two rounds or lose trust. This uses your proposal.":vow==="personal"?"Your words shape trust and future terms.":"Keep your pledge to save one pikeman on protection. Break it and you’ll pay one extra. Future warnings carry less weight after a lie."}</p>
      <button type="submit" disabled={blocked || !!error}>{waiting?"Awaiting a reply…":"Seal and send"}</button>
    </form> : <p>All three seals spent. Read your letters in the battle log.</p>}
  </section>;
}
