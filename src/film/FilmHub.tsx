import { useEffect, useState } from "react";
import {
  FILM_HUB_HASH,
  FILM_SHOTS,
  filmShotUrl,
  readFilmHash,
  readFilmShot,
  type FilmShot,
} from "./shots";
import "./film-hub.css";

const go = (hash: string) => {
  window.location.hash = hash;
};

export const FilmStrip = ({
  shot,
  collapsed,
  onToggle,
}: {
  shot: FilmShot;
  collapsed: boolean;
  onToggle: () => void;
}) => {
  const index = FILM_SHOTS.findIndex((entry) => entry.id === shot.id);
  const prev = index > 0 ? FILM_SHOTS[index - 1] : undefined;
  const next =
    index >= 0 && index < FILM_SHOTS.length - 1
      ? FILM_SHOTS[index + 1]
      : undefined;

  if (collapsed) {
    return (
      <div className="film-strip collapsed" aria-label="Film strip">
        <button
          type="button"
          className="film-strip-dot"
          onClick={onToggle}
          aria-label="Show film strip"
          title="Show film strip"
        />
      </div>
    );
  }

  return (
    <aside className="film-strip" aria-label="Film strip">
      <header>
        <b>{shot.title}</b>
        <button type="button" className="quiet" onClick={onToggle} title="Hide for the take">
          HIDE
        </button>
      </header>
      <p>{shot.doThis}</p>
      {shot.pasteLine && (
        <div className="film-strip-paste">
          <code>{shot.pasteLine}</code>
          <button
            type="button"
            onClick={() => void navigator.clipboard?.writeText(shot.pasteLine!)}
          >
            COPY
          </button>
        </div>
      )}
      {shot.issues.length > 0 && (
        <ul>
          {shot.issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      <nav>
        <button type="button" disabled={!prev} onClick={() => prev && go(prev.hash)}>
          ← PREV
        </button>
        <button type="button" className="hub" onClick={() => go(FILM_HUB_HASH)}>
          HUB
        </button>
        <button
          type="button"
          className="primary"
          disabled={!next}
          onClick={() => next && go(next.hash)}
        >
          NEXT →
        </button>
      </nav>
    </aside>
  );
};

export const FilmHub = () => {
  const [origin] = useState(
    () => window.location.origin + window.location.pathname,
  );

  return (
    <section className="film-hub" aria-label="Skirmish film shots">
      <header>
        <span>SKIRMISH · DEMO VIDEO</span>
        <h1>Film shots</h1>
        <p>
          One link per beat. Real game modes only — nothing faked. Hide the strip
          before each take. Prefer bare site (no <code>?t=</code>) so live matches
          do not burn a tester slot.
        </p>
      </header>
      <ol>
        {FILM_SHOTS.map((shot) => (
          <li key={shot.id}>
            <button type="button" onClick={() => go(shot.hash)}>
              <strong>{shot.title}</strong>
              <span>{shot.doThis}</span>
              {shot.pasteLine && <em>Has copy-paste chat line on the strip</em>}
              {shot.issues.length > 0 && (
                <em>
                  {shot.issues.length} caveat
                  {shot.issues.length === 1 ? "" : "s"} — shown on the strip
                </em>
              )}
            </button>
            <a
              className="film-hub-copy"
              href={filmShotUrl(shot.hash, origin)}
              onClick={(event) => {
                event.preventDefault();
                void navigator.clipboard?.writeText(filmShotUrl(shot.hash, origin));
              }}
            >
              copy link
            </a>
          </li>
        ))}
      </ol>
      <footer>
        <code>#{FILM_HUB_HASH}</code> · jump with hash ·{" "}
        <button type="button" className="quiet" onClick={() => go("")}>
          leave film mode
        </button>
      </footer>
    </section>
  );
};

/** Slim controller for any #film/* page. */
export const FilmControls = () => {
  const [hash, setHash] = useState(() => readFilmHash());
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const onHash = () => {
      setHash(readFilmHash());
      setCollapsed(false);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const shot = readFilmShot(hash);
  if (!shot || shot.boot.kind === "hub") return null;

  return (
    <FilmStrip
      shot={shot}
      collapsed={collapsed}
      onToggle={() => setCollapsed((value) => !value)}
    />
  );
};
