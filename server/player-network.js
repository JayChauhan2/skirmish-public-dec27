export const sampleLimit = 128;
export const siteKinds = ["home", "outpost", "castle"];
export function validSample(s) {
    return Array.isArray(s) && s.length === 4 && s.every(Number.isInteger)
        && s[0] >= 0 && s[0] <= 3 && s[1] >= 0 && s[1] <= 10
        && s[2] >= 0 && s[2] <= 10 && s[3] >= 0 && s[3] <= 2;
}
const matrix = (rows, cols) => Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => .35 * Math.sin(17 * i + 3 * j + 1)));
const dot = (w, x) => w.reduce((v, a, i) => v + a * x[i], 0);
function update(hidden, output, x, h, error) {
    hidden.forEach((row, j) => {
        const delta = (1 - h[j] ** 2) * error.reduce((s, e, i) => s + e * output[i][j], 0);
        for (let k = 0; k < row.length; k++)
            row[k] += .06 * delta * x[k];
    });
    output.forEach((row, i) => {
        for (let j = 0; j < row.length; j++)
            row[j] += .06 * error[i] * h[j];
    });
}
// Share examples across site types when this particular matchup is still sparse.
// Inputs are previous site, force and resistance, plus the proposed target kind.
function attackStyle(samples, context) {
    const hidden = matrix(6, 10), output = matrix(2, 7);
    function forward([previous, sent, faced], kind) {
        const x = [0, 0, 0, 0, sent / 5 - 1, faced / 5 - 1, 0, 0, 0, 1];
        x[previous] = x[6 + kind] = 1;
        const h = [...hidden.map(row => Math.tanh(dot(row, x))), 1];
        const value = output.map((row, i) => 1 / (1 + Math.exp((i ? 1 : -1) - dot(row, h))));
        return { x, h, value };
    }
    for (let epoch = 0; epoch < 4; epoch++)
        samples.forEach((row, i) => {
            const actual = samples[i + 1] ?? context;
            if (actual[0] !== row[3])
                return;
            const { x, h, value } = forward(row, row[3]);
            const error = value.map((prediction, k) => actual[k + 1] / 10 - prediction);
            update(hidden, output, x, h, error);
        });
    return (kind) => forward(context, kind).value;
}
// Learn longer sequences only when they predict unseen attacks better than the
// last target alone. A match boundary clears the suffix, not the learned counts.
function sequencePrediction(samples, context, base) {
    const tables = Array.from({ length: 6 }, () => new Map());
    const evidence = tables.map(() => 0);
    let suffix = "";
    const odds = (row, i) => (row[i] + .5) / (row[0] + row[1] + row[2] + 1.5);
    for (const [previous, , , target] of samples) {
        if (previous === 3)
            suffix = "";
        else if (!suffix.endsWith(String(previous)))
            suffix = String(previous);
        let reference = 1;
        for (let i = 0; i < suffix.length; i++) {
            const key = suffix.slice(-i - 1);
            const row = tables[i].get(key) ?? [0, 0, 0];
            const p = odds(row, target);
            if (i === 0)
                reference = p;
            else
                evidence[i] = .95 * evidence[i] + Math.log(p / reference);
            row[target]++;
            tables[i].set(key, row);
        }
        suffix = (suffix + target).slice(-tables.length);
    }
    if (context[0] === 3 || !suffix.endsWith(String(context[0])))
        return base;
    const mixed = base.slice();
    let mass = 1;
    for (let i = 1; i < suffix.length; i++) {
        const row = tables[i].get(suffix.slice(-i - 1));
        if (!row || evidence[i] <= 0 || row[0] + row[1] + row[2] < 3)
            continue;
        const weight = Math.expm1(evidence[i]) / tables.length;
        for (let j = 0; j < 3; j++)
            mixed[j] += weight * odds(row, j);
        mass += weight;
    }
    return mixed.map(v => v / mass);
}
// Deterministic 7-6-3 network. Refit from bounded observations, so a worker
// retry or a reload cannot count the same action twice.
export function trainPlayer(raw, context) {
    if (!Array.isArray(raw) || raw.length < 3 || raw.length > sampleLimit ||
        !raw.every(validSample) || !validSample(context))
        return;
    if (raw.length < 6 && !raw.every(s => s[3] === raw[0][3]))
        return;
    const hidden = matrix(6, 7), output = matrix(3, 7);
    function forward([previous, amount, resistance]) {
        const x = [0, 0, 0, 0, amount / 10, resistance / 10, 1];
        x[previous] = 1;
        const h = [...hidden.map(w => Math.tanh(dot(w, x))), 1];
        const logits = output.map(w => dot(w, h));
        const exp = logits.map(v => Math.exp(v - Math.max(...logits)));
        const sum = exp.reduce((a, b) => a + b);
        return { x, h, probabilities: exp.map(v => v / sum) };
    }
    for (let epoch = 0; epoch < 4; epoch++)
        for (const sample of raw) {
            const { x, h, probabilities } = forward(sample);
            const error = probabilities.map((p, i) => Number(i === sample[3]) - p);
            update(hidden, output, x, h, error);
        }
    // Compare each transition with the player's overall habits before
    // observing its outcome. Predictable sequences earn more weight.
    const pool = [0, 0, 0];
    const transitions = Array.from({ length: 4 }, () => [0, 0, 0]);
    const odds = (counts, i) => (counts[i] + .5) / (counts[0] + counts[1] + counts[2] + 1.5);
    let evidence = 0;
    for (const [previous, , , target] of raw) {
        const row = transitions[previous];
        evidence += Math.log(odds(row, target) / odds(pool, target));
        row[target]++;
        pool[target]++;
    }
    const counts = transitions[context[0]];
    const total = counts[0] + counts[1] + counts[2];
    const weight = 1 / (1 + Math.exp(-evidence));
    const base = forward(context).probabilities.map((p, i) => weight * (6 * p + counts[i]) / (6 + total) + (1 - weight) * odds(pool, i));
    return sequencePrediction(raw, context, base);
}
// Kernel regression over prior attacks. The next row holds this attack's
// outcome. A new match starts with kind 3, so never join across that boundary.
function estimate(raw, context) {
    const probabilities = trainPlayer(raw, context);
    if (!probabilities || !validSample(context))
        return;
    const samples = raw;
    const style = attackStyle(samples, context);
    const styles = siteKinds.map((_, kind) => {
        let mass = 0, force = 0, resistance = 0;
        const low = [1, 1], high = [0, 0];
        samples.forEach(([previous, sent, faced, target], i) => {
            const outcome = samples[i + 1] ?? context;
            if (target !== kind || outcome[0] !== target)
                return;
            for (let k = 0; k < 2; k++) {
                low[k] = Math.min(low[k], outcome[k + 1] / 10);
                high[k] = Math.max(high[k], outcome[k + 1] / 10);
            }
            const distance = Number(previous !== context[0]) +
                ((sent - context[1]) ** 2 + (faced - context[2]) ** 2) / 32;
            const weight = Math.exp(-distance - (samples.length - i - 1) / 16);
            mass += weight;
            force += weight * outcome[1] / 10;
            resistance += weight * outcome[2] / 10;
        });
        if (!mass)
            return null;
        // Keep the estimate inside observed bounds. Similar past attacks
        // outweigh the cross-site prediction once six effective samples accrue.
        const predicted = style(kind);
        const blend = (sum, k) => (sum + 6 * Math.min(high[k], Math.max(low[k], predicted[k]))) / (mass + 6);
        return { force: blend(force, 0), resistance: blend(resistance, 1), confidence: mass / (mass + 2) };
    });
    return { probabilities, styles };
}
export function predictPlayer(raw, context, personal) {
    const shared = estimate(raw, context);
    const local = estimate(personal, context);
    if (!local || !Array.isArray(personal))
        return shared;
    if (!shared)
        return local;
    // Blend predictions instead of counting a single attack twice in one history.
    const weight = personal.length / (personal.length + 6);
    const mix = (a, b) => a + weight * (b - a);
    return {
        probabilities: shared.probabilities.map((p, i) => mix(p, local.probabilities[i])),
        styles: shared.styles.map((prior, i) => {
            const own = local.styles[i];
            if (!prior || !own)
                return own ?? prior;
            return { force: mix(prior.force, own.force), resistance: mix(prior.resistance, own.resistance),
                confidence: mix(prior.confidence, own.confidence) };
        }),
    };
}
//# sourceMappingURL=player-network.js.map