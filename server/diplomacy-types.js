// Ongoing clauses constrain play while the deal is active. Immediate clauses
// resolve once, when the deal is accepted, and never bind a later turn.
// A tribute paid once resolves on acceptance; the same clause marked `perTurn`
// binds every turn the deal stands, so timing is a property of the clause and
// not only of its kind.
export const clauseTiming = (clause) => {
    const kind = typeof clause === "string" ? clause : clause.kind;
    // A hostage is held for as long as the deal stands, which is the whole point
    // of one: it resolves at the end, in one direction or the other.
    if (kind === "ceasefire" || kind === "spare" || kind === "hostage")
        return "ongoing";
    if (typeof clause !== "string" && clause.kind === "tribute" && clause.perTurn)
        return "ongoing";
    return "immediate";
};
//# sourceMappingURL=diplomacy-types.js.map