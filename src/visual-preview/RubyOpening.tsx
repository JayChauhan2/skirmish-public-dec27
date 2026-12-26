import { useCallback, useEffect, useRef, useState } from "react";
import narration from "../assets/ruby-opening/ruby-battle-opening.mp3";
import { primeMusic } from "../music";
import { OpeningScene, paintFinale, throneShot, type OpeningArt } from "./OpeningScene";
import "./visual-preview.css";

const finalLine = 38.48;
const zoomDuration = 1.85;
const runningTime = 41.1;

const cues = [
  [0, 0, "Ruby was six when she first climbed into my ferry."],
  [4.27, 0, "I taught her to read the river."],
  [6.88, 1, "When the flood came, the lord barred his bridge."],
  [11.26, 2, "Her brother drowned on the far bank."],
  [14.60, 3, "Ever since, her spies go in before her army."],
  [18.50, 4, "She hears her enemies make their plans."],
  [21.37, 4, "Her spies hear your orders."],
  [24.53, 5, "Ruby knows your next move before you make it."],
  [27.61, 6, "Now she marches on your kingdom."],
  [30.38, 7, "Those blue banners are yours."],
  [32.99, throneShot, "This could be her finest battle…"],
  [35.55, throneShot, "Or her worst."],
  [finalLine, throneShot, "That is for you to decide."],
] as const;

export function RubyOpening({ art, started, onContinue }: {
  art: OpeningArt;
  started: boolean;
  onContinue: () => void;
}) {
  const [cue, setCue] = useState(0);
  const [ended, setEnded] = useState(false);
  const [playReady, setPlayReady] = useState(false);
  const [musicCued, setMusicCued] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const silentSince = useRef<number | null>(null);

  const play = useCallback(() => {
    const voice = audio.current;
    if (!voice) return;
    voice.muted = false;
    if (silentSince.current !== null) {
      voice.currentTime = Math.min(runningTime, (performance.now() - silentSince.current) / 1000);
    }
    void voice.play().then(() => {
      if (audio.current !== voice) return;
      silentSince.current = null;
    }).catch((error: DOMException) => {
      if (audio.current !== voice || error.name === "AbortError") return;
      silentSince.current ??= performance.now() - voice.currentTime * 1000;
    });
  }, []);

  const complete = useCallback(() => {
    setCue(cues.length - 1);
    if (art.eye && frame.current) paintFinale(frame.current, 1, true);
    setEnded(true);
  }, [art.eye]);

  useEffect(() => {
    if (started) play();
  }, [started, play]);

  useEffect(() => {
    if (musicCued) return primeMusic();
  }, [musicCued]);

  useEffect(() => {
    if (!ended || playReady) return;
    const fallback = window.setTimeout(() => setPlayReady(true), 1600);
    return () => window.clearTimeout(fallback);
  }, [ended, playReady]);

  useEffect(() => {
    if (!started || ended) return;
    const voice = audio.current;
    const surface = frame.current;
    if (!voice || !surface) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let animation = 0;
    let shown = -1;
    let paintedZoom = false;
    const tick = (now: number) => {
      const silent = silentSince.current;
      const time = silent === null ? voice.currentTime : Math.max(0, (now - silent) / 1000);
      if (silent !== null && time >= runningTime) {
        complete();
        return;
      }
      const next = cues.findLastIndex(([start]) => start <= time);
      if (next !== shown) {
        shown = next;
        setCue(next);
      }

      const zooming = Boolean(art.eye) && time >= finalLine;
      if (zooming || paintedZoom) {
        const progress = zooming ? Math.min(1, (time - finalLine) / zoomDuration) : 0;
        paintFinale(surface, progress, reducedMotion.matches);
        paintedZoom = zooming;
      }
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, [art.eye, complete, ended, started]);

  const enterGame = () => {
    audio.current?.pause();
    onContinue();
  };

  return (
    <main className="ruby-opening" aria-label="Ruby’s origin story" data-finale={ended || undefined} inert={!started}
      onClick={event => {
        if (ended || silentSince.current === null || audio.current?.error || (event.target as Element).closest("button")) return;
        play();
      }}>
      <OpeningScene shot={cues[cue][1]} art={art} frame={frame} />
      {ended ? (
        <>
          <h1 className="ruby-opening-brand" onAnimationEnd={() => setPlayReady(true)}>Skirmish</h1>
          {playReady && (
            <button className="ruby-opening-enter" type="button" onClick={enterGame}
              onAnimationStart={() => setMusicCued(true)} autoFocus>Let's Go</button>
          )}
        </>
      ) : (
        <>
          {started && <p className="ruby-opening-transcript" aria-label="Narration transcript">{cues[cue][2]}</p>}
          <button className="ruby-opening-skip" type="button" aria-label="Skip opening" onClick={enterGame}>Skip</button>
        </>
      )}
      <audio ref={audio} src={narration} preload="auto" onEnded={complete} onError={() => {
        if (started) silentSince.current ??= performance.now() - (audio.current?.currentTime ?? 0) * 1000;
      }} />
    </main>
  );
}
