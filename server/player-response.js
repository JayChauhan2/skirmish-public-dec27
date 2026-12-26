const bounded = (x) => Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
// Current observations decay by march. Promises and verified lies already live in cognition.
// Never add a derived score back to memory, even if the player reopens a menu.
export function playerResponse(mind, moves) {
    let pressure = 0, risk = 0, reaction = 0;
    for (const move of moves.slice(-8)) {
        const attack = move.kind === "attack";
        reaction = move.fieldResponse === "guard" ? 1 : move.fieldResponse === "withdraw" ? -1 : reaction * .55;
        pressure = .68 * pressure + .32 * (attack ? 1 : -1);
        risk = .68 * risk + .32 * (attack ? bounded(move.commitment + move.resistance - .7) : 0);
    }
    const honesty = bounded(mind.trust - mind.suspicion * .6 - mind.perceivedPlayerTreachery * .35);
    const loyalty = bounded(mind.sealedWord * .65 + honesty * .35);
    const diplomacy = bounded(Math.tanh(mind.honor * loyalty + honesty * .55 - mind.grievance * mind.pride * .5));
    // Expect defenders to hold. Look for openings after a withdrawal.
    const reserve = bounded(.18 * reaction * mind.caution + pressure * (.45 + mind.caution * .55) + risk * .25 - mind.aggression * mind.grievance * .45);
    const counter = bounded(-.24 * reaction * mind.opportunism + risk * mind.opportunism + mind.vindictiveness * mind.grievance - .4 * reserve);
    const brief = [
        reaction > .15 ? "They reinforced a threatened post" : reaction < -.15 ? "They pulled troops out of danger" : "",
        pressure > .42 ? "They keep attacking" : pressure < -.42 ? "They keep reinforcing" : "",
        risk > .35 ? "They commit heavily" : "",
        diplomacy < -.24 ? "You distrust them" : diplomacy > .24 ? "You trust them" : "",
    ].filter(Boolean).join(". ");
    return { pressure, risk, honesty, loyalty, diplomacy, reserve, counter, brief };
}
// Fund the most exposed home from a quieter one. No extra training, no change
// to unit types, and no transfers into or out of a damaged or full home.
export function trainingPriority(homes, reserve) {
    if (homes.length < 2 || reserve < .2)
        return;
    const sorted = [...homes].sort((a, b) => b.threat - a.threat);
    const to = sorted[0], from = sorted.at(-1);
    const amount = Math.min(from.progress, 1 - to.progress, .32 * reserve * (to.threat - from.threat));
    if (amount > .01)
        return { from: from.id, to: to.id, amount };
}
//# sourceMappingURL=player-response.js.map