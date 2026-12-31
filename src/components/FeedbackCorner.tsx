import { useEffect, useState } from "react";
import { PlaytestFeedbackForm } from "./PlaytestFeedbackForm";
import "./feedback-corner.css";

const OPEN_EVENT = "skirmish-open-feedback";

export const requestPlaytestFeedbackForm = () => {
  window.dispatchEvent(new Event(OPEN_EVENT));
};

export const FeedbackCorner = () => {
  const [open, setOpen] = useState(false);
  const [endFormOpen, setEndFormOpen] = useState(false);

  useEffect(() => {
    const syncEndForm = () => {
      setEndFormOpen(Boolean(document.querySelector('dialog.pf-overlay[aria-label="Playtest feedback"], dialog.pf-overlay[aria-label="Thanks"]')));
    };
    syncEndForm();
    const observer = new MutationObserver(syncEndForm);
    observer.observe(document.body, { childList: true, subtree: true });
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      observer.disconnect();
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  const close = () => setOpen(false);

  return (
    <>
      {!open && !endFormOpen && (
        <button
          type="button"
          className="feedback-corner"
          aria-label="Feedback Form"
          title="Feedback Form"
          onClick={() => setOpen(true)}
        >
          <span className="feedback-corner-mark" aria-hidden="true">✎</span>
          <span className="feedback-corner-label">Feedback Form</span>
        </button>
      )}
      {open && (
        <PlaytestFeedbackForm
          onDone={close}
          onDefer={close}
        />
      )}
    </>
  );
};
