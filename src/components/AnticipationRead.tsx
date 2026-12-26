import type { MarchEvent, ThreatForecast } from "../../server/player-trajectory";
import { forecastAccuracy, forecastCalibration, type ForecastAttempt } from "../../server/forecast-record";
import "../anticipation.css";

export type AnticipationView = {
  labels: Record<string, string>;
  forecast: ThreatForecast;
  events: MarchEvent[];
  observed?: { expected: string; actual: string; matched: boolean };
  response?: string;
  record?: ForecastAttempt[];
  seeded?: boolean;
};

// Every claim she made before the player moved, answered by what they then did.
// Shown because a prediction nobody checks proves nothing: this is the one place
// the read can be caught being wrong, and it is scored from the board rather
// than asserted. The spend line is the same calibration the policy actually
// reads, so the panel cannot flatter a forecast the controller has stopped
// trusting.
function ForecastScorecard({ record, name, place }: { place: (id: string) => string; record: ForecastAttempt[]; name: string }) {
  if (!record.length) return null;
  const { scored, hits } = forecastAccuracy(record);
  const spend = Math.round(forecastCalibration(record) * 100);
  return <div className="ruby-forecast-scorecard">
    <div className="ruby-scorecard-heading"><span>CORRECT PREDICTIONS</span><b>{hits} OF {scored}</b></div>
    <div className="ruby-scorecard-marks" aria-label={`${hits} of ${scored} predictions correct`}>
      {record.slice(-12).map(attempt => <i
        key={attempt.seq}
        className={attempt.hit ? "hit" : "miss"}
        title={`${name} expected ${place(attempt.expected)}. You attacked ${place(attempt.actual)}.`}
      >{attempt.hit ? "✓" : "✗"}</i>)}
    </div>
    <small>{spend >= 100
      ? `${name} trusts these predictions when choosing a move.`
      : `${name} relies less on these predictions after recent misses.`}</small>
  </div>;
}

export function AnticipationRead({ read, name, visible, onToggle }: {
  read?: AnticipationView; name: string; visible: boolean; onToggle: () => void;
}) {
  const place = (id: string) => read?.labels[id] ?? "an unknown site";
  const forecast = read?.forecast;
  const tracking = forecast?.readiness === "tracking";
  return <section className="ruby-anticipation" aria-label={`${name}'s anticipation`}>
    <div className="ruby-anticipation-heading"><b>WHAT {name.toUpperCase()} EXPECTS</b>
      <button onClick={onToggle} aria-pressed={visible} title="Show anticipated attack routes on the battlefield">{visible ? "PATHS ON" : "PATHS OFF"}</button>
    </div>
    <div className="ruby-march-memory" aria-label={`${forecast?.samples ?? 0} observed marches`}>
      {Array.from({ length: 8 }, (_, index) => {
        const event = read?.events.slice(-8)[index];
        return <i key={index} className={event ? event.kind : "empty"} title={event ? `${event.kind} · ${place(event.target)}` : "Unobserved"}>{event ? event.kind === "attack" ? "↗" : "◇" : "·"}</i>;
      })}
      <small>{forecast?.samples ?? 0} MARCHES</small>
    </div>
    <p>{forecast?.readiness === "truce" ? "The truce closes every attack route." : forecast?.readiness === "no-route" ? "No attacking force is in position." : forecast?.pattern ?? "Every march teaches your opponent."}</p>
    {read?.seeded && <small>DEMO · STARTED WITH SAMPLE HISTORY</small>}
    {tracking ? <>
      <small>YOUR LIKELY TARGETS</small>
      <div className="ruby-forecast-branches">
        {forecast.targets.slice(0, 3).map((target, index) => <div key={target.name} className={index === 0 ? "primary" : ""}>
          <span title={place(target.name)}>{place(target.name)}</span><i><em style={{ width: `${target.probability * 100}%` }} /></i><b>{Math.round(target.probability * 100)}%</b>
        </div>)}
      </div>
      <small>Estimates shift as you change your tactics.</small>
    </> : forecast?.readiness === "learning" && <small>Reading your first {Math.min(3, forecast?.attacks ?? 0)}/3 attacks.</small>}
    {read?.observed && <div className={`ruby-forecast-verdict ${read.observed.matched ? "read" : "surprised"}`} aria-live="polite">
      <b>{read.observed.matched ? "PREDICTION CORRECT" : "PREDICTION MISSED"}</b>
      <span>{name} expected {place(read.observed.expected)}. You attacked {place(read.observed.actual)}.</span>
    </div>}
    {read?.response && <div className="ruby-forecast-response"><span>COUNTERMOVE</span><p>{read.response}</p></div>}
    <ForecastScorecard place={place} record={read?.record ?? []} name={name} />
  </section>;
}
