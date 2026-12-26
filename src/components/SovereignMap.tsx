import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import emberforgePortrait from "../assets/emberforge-clean.png";
import frostpinePortrait from "../assets/frostpine-clean.png";
import rubyPortrait from "../assets/ruby-clean.png";
import sunstonePortrait from "../assets/sunstone-clean.png";
import {
  hallEntryLabel,
  isSovereignUnlocked,
  loadCampaignProgress,
  readDoctrineDrift,
  readStanding,
  seasonLabel,
  seasonStarsGlyph,
  standingTone,
  standingToneLabel,
  standingDescription,
  unlockHint,
  type CampaignProgress,
  type StandingTone,
} from "../campaignProgress";
import { resolveCourtChatter } from "../courtChatter";
import { loadStoredRivalry } from "../rivalryStorage";
import { playLobbySfx } from "../sfx";
import {
  opponentProfile,
  type OpponentId,
} from "../../server/rival-profiles";
import { rivalryStance } from "../../server/ruby-rivalry";
import "../sovereign-map.css";

type RealmSpot = {
  id: OpponentId;
  x: number;
  y: number;
  portrait: string;
  biome: string;
  threat: string;
  /** Short place-name painted on the land. */
  place: string;
};

/** Bigger than the viewport so drag actually reveals new ground. */
const WORLD_W = 2600;
const WORLD_H = 2000;
const HEARTH = { x: 1300, y: 1000 };
const DRAG_CLICK_PX = 8;

const REALMS: RealmSpot[] = [
  {
    id: "Empress Ruby",
    x: 620,
    y: 520,
    portrait: rubyPortrait,
    biome: "crimson",
    threat: "Lv 23",
    place: "Crimson Court",
  },
  {
    id: "Queen Marigold",
    x: 1980,
    y: 480,
    portrait: sunstonePortrait,
    biome: "sunstone",
    threat: "Lv 17",
    place: "Sunstone",
  },
  {
    id: "Duke Bramble",
    x: 520,
    y: 1480,
    portrait: frostpinePortrait,
    biome: "frostpine",
    threat: "Lv 19",
    place: "Frostpine",
  },
  {
    id: "Lord Cinder",
    x: 2040,
    y: 1520,
    portrait: emberforgePortrait,
    biome: "emberforge",
    threat: "Lv 21",
    place: "Emberforge",
  },
];

const CONTINENT =
  "M380 280 C620 140, 980 120, 1300 180 C1680 120, 2100 160, 2320 320 C2480 520, 2460 820, 2380 1100 C2480 1380, 2420 1680, 2180 1820 C1860 1960, 1480 1920, 1300 1860 C1080 1940, 720 1920, 460 1760 C220 1580, 180 1220, 220 900 C160 620, 220 400, 380 280 Z";

const stanceChip = (opponent: OpponentId): string | undefined => {
  const stance = rivalryStance(
    loadStoredRivalry(opponent),
    opponentProfile(opponent).pronouns.subject === "she" ? "She" : "He",
  );
  if (stance.kind === "fresh") return undefined;
  if (stance.kind === "betrayed") return "FEUD";
  if (stance.kind === "honored") return "HONORED";
  return "KNOWN";
};

/** Flat campaign atlas — readable land, no portrait collage. */
const MapWorld = () => (
  <svg
    className="sovereign-map-art"
    viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
    width={WORLD_W}
    height={WORLD_H}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="sm-sea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2a6f8e" />
        <stop offset="100%" stopColor="#1a4a66" />
      </linearGradient>
      <pattern id="sm-wave" width="48" height="24" patternUnits="userSpaceOnUse">
        <path
          d="M0 14 Q12 8 24 14 T48 14"
          fill="none"
          stroke="#ffffff10"
          strokeWidth="2"
        />
      </pattern>
      <pattern id="sm-grass" width="32" height="32" patternUnits="userSpaceOnUse">
        <circle cx="6" cy="10" r="1.2" fill="#2a5a2e22" />
        <circle cx="22" cy="20" r="1" fill="#2a5a2e18" />
        <circle cx="14" cy="26" r="0.9" fill="#2a5a2e14" />
      </pattern>
      <filter id="sm-coast" x="-5%" y="-5%" width="110%" height="110%">
        <feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0a2030" floodOpacity="0.45" />
      </filter>
      <clipPath id="sm-land-clip">
        <path d={CONTINENT} />
      </clipPath>
    </defs>

    <rect width={WORLD_W} height={WORLD_H} fill="url(#sm-sea)" />
    <rect width={WORLD_W} height={WORLD_H} fill="url(#sm-wave)" />

    {/* Soft shallows before the coast */}
    <path
      d={CONTINENT}
      fill="none"
      stroke="#5eb8c8"
      strokeWidth="36"
      opacity="0.22"
      transform="translate(0 6)"
    />

    <path filter="url(#sm-coast)" fill="#5a9a48" d={CONTINENT} />
    <g clipPath="url(#sm-land-clip)">
      <rect width={WORLD_W} height={WORLD_H} fill="url(#sm-grass)" />
      {/* Biome territories — flat poster fills, hard edges */}
      <path
        fill="#b84456"
        d="M420 300 C620 220, 860 260, 980 420 C1040 560, 920 720, 760 780 C560 840, 380 700, 360 520 C340 380, 360 320, 420 300 Z"
      />
      <path
        fill="#d4a034"
        d="M1680 280 C1920 200, 2200 240, 2300 420 C2380 600, 2280 780, 2080 820 C1860 860, 1680 720, 1640 540 C1610 400, 1640 300, 1680 280 Z"
      />
      <path
        fill="#3a8a7a"
        d="M320 1180 C520 1080, 780 1120, 900 1280 C960 1420, 860 1600, 680 1680 C480 1760, 300 1620, 260 1420 C230 1280, 260 1200, 320 1180 Z"
      />
      <path
        fill="#c05628"
        d="M1720 1180 C1960 1080, 2240 1140, 2340 1320 C2420 1500, 2300 1700, 2080 1760 C1860 1820, 1680 1680, 1640 1480 C1610 1320, 1660 1200, 1720 1180 Z"
      />
      <ellipse cx={HEARTH.x} cy={HEARTH.y} rx="200" ry="160" fill="#6eb84e" />
      {/* Contour lines */}
      <g className="sm-contours" fill="none">
        <ellipse cx={HEARTH.x} cy={HEARTH.y} rx="280" ry="220" />
        <ellipse cx={HEARTH.x} cy={HEARTH.y} rx="420" ry="320" />
        <ellipse cx="700" cy="560" rx="200" ry="150" />
        <ellipse cx="1900" cy="560" rx="190" ry="140" />
        <ellipse cx="620" cy="1420" rx="180" ry="140" />
        <ellipse cx="1900" cy="1420" rx="190" ry="150" />
      </g>
    </g>

    <path
      d={CONTINENT}
      fill="none"
      stroke="#2e5a28"
      strokeWidth="5"
      strokeLinejoin="round"
    />

    <path
      className="sm-river"
      d="M1180 360 C1220 520, 1260 700, 1300 900 C1320 1040, 1280 1200, 1220 1380"
    />
    <path
      className="sm-river"
      d="M900 700 C1040 760, 1180 820, 1300 900 C1460 980, 1640 1040, 1820 1100"
    />

    {/* Sparse tree marks — small triangles, not bubble clumps */}
    {[
      [700, 640],
      [760, 690],
      [540, 1360],
      [600, 1410],
      [1900, 600],
      [1960, 650],
      [1880, 1400],
      [1940, 1450],
    ].map(([cx, cy], i) => (
      <polygon
        key={i}
        points={`${cx},${cy - 16} ${cx + 12},${cy + 10} ${cx - 12},${cy + 10}`}
        fill="#1e4a28"
        opacity="0.7"
      />
    ))}

    <g className="sm-roads">
      <path d={`M${HEARTH.x} ${HEARTH.y} C1100 820, 860 680, 620 520`} />
      <path d={`M${HEARTH.x} ${HEARTH.y} C1500 780, 1760 600, 1980 480`} />
      <path d={`M${HEARTH.x} ${HEARTH.y} C1080 1180, 780 1360, 520 1480`} />
      <path d={`M${HEARTH.x} ${HEARTH.y} C1560 1200, 1820 1380, 2040 1520`} />
    </g>

    <g className="sm-region-labels">
      <text x="620" y="400">CRIMSON</text>
      <text x="1980" y="360">SUNSTONE</text>
      <text x="520" y="1360">FROSTPINE</text>
      <text x="2040" y="1400">EMBERFORGE</text>
      <text x={HEARTH.x} y={HEARTH.y - 28}>
        CROWNVALE
      </text>
    </g>
  </svg>
);

export const SovereignMap = ({
  onClose,
  onChoose,
}: {
  onClose: () => void;
  onChoose: (name: OpponentId) => void;
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState<CampaignProgress>(() =>
    loadCampaignProgress(),
  );
  const [hallOpen, setHallOpen] = useState(false);
  const [selected, setSelected] = useState<OpponentId | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  const clampOffset = (x: number, y: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return { x, y };
    const minX = Math.min(0, viewport.clientWidth - WORLD_W);
    const minY = Math.min(0, viewport.clientHeight - WORLD_H);
    const maxX = Math.max(0, viewport.clientWidth - WORLD_W);
    const maxY = Math.max(0, viewport.clientHeight - WORLD_H);
    return {
      x: Math.max(minX, Math.min(maxX, x)),
      y: Math.max(minY, Math.min(maxY, y)),
    };
  };

  useEffect(() => {
    setProgress(loadCampaignProgress());
    const viewport = viewportRef.current;
    if (!viewport) return;
    setOffset(
      clampOffset(
        viewport.clientWidth / 2 - HEARTH.x,
        viewport.clientHeight / 2 - HEARTH.y + 20,
      ),
    );
  }, []);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    suppressClick.current = false;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (Math.hypot(dx, dy) > DRAG_CLICK_PX) {
      active.moved = true;
      suppressClick.current = true;
    }
    setOffset(clampOffset(active.originX + dx, active.originY + dy));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (!active || active.pointerId !== event.pointerId) return;
    if (active.moved) suppressClick.current = true;
    drag.current = null;
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      // already released
    }
  };

  const pickRealm = (id: OpponentId) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    playLobbySfx("click");
    setSelected(id);
  };

  const selectedRealm = REALMS.find((realm) => realm.id === selected);
  const selectedUnlocked = selected
    ? isSovereignUnlocked(selected, progress)
    : false;
  const selectedProfile = selected ? opponentProfile(selected) : null;
  const selectedTone: StandingTone = selected
    ? progress.faced.includes(selected)
      ? standingTone(readStanding(selected, progress))
      : "unknown"
    : "unknown";
  const realmTone = (id: OpponentId): StandingTone =>
    standingTone(readStanding(id, progress));

  const court = resolveCourtChatter({
    progress,
    focus: selected,
    rivalryFor: loadStoredRivalry,
  });

  return (
    <section className="sovereign-map" aria-label="Campaign map">
      <header className="sovereign-map-chrome">
        <div>
          <p>CAMPAIGN</p>
          <h2>MAP</h2>
          <small className="sovereign-season">{seasonLabel(progress)}</small>
          <div
            className="sovereign-season-track"
            role="img"
            aria-label={`Season ${Math.round(progress.seasonProgress.fraction * 100)} percent elapsed, ${progress.seasonProgress.stars} of 5 stars`}
          >
            <i style={{ width: `${Math.max(4, progress.seasonProgress.fraction * 100)}%` }} />
          </div>
          <em className="sovereign-season-stars" aria-hidden="true">
            {seasonStarsGlyph(progress.seasonProgress.stars)}
          </em>
        </div>
        <div className="sovereign-map-chrome-actions">
          <button
            type="button"
            className={`sovereign-hall-toggle${hallOpen ? " on" : ""}`}
            onClick={() => {
              playLobbySfx("click");
              setHallOpen((open) => !open);
            }}
            aria-pressed={hallOpen}
          >
            HALL{progress.hall.length ? ` · ${progress.hall.length}` : ""}
          </button>
          <button
            type="button"
            className="sovereign-map-close"
            onClick={() => {
              playLobbySfx("cancel");
              onClose();
            }}
            aria-label="Close map"
          >
            ×
          </button>
        </div>
      </header>
      {hallOpen && (
        <aside className="sovereign-hall" aria-label="Hall of seasons">
          <header>
            <p>HALL OF SOVEREIGNS</p>
            <span>Past seasons stay on record</span>
          </header>
          {progress.hall.length === 0 ? (
            <p className="sovereign-hall-empty">
              No closed seasons yet. This track resets when the clock rolls.
            </p>
          ) : (
            <ol>
              {[...progress.hall].reverse().map((entry) => (
                <li key={`${entry.seasonId}-${entry.endedAt}`}>
                  {hallEntryLabel(entry)}
                </li>
              ))}
            </ol>
          )}
        </aside>
      )}

      <aside className="sovereign-court" aria-live="polite" aria-label="Court advisor">
        <header>
          <p>{court.advisor.name.toUpperCase()}</p>
          <span>{court.advisor.title}</span>
        </header>
        <q>{court.line}</q>
      </aside>

      <div
        ref={viewportRef}
        className="sovereign-map-viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className="sovereign-map-world"
          style={{
            width: WORLD_W,
            height: WORLD_H,
            transform: `translate(${offset.x}px, ${offset.y}px)`,
          }}
        >
          <MapWorld />

          <div
            className="sovereign-map-hearth"
            style={{ left: HEARTH.x, top: HEARTH.y }}
          >
            <span>YOUR KINGDOM</span>
            <b>CROWNVALE</b>
          </div>

          {REALMS.map((realm) => {
            const unlocked = isSovereignUnlocked(realm.id, progress);
            const faced = progress.faced.includes(realm.id);
            const chip = unlocked ? stanceChip(realm.id) : undefined;
            const profile = opponentProfile(realm.id);
            const tone = unlocked && faced ? realmTone(realm.id) : "unknown";
            return (
              <button
                key={realm.id}
                type="button"
                className={`sovereign-keep ${realm.biome} standing-${tone}${selected === realm.id ? " selected" : ""}${unlocked ? "" : " locked"}`}
                style={{ left: realm.x, top: realm.y }}
                onClick={() => pickRealm(realm.id)}
                aria-label={`${profile.displayName}, ${profile.realm}, ${standingToneLabel(tone)}${unlocked ? "" : ", locked"}`}
              >
                <i className="sovereign-keep-pin" aria-hidden="true" />
                <b>{realm.place}</b>
                <small>{profile.shortName}</small>
                {!unlocked && <em>LOCKED</em>}
                {unlocked && faced && (
                  <abbr
                    className={`standing-pip tone-${tone}`}
                    title={standingToneLabel(tone)}
                  >
                    {standingToneLabel(tone)}
                  </abbr>
                )}
                {chip && (
                  <strong className={`stance ${chip.toLowerCase()}`}>{chip}</strong>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {selectedRealm && selectedProfile && (
        <aside
          className={`sovereign-map-sheet standing-${selectedTone}`}
          aria-live="polite"
        >
          <figure className={selectedRealm.biome}>
            <img src={selectedRealm.portrait} alt="" />
          </figure>
          <div>
            <p>{selectedProfile.realm}</p>
            <h3>{selectedProfile.displayName}</h3>
            {selectedUnlocked ? (
              <>
                <em className={`standing-read tone-${selectedTone}`}>
                  {standingToneLabel(selectedTone)}
                </em>
                <p className="sovereign-doctrine">
                  {readDoctrineDrift(selectedRealm.id, progress)}
                </p>
                <span>
                  {stanceChip(selectedRealm.id)
                    ? rivalryStance(
                        loadStoredRivalry(selectedRealm.id),
                        selectedProfile.pronouns.subject === "she"
                          ? "She"
                          : "He",
                      ).banner ?? "Ready to march."
                    : standingDescription(selectedTone)}
                </span>
              </>
            ) : (
              <span>{unlockHint(selectedRealm.id)}</span>
            )}
            <div className="sovereign-map-actions">
              <button
                type="button"
                onClick={() => {
                  playLobbySfx("click");
                  setSelected(null);
                }}
              >
                BACK
              </button>
              <button
                type="button"
                className="primary"
                disabled={!selectedUnlocked}
                onClick={() => {
                  if (!selectedUnlocked) return;
                  playLobbySfx("save-confirm");
                  onChoose(selectedRealm.id);
                }}
              >
                {selectedUnlocked ? "CHALLENGE" : "LOCKED"}
              </button>
            </div>
          </div>
        </aside>
      )}
    </section>
  );
};
