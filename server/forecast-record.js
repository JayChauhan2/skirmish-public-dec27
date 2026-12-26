import { trajectoryWindow } from "./player-trajectory.js";
export const recordWindow = trajectoryWindow;
// Full trust at one attack in two. On a realm of a dozen monuments that is a
// strong top-1 rate, not a modest one, so it is the ceiling rather than the bar.
export const trustedHitRate = 0.5;
// Never silences the predictor outright. A run of misses should make the
// controller spend less on its read, not stop reading the player.
export const calibrationFloor = 0.2;
const finite = (raw, fallback = 0) => typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
const unit = (raw) => Math.max(0, Math.min(1, finite(raw)));
export const readForecastRecord = (raw) => {
    if (!Array.isArray(raw))
        return [];
    let previous = 0;
    return raw.slice(-recordWindow).flatMap((row) => {
        if (!row || typeof row !== "object")
            return [];
        const attempt = row;
        const seq = Math.floor(finite(attempt.seq));
        if (seq <= previous)
            return [];
        if (typeof attempt.expected !== "string" || !attempt.expected.trim())
            return [];
        if (typeof attempt.actual !== "string" || !attempt.actual.trim())
            return [];
        previous = seq;
        const expected = attempt.expected.trim().slice(0, 96);
        const actual = attempt.actual.trim().slice(0, 96);
        // The verdict is recomputed from the two names rather than trusted, so a
        // record cannot claim a hit its own fields contradict.
        return [{ seq, expected, actual, hit: expected === actual, confidence: unit(attempt.confidence) }];
    });
};
/** Opens an attempt only when there is a real claim to score. */
export const openForecast = (forecast) => {
    if (forecast.readiness !== "tracking")
        return undefined;
    const leading = forecast.targets[0];
    return leading ? { expected: leading.name, confidence: leading.probability } : undefined;
};
/** Resolves the standing claim against a march. Attacks score; marches home do not. */
export const resolveForecast = (record, open, event) => {
    if (!open || event.kind !== "attack")
        return record;
    return [...record, {
            seq: event.seq,
            expected: open.expected,
            actual: event.target,
            hit: open.expected === event.target,
            confidence: open.confidence,
        }].slice(-recordWindow);
};
export const forecastAccuracy = (record) => {
    const scored = record.length;
    const hits = record.filter(attempt => attempt.hit).length;
    return { scored, hits, rate: scored ? hits / scored : 0 };
};
// Laplace-smoothed so a single early miss cannot collapse the weight, and so an
// empty record sits exactly at the trusted rate: with nothing scored yet this
// returns 1 and the policy behaves as it did before any record existed.
export const forecastCalibration = (record) => {
    const { scored, hits } = forecastAccuracy(record);
    const smoothed = (hits + 1) / (scored + 2);
    return Math.max(calibrationFloor, Math.min(1, smoothed / trustedHitRate));
};
//# sourceMappingURL=forecast-record.js.map