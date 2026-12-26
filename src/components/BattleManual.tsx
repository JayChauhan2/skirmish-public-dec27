import { useEffect, useRef } from "react";
import { Rowan } from "./BattleGuide";
import journal from "../assets/field-journal.webp";
import pikeman from "../assets/recruit-pikeman.webp";
import archer from "../assets/recruit-archer.webp";

import { gemUses, gemRewards } from "../gemHelp";

export function BattleManual({ rival, advice, wallet, onClose }: { wallet?: {saved: number; pending: number}; rival: string; advice: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const book = dialog.current;
    book?.showModal();
    return () => book?.close();
  }, []);

  return (
    <dialog className="battle-manual" ref={dialog} aria-label={wallet ? "Your gems" : "How to play"} onCancel={onClose}>
      <div className="manual-cover">
        <img src={journal} alt="" />
        <h2>{wallet ? "Your gems" : "Field manual"}</h2>
        <button type="button" onClick={onClose} autoFocus>Got it</button>
      </div>
      <div className="manual-page" tabIndex={0} role="region" aria-label="Field manual chapters">
        {wallet ? <>
          <h3>You have {wallet.saved.toLocaleString()} gems.</h3>
          <p>{gemUses}</p>
          <h3>How to earn more</h3>
          <p>{gemRewards}</p>
          {wallet.pending > 0 && <p><strong>Win or draw to keep the {wallet.pending} extra gems from this battle.</strong></p>}
        </> : <>
        <div className="manual-advisor">
          <Rowan className="manual-rowan" card={{ title: advice, gesture: "explain" }} />
          <p><strong>Rowan</strong><br />{advice}</p>
        </div>
        <h3>Train troops</h3>
        <p>Select a blue home and choose its next recruit. Both sides playing once completes a round. Homes normally add one troop every three rounds, up to four. A hit or capture costs that home a round of training. Waiting never adds troops in battle.</p>
        <div className="manual-unit"><img src={pikeman} alt="" /><p><b>Pikemen</b>Tap <strong>Move Troops</strong> to see your routes. Tap any blue site with room for pikemen to send defenders there in one turn. You need an open route. Attacks from outposts and castles can travel up to five spaces.</p></div>
        <div className="manual-unit"><img src={archer} alt="" /><p><b>Archers</b>A gold arrow means only archers are here. They can shoot but cannot march. Tap <strong>Attack</strong>, pick an enemy building and choose how many arrows to send. Each archer carries one. Firing ends your turn. Unused arrows stay ready while the rest reload.</p></div>
        <details><summary>Smart Attack</summary><p>Tap an enemy building first. Review the suggested origin, losses and survivors. Use + or − to change the march. If pikemen can’t take the site, Smart Attack suggests ready archers. They weaken defenders so pikemen can capture later. Confirm to spend your turn or cancel for free.</p></details>
        <details><summary>Gems and your kingdom</summary><p>{gemUses}</p><p>{gemRewards}</p></details>
        <details><summary>Cavalry, engineers and rangers</summary><p>Choose a unit below the map. Green sites let you move. Orange sites let you strike and return. Send pikemen to capture.</p><p>Rangers blunt charges. Engineers resist rangers. Cavalry stop engineers. Capture their base to force a retreat.</p></details>
        <details><summary>Field orders</summary><p>Each order ends your turn. Recruit troops at a friendly site to strengthen it. Scout a nearby garrison, then ambush it. Plant an agent to buy defections or sabotage a home. Post guards to stop spies, blockades and sieges.</p><p>Keep two soldiers at the staging post until a siege lands. Raids steal supplies. A blockade stops the next two deliveries. Open Diplomacy, then Battle log for active orders. Complete two different operations and finish without surrendering to earn 25 gems.</p></details>
        <details><summary>Potions</summary><p>Tap a flask, then a highlighted site, or drag the flask to preview its effect. Healing adds up to two pikemen. Rapid Fire reloads all your archers and speeds up later shots. Fire removes up to two defenders without capturing. Freeze blocks moves and shots on the enemy’s next turn. Using a potion spends one flask and keeps your turn. Release on empty ground to cancel.</p></details>
        <details><summary>Turns and scoring</summary><p>A march or a shot ends your turn. Use End Turn to pass. Sites score 1 point, strongholds 2 and castles 3. Taking a castle moves 3 points from one side to the other. Recapture reverses it. Capture every enemy site to win early, or lead after your 25th turn. A tie goes to sudden death.</p></details>
        <details><summary>Strongholds and supply carts</summary>
          <dl>
            <dt>Granary</dt><dd>Trains troops faster at your homes.</dd>
            <dt>Armoury</dt><dd>Reloads archers faster.</dd>
            <dt>Watchtower</dt><dd>Reveals a second enemy target.</dd>
            <dt>Shrine</dt><dd>Restores one potion after a full turn without it.</dd>
            <dt>Bridge head</dt><dd>Blocks one hit per attack. Whoever holds it can close the crossing for two turns.</dd>
            <dt>Supply cart</dt><dd>Neighboring kingdoms send supplies to whoever holds the marked site next turn. Pick a route you can defend or decline. If {rival} takes the site first, those reinforcements go to {rival} instead. Each cart brings up to three pikemen.</dd>
          </dl>
        </details>
        <details><summary>Writing royal letters</summary>
          <p>Choose Diplomacy, then Write a letter. You get three seals per battle. Sending costs one seal and no turn. Read replies in the Battle log.</p>
          <p>A personal letter can change trust. Swear to attack or reinforce and {rival} will judge your next march. A warning uses your proposal and may draw defenders. Attack there within two rounds or lose trust.</p>
        </details>
        <details><summary>Negotiating with {rival}</summary><p>Open Diplomacy before you move. Propose a truce to pause both sides’ attacks, or offer troops to protect one site. Review the terms before accepting. A decoy message can draw defenders to another site. Breaking your word makes {rival} less likely to trust you later.</p></details>
        </>}
      </div>
    </dialog>
  );
}
