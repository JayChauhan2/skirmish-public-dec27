import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { startCourt } from "../courtReader";
import KingdomHome, { BattleLoading } from "../KingdomHome";
import { isAnticipationDemo } from "../demo/anticipationDemo";
import { readFilmHash, readFilmShot } from "../film/shots";
import { prepareLobbyMusicFromGesture } from "../music";
import { playtestQuotaApplies } from "../playtestLedger";
import { prepareOpeningArt, type OpeningArt } from "./OpeningScene";
import { RubyOpening } from "./RubyOpening";
import { FeedbackCorner } from "../components/FeedbackCorner";

let initialLoadingDismissed = false;
const dismissInitialLoading = () => {
  if (initialLoadingDismissed) return;
  const loader = document.getElementById("initial-loading");
  if (!loader) return;
  initialLoadingDismissed = true;
  const styles = Array.from(document.querySelectorAll<HTMLLinkElement>("link[data-initial-style]")).map(link =>
    link.dataset.initialStyle === "ready"
      ? (link.media = "all", Promise.resolve())
      : new Promise<void>(resolve => {
          const done = () => {
            link.media = "all";
            resolve();
          };
          link.addEventListener("load", done, { once: true });
          link.addEventListener("error", done, { once: true });
          window.setTimeout(done, 5000);
        }),
  );
  void Promise.all(styles).then(() => {
    loader.classList.add("initial-loading-done");
    window.setTimeout(() => loader.remove(), 250);
  });
};

type Phase = "loading" | "uncover" | "opening" | "darken" | "prepare" | "reveal" | "ready";
const loadingFadeMs = 300;
const exitFadeMs = 150;
const revealFadeMs = 250;

export function Preview() {
  const params = new URLSearchParams(window.location.search);
  const battleLook = params.get("visual") === "battle";
  const [phase, setPhase] = useState<Phase>(() =>
    readFilmHash() !== "ruby" && !isAnticipationDemo() && !readFilmShot()
      && (params.has("visual") || !playtestQuotaApplies()) ? "loading" : "ready",
  );
  useEffect(() => {
    if (phase==="ready" && !battleLook && !isAnticipationDemo() && !readFilmShot()) void startCourt();
  }, [phase, battleLook]);
  useEffect(() => {
    if (phase !== "loading") dismissInitialLoading();
  }, [phase]);

  const [art, setArt] = useState<OpeningArt>();
  const finishOpening = useCallback(() => {
    prepareLobbyMusicFromGesture();
    setPhase("darken");
  }, []);
  const finishFade = useCallback(() => {
    setPhase(current => {
      if (current === "uncover") return "opening";
      if (current === "darken") return "prepare";
      if (current === "reveal") return "ready";
      return current;
    });
  }, []);

  useEffect(() => {
    if (phase !== "loading") return;
    let active = true;
    void prepareOpeningArt().then(loadedArt => {
      if (!active) return;
      setArt(loadedArt);
      setPhase("uncover");
    });
    return () => {
      active = false;
    };
  }, [phase]);

  useEffect(() => {
    const duration = phase === "uncover" ? loadingFadeMs
      : phase === "darken" ? exitFadeMs
      : phase === "reveal" ? revealFadeMs : null;
    if (duration === null) return;
    const timer = window.setTimeout(finishFade, duration + 1500);
    return () => window.clearTimeout(timer);
  }, [finishFade, phase]);

  useEffect(() => {
    if (phase !== "prepare") return;
    const reveal = () => setPhase(current => current === "prepare" ? "reveal" : current);
    if (battleLook) return reveal();
    // Slow transfers continue alongside the naming form.
    const timer = window.setTimeout(reveal, 2000);
    void startCourt().then(reveal);
    return () => window.clearTimeout(timer);
  }, [phase, battleLook]);

  const showGame = phase === "prepare" || phase === "reveal" || phase === "ready";
  return (
    <div className="skirmish-entry" data-phase={phase}
      style={{ "--loading-fade-duration": `${loadingFadeMs}ms` } as CSSProperties}>
      {showGame ? (
        <div className="skirmish-entry-game" inert={phase !== "ready"}>
          <KingdomHome visualPreview={battleLook} bootLoaded entryReady={phase === "ready"} lobbyMusicReady={phase !== "prepare"} />
        </div>
      ) : art && (
        <RubyOpening art={art} started={phase === "opening"} onContinue={finishOpening} />
      )}
      {(phase === "loading" || phase === "uncover") && (
        <div className={`kingdom-home skirmish-entry-loading${phase === "uncover" ? " fading" : ""}`}
          onAnimationEnd={event => { if (event.target === event.currentTarget) finishFade(); }}>
          <BattleLoading />
        </div>
      )}
      {phase === "prepare" && !battleLook && (
        <div className="kingdom-home skirmish-entry-loading"><BattleLoading court /></div>
      )}
      {(phase === "darken" || phase === "reveal") && (
        <div key={phase} className={`skirmish-entry-curtain ${phase}`} aria-hidden="true"
          style={{ animationDuration: `${phase === "darken" ? exitFadeMs : revealFadeMs}ms` }}
          onAnimationEnd={finishFade} />
      )}
      <FeedbackCorner />
    </div>
  );
}
