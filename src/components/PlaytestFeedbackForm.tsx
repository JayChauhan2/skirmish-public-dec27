import { useEffect, useRef, useMemo, useState } from "react";
import {
  ENGAGING_OPTIONS,
  FOLLOW_UP_OPTIONS,
  HOW_MUCH_OPTIONS,
  INTERESTING_OPTIONS,
  STUCK_OPTIONS,
  canSendPlaytestFeedback,
  downloadPlaytestFeedback,
  feedbackComplete,
  submitPlaytestFeedback,
  type PlaytestFeedbackAnswers,
} from "../playtestFeedback";
import "./playtest-feedback.css";

type Props = {
  onDone: () => void;
  /** Close the overlay without marking feedback done (leave guard still nags). */
  onDefer?: () => void;
};

const Scale = ({
  label,
  low,
  high,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  low: string;
  high: string;
  min: number;
  max: number;
  value?: number;
  onChange: (n: number) => void;
}) => {
  const ticks = useMemo(
    () => Array.from({ length: max - min + 1 }, (_, i) => min + i),
    [min, max],
  );
  return (
    <fieldset className="pf-scale">
      <legend>{label}</legend>
      <div className="pf-scale-ends" aria-hidden="true">
        <span>{low}</span>
        <span>{high}</span>
      </div>
      <div className="pf-scale-ticks" role="radiogroup" aria-label={label}>
        {ticks.map((n) => (
          <button
            key={n}
            type="button"
            className={value === n ? "on" : undefined}
            aria-pressed={value === n}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        ))}
      </div>
    </fieldset>
  );
};

const Chips = ({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value?: string;
  onChange: (v: string) => void;
}) => (
  <fieldset className="pf-chips">
    <legend>{label}</legend>
    <div role="radiogroup" aria-label={label}>
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          className={value === opt ? "on" : undefined}
          aria-pressed={value === opt}
          onClick={() => onChange(opt)}
        >
          {opt}
        </button>
      ))}
    </div>
  </fieldset>
);

export const PlaytestFeedbackForm = ({ onDone, onDefer }: Props) => {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const sheet = dialog.current;
    sheet?.showModal();
    return () => sheet?.close();
  }, []);
  const [answers, setAnswers] = useState<Partial<PlaytestFeedbackAnswers>>({});
  const [busy, setBusy] = useState(false);
  const [thanks, setThanks] = useState<"sent" | "downloaded" | null>(null);
  const [failed, setFailed] = useState(false);
  const ready = feedbackComplete(answers);
  const canSend = canSendPlaytestFeedback();

  const set = <K extends keyof PlaytestFeedbackAnswers>(
    key: K,
    value: PlaytestFeedbackAnswers[K],
  ) => setAnswers((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    if (!ready || busy) return;
    if (!canSend) {
      download();
      return;
    }
    setBusy(true);
    setFailed(false);
    const { ok } = await submitPlaytestFeedback(answers as PlaytestFeedbackAnswers);
    setBusy(false);
    setFailed(!ok);
    if (ok) setThanks("sent");
  };

  const download = () => {
    if (!ready || busy) return;
    downloadPlaytestFeedback(answers as PlaytestFeedbackAnswers);
    setThanks("downloaded");
  };

  if (thanks) {
    return (
      <dialog ref={dialog} onCancel={onDone} className="pf-overlay" aria-modal="true" aria-label="Thanks">
        <div className="pf-card pf-thanks">
          <p>THANKS</p>
          <h1>{thanks === "sent" ? "Feedback received" : "Feedback file ready"}</h1>
          <span>{thanks === "sent"
            ? "Your feedback helps us see what worked in the match."
            : "Send the downloaded file to the person who invited you."}</span>
          <button type="button" className="pf-primary" onClick={onDone}>
            BACK TO KINGDOM
          </button>
        </div>
      </dialog>
    );
  }

  return (
    <dialog
      ref={dialog}
      onCancel={onDefer ?? onDone}
      className="pf-overlay"
      aria-modal="true"
      aria-label="Playtest feedback"
    >
      <form
        className="pf-card"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <header className="pf-head">
          <p>PLAYTEST · BEFORE YOU GO</p>
          <h1>How was the fight?</h1>
          <span>Tell us what worked and where you got stuck. This takes about 3 minutes.</span>
          {!canSend && <span>At the end, download your answers and match data to share with the person who invited you.</span>}
        </header>

        <Chips
          label="How much of the game did you play?"
          options={HOW_MUCH_OPTIONS}
          value={answers.howMuchPlayed}
          onChange={(v) => set("howMuchPlayed", v)}
        />
        <Scale
          label="Overall, how enjoyable was Skirmish?"
          low="Not enjoyable at all"
          high="Extremely enjoyable"
          min={1}
          max={10}
          value={answers.enjoyment}
          onChange={(n) => set("enjoyment", n)}
        />
        <Scale
          label="How clear was it what you were supposed to do at each stage?"
          low="Completely confusing"
          high="Completely clear"
          min={1}
          max={10}
          value={answers.clarity}
          onChange={(n) => set("clarity", n)}
        />
        <Chips
          label="Where did you feel most confused or stuck?"
          options={STUCK_OPTIONS}
          value={answers.stuckWhere}
          onChange={(v) => set("stuckWhere", v)}
        />
        <Scale
          label="How likely are you to play an improved version again?"
          low="Definitely would not"
          high="Definitely would"
          min={1}
          max={10}
          value={answers.playAgain}
          onChange={(n) => set("playAgain", n)}
        />
        <Chips
          label="What felt most interesting or different?"
          options={INTERESTING_OPTIONS}
          value={answers.interesting}
          onChange={(v) => set("interesting", v)}
        />
        <Chips
          label="Did the game's responses to your actions make it more engaging?"
          options={ENGAGING_OPTIONS}
          value={answers.responsesEngaging}
          onChange={(v) => set("responsesEngaging", v)}
        />
        <Scale
          label="How likely are you to recommend Skirmish to a friend who likes strategy games?"
          low="Not at all likely"
          high="Extremely likely"
          min={0}
          max={10}
          value={answers.recommend}
          onChange={(n) => set("recommend", n)}
        />

        <label className="pf-text">
          <span>What was the most confusing, frustrating, or broken part?</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={answers.mostBroken ?? ""}
            onChange={(e) => set("mostBroken", e.target.value)}
            placeholder="Optional but useful"
          />
        </label>
        <label className="pf-text">
          <span>If you could change or add one thing, what would it be?</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={answers.oneChange ?? ""}
            onChange={(e) => set("oneChange", e.target.value)}
            placeholder="Optional"
          />
        </label>
        <Chips
          label="Open to a short follow-up or a future test?"
          options={FOLLOW_UP_OPTIONS}
          value={answers.followUp}
          onChange={(v) => set("followUp", v)}
        />

        {failed && <p role="alert">We couldn’t confirm your submission. You can retry or download a copy to share.</p>}
        <footer className="pf-foot">
          {onDefer && (
            <button type="button" className="pf-quiet" onClick={onDefer}>
              FINISH LATER
            </button>
          )}
          {failed && (
            <button type="button" className="pf-quiet" disabled={!ready || busy} onClick={download}>
              DOWNLOAD FEEDBACK AND SESSION
            </button>
          )}
          <button
            type="submit"
            className="pf-primary"
            disabled={!ready || busy}
          >
            {busy ? "SENDING…" : canSend ? "SUBMIT FEEDBACK" : "DOWNLOAD FEEDBACK AND SESSION"}
          </button>
        </footer>
      </form>
    </dialog>
  );
};
