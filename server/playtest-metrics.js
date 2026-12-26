export function measureBattles(rows) {
    const seen = new Set();
    const matches = [];
    const firstTurns = [];
    let instrumented = 0, forecasts = 0, hits = 0, rejected = 0, responses = 0;
    let duplicates = 0, excluded = 0, unmeasured = 0, invalid = 0;
    let measured = 0, previews = 0, issued = 0, smart = 0, smartIssued = 0;
    let potions = 0, retreats = 0, noTurn = 0, cancels = 0;
    for (const row of rows) {
        if (!row.match_id) {
            invalid++;
            continue;
        }
        if (seen.has(row.match_id)) {
            duplicates++;
            continue;
        }
        seen.add(row.match_id);
        const events = Array.isArray(row.commands) ? row.commands : [];
        const summary = events.at(-1);
        const data = summary?.name === "match_summary" ? summary.detail : undefined;
        if (row.practice || data?.exhibition === true) {
            excluded++;
            continue;
        }
        if (data?.telemetryVersion !== 2 || row.practice !== false ||
            data.exhibition !== false || typeof data.turnsPlayed !== "number" ||
            !Number.isSafeInteger(data.turnsPlayed) || data.turnsPlayed < 0) {
            unmeasured++;
            matches.push(row);
            continue;
        }
        matches.push({ ...row, turns_played: data.turnsPlayed,
            leave_at_turn: typeof data.leaveAtTurn === "number" ? data.leaveAtTurn : undefined });
        measured++;
        const has = (name, smartOnly = false) => events.some(e => e?.name === name && (!smartOnly || e.detail?.smart === true));
        if (row.result === "retreat")
            retreats++;
        if (!has("turn_start")) {
            noTurn++;
            continue;
        }
        const durations = data.completedTurnDurationsMs;
        if (Array.isArray(durations) && durations.length === data.turnsPlayed &&
            Number.isSafeInteger(durations[0]) && durations[0] >= 0)
            firstTurns.push(durations[0]);
        if (data.sessionMetricsVersion === 1)
            instrumented++;
        if (data.sessionMetricsVersion === 1 && has("order_rejected"))
            rejected++;
        if (data.sessionMetricsVersion === 1 && has("predictive_response"))
            responses++;
        for (const e of events) {
            if (data.sessionMetricsVersion !== 1 || e?.name !== "prediction_check" || typeof e.detail?.matched !== "boolean")
                continue;
            forecasts++;
            if (e.detail.matched)
                hits++;
        }
        if (has("order_preview")) {
            previews++;
            if (has("order_issued"))
                issued++;
            if (has("order_cancel"))
                cancels++;
        }
        if (has("order_preview", true)) {
            smart++;
            if (has("order_issued", true))
                smartIssued++;
        }
        if (has("potion_used"))
            potions++;
    }
    const fraction = (n, d) => d ? n + "/" + d : "n/a";
    const started = measured - noTurn;
    firstTurns.sort((a, b) => a - b);
    const mid = Math.floor(firstTurns.length / 2);
    const median = firstTurns.length
        ? ((firstTurns[mid] + firstTurns[Math.floor((firstTurns.length - 1) / 2)]) / 2000).toFixed(1) + " s"
        : "n/a";
    const lines = [
        `Measured live matches ${fraction(measured, matches.length)} · older or incomplete ${unmeasured}`,
        `Excluded practice or demo ${excluded} · duplicate IDs ${duplicates} · missing IDs ${invalid}`,
        `No player turn recorded ${fraction(noTurn, measured)} · explicit retreats ${fraction(retreats, measured)}`,
        `First completed player turn, median elapsed including idle time ${median} · timed ${fraction(firstTurns.length, started)} of matches with a player turn`,
        `Opened an order preview in matches with a player turn ${fraction(previews, started)} · issued an order in those matches ${fraction(issued, previews)}`,
        `Explicit cancel in preview matches ${fraction(cancels, previews)} · used a potion in matches with a player turn ${fraction(potions, started)}`,
        `Matches with rejected orders ${fraction(rejected, instrumented)} · predictive responses ${fraction(responses, instrumented)}`,
        `Correct targets among scored predictions ${fraction(hits, forecasts)}`,
        `Smart Attack issued in matches with Smart Attack preview ${fraction(smartIssued, smart)}`,
    ];
    return { matches, lines };
}
//# sourceMappingURL=playtest-metrics.js.map