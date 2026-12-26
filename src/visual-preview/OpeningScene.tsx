import { useEffect, type RefObject } from "react";
import keyArt from "../assets/battle-loading.webp";
import river from "../assets/ruby-opening/ruby-ford.webp";
import crossings from "../assets/ruby-opening/ruby-crossings.webp";
import vow from "../assets/ruby-opening/ruby-vow-lighting-review.webp";
import scouts from "../assets/ruby-opening/ruby-spies-scouting.webp";
import dispatch from "../assets/ruby-opening/ruby-dispatch.webp";
import report from "../assets/ruby-opening/ruby-spies-report.webp";
import parley from "../assets/ruby-opening/ruby-parley-lighting-review.webp";
import throne from "../assets/ruby-opening/ruby-throne-finale.webp";
import eye from "../assets/ruby-opening/ruby-throne-eye-reflection.webp";

const shots = [river, crossings, vow, scouts, dispatch, report, parley, keyArt, throne];
export const throneShot = shots.length - 1;

export type OpeningArt = { shots: string[]; eye?: string };

export async function prepareOpeningArt(): Promise<OpeningArt> {
  // Only the river is visible during the first 6.88 seconds of narration.
  const first = new Image();
  first.fetchPriority = "high";
  first.src = river;
  try {
    await first.decode();
  } catch {
    return { shots: [keyArt, ...shots.slice(1)], eye };
  }
  return { shots, eye };
}

export function paintFinale(frame: HTMLDivElement, progress: number, reducedMotion: boolean) {
  const motion = progress > 0 && !reducedMotion;
  const maxZoom = 2048 / 76;
  const easing = progress * progress * (3 - 2 * progress);
  const zoom = maxZoom ** easing;
  const detailScale = zoom / maxZoom;
  const opacity = motion ? Math.max(0, Math.min(1, (zoom - 3.5) / 5)) : Number(progress > 0);

  // Register the detail to the iris in the wide frame while the two layers zoom together.
  const offsetX = (48.1 - 54) * (1 - detailScale);
  const offsetY = (20.6 - 49) * (1 - detailScale);
  const feather = 70 + 30 * Math.min(1, detailScale / 0.70)
    + 85 * Math.max(0, (detailScale - 0.70) / 0.30);
  const edgeFeather = Math.min(22, 65 * (1 - detailScale));

  frame.style.setProperty("--opening-zoom", motion ? String(zoom) : "1");
  frame.style.setProperty("--reflection-opacity", String(opacity));
  frame.style.setProperty("--reflection-transform", motion
    ? `translate(${offsetX}%, ${offsetY}%) scale(${detailScale})`
    : "none");
  frame.style.setProperty("--reflection-mask", motion && detailScale < 1
    ? [
      `radial-gradient(ellipse closest-side at 54% 49%, #000 ${feather - 26}%, transparent ${feather}%)`,
      `linear-gradient(to right, transparent, #000 ${edgeFeather}%, #000 ${100 - edgeFeather}%, transparent)`,
      `linear-gradient(to bottom, transparent, #000 ${edgeFeather}%, #000 ${100 - edgeFeather}%, transparent)`,
    ].join(", ")
    : "none");
}

export function OpeningScene({ shot, art, frame }: {
  shot: number;
  art: OpeningArt;
  frame: RefObject<HTMLDivElement | null>;
}) {
  useEffect(() => {
    const next = art.shots[shot + 1];
    if (!next) return;
    const image = new Image();
    image.fetchPriority = "low";
    image.src = next;
    void image.decode().catch(() => {});
  }, [art, shot]);
  return (
    <div className="ruby-opening-scene" aria-hidden="true">
      <div className="ruby-opening-frame" ref={frame} data-shot={shot}>
        <img className="ruby-opening-picture" src={art.shots[shot]} alt="" onError={event => {
          if (event.currentTarget.getAttribute("src") !== keyArt) event.currentTarget.src = keyArt;
        }} />
        {art.eye && shot >= throneShot - 1 && <img className="ruby-opening-reflection" src={art.eye} alt=""
          onError={event => { event.currentTarget.hidden = true; }} />}
      </div>
    </div>
  );
}
