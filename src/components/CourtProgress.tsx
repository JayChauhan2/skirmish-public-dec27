import { useSyncExternalStore } from "react";
import { courtProgress, subscribeCourt } from "../courtReader";

export function CourtProgress() {
  const { stage, percent } = useSyncExternalStore(subscribeCourt, courtProgress);
  if (["Preparing your opponents…", "Qwen active", "Qwen unavailable", "Dialogue offline"].includes(stage)) return null;
  const label = percent === 100 ? "Opening the council chamber…" :
    stage.startsWith("Verifying") ? "Checking the royal seals…" :
    percent < 26 ? "Summoning your rivals…" : "Gathering the royal court…";
  return <div className="court-transfer">
    <strong>{label} {percent}%</strong>
    <div className="battle-loading-progress" role="progressbar" aria-label="Preparing the court" aria-valuenow={percent}>
      <span style={{ width: percent + "%", animation: "none" }} />
    </div>
  </div>;
}
