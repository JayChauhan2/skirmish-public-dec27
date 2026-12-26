import type { CourtNotice } from "../battleReport";
import type { OpponentProfile } from "../../server/rival-profiles";
import { sealError, type RoyalLetter } from "../royalLetters";
const titles={
  castle:"At your gates", final:"Last move", breach:"Broken word", expiry:"Terms expiring",
  comeback:"A chance to regroup",lead:"The lead changes",pressure:"Exposed flank",
  convoy:"Supply convoy",border:"Border offer",protection:"A price for safety",
};

const insignia:Partial<Record<CourtNotice["kind"],string>>={
  castle:"M3 21V4h4v4h3V4h4v4h3V4h4v17H3ZM10 21v-5a2 2 0 0 1 4 0v5",
  breach:"M12 2 3 6v6l5 7 3-6-3-2 5-6m3-1 5 2v6l-4 7-5 3 4-10-3-2z",
  expiry:"M5 3h14M5 21h14M7 3v4l10 10v4M17 3v4L7 17v4M8 7h8",
  final:"M3 7l5 4 4-8 4 8 5-4-3 11H6zM6 21h12",
  lead:"M5 22V3l14 4-14 5",
  comeback:"M3 16l9-9 9 9M7 20l5-5 5 5",
  pressure:"M12 2v6m0 8v6M2 12h6m8 0h6M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0",
};

export function CourtMoment({notice,profile,portrait,record,draft,edit,send,answer,issue,waiting}:{
  notice:CourtNotice;profile:OpponentProfile;portrait?:string;record?:RoyalLetter;
  draft:string;edit:(text:string)=>void;send:()=>void;answer?:RoyalLetter;issue:string;waiting:boolean;
}) {
  const subject=notice.subject ?? "that post";
  const suggestion=({
    protection:record?.outcome?"Did I keep my word?":({
      scout:"What did your scouts see at "+subject+"?",
      guardian:"Why spare the garrison at "+subject+"?",
      trader:"What makes "+subject+" worth that price?",
      raider:"Why bargain when you could raid "+subject+"?",
    })[profile.archetype],
    pressure:"What makes you think I’ve left "+subject+" open?",
    final:(notice.gap??0)>0?"You’re ahead. What could still cost you the battle?":"What’s your last gamble?",
    comeback:"You’re ahead. What would you gain by letting me regroup?",
    castle:"How close are you to my gates?",
    expiry:record?.outcome?"Did I keep my word?":notice.truce?"Who do you think will strike first?":"What would earn another round of safety?",
    breach:"What would it take to earn your trust again?",
    lead:(notice.gap??0)<0?"What would you risk to catch me?":"What changed the balance?",
    convoy:"Who benefits if the convoy gets through?",
    border:"Why spare that border post?",
  })[notice.kind];
  const error=sealError(draft,[],true);
  return <section className="court-moment" data-event={notice.kind} data-voice={profile.archetype} aria-label={titles[notice.kind]}>
    <div className="court-speaker">{portrait && <img alt="" src={portrait}/>}<div>{profile.displayName}<strong>{titles[notice.kind]}</strong></div>
      {insignia[notice.kind] && <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{marginLeft:"auto"}}>
        <path d={insignia[notice.kind]}/>
      </svg>}
    </div>
    <p>{notice.line}</p>
    {record && <small>{record.outcome?.split(" · ")[0] ?? (record.vow!=="personal"?"You swore to "+record.vow:record.effect+" after your letter")}</small>}
    {answer ? <div role="status"><p>{answer.reply}</p><small>{answer.effect}</small></div> :
      <form onSubmit={e=>{e.preventDefault();if (!error && !waiting) send();}}>
        {!draft && <button type="button" disabled={waiting} aria-label={"Draft " + suggestion} onClick={()=>edit(suggestion)}>{suggestion}</button>}
        <input value={draft} onChange={e=>edit(e.target.value)} aria-label={"Reply to "+profile.shortName} readOnly={waiting} maxLength={180} placeholder="One reply · no seal needed"/>
        {(issue || (draft && error)) && <p role="alert">{issue || error}</p>}
        <button type="submit" disabled={waiting || !!error}>{waiting?"Awaiting reply…":"Send reply"}</button>
      </form>}
  </section>;
}
