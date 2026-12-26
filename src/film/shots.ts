/**
 * One-click filming presets for the Skirmish half of the demo video.
 * Real game modes only — no staged diplomacy outcomes or fake wins.
 */

export type FilmShotId =
  | "hub"
  | "kingdom"
  | "lesson"
  | "chat"
  | "proxy"
  | "dragon"
  | "montage";

export type FilmShot = {
  id: FilmShotId;
  /** Hash without leading # */
  hash: string;
  /** Order on the hub card */
  order: number;
  title: string;
  /** What you do once it opens */
  doThis: string;
  /** Honest caveats — empty if clean */
  issues: string[];
  /** Exact Field Chat line to paste (real diplomacy — not scripted). */
  pasteLine?: string;
  /** How the kingdom boots this shot */
  boot:
    | { kind: "hub" }
    | { kind: "kingdom" }
    | { kind: "guided"; guideStart?: number }
    | {
        kind: "live";
        sidePanel?: "record";
        sidePanelOpen?: boolean;
        chatOpen?: boolean;
        seedChat?: boolean;
        /** Lower the turn counter so the board reads mid-match. */
        turnsLeft?: number;
        /** Her first turn is a Dragon strike on Your Castle (real conjure path). */
        rubyDragon?: boolean;
        /**
         * Speed montage: board/chat continue from the post-dragon beat and the
         * remaining turns autoplay fast (no queen API).
         */
        montage?: boolean;
      }
    | { kind: "dragon" };
};

/** Proven tribute phrasing the diplomacy engine accepts. */
export const FILM_TRIBUTE_LINE =
  "I offer 4 troops from my castle if you spare A for 2 turns.";

export const FILM_SHOTS: FilmShot[] = [
  {
    id: "kingdom",
    hash: "film/kingdom",
    order: 1,
    title: "1 · Kingdom",
    doThis: "Pan the pretty board. No tour card. Hit NEXT when the VO is done.",
    issues: [],
    boot: { kind: "kingdom" },
  },
  {
    id: "lesson",
    hash: "film/lesson",
    order: 2,
    title: "2 · Battle lesson",
    doThis:
      "Guided lesson with Field Chat open. Mash NEXT through castles → grounds, then type the hinted claim marches in chat. Stay on camera; don’t linger on the dim card.",
    issues: [
      "Practice lesson — no queen API, no quota burn. Marches are typed in Field Chat.",
    ],
    boot: { kind: "guided" },
  },
  {
    id: "chat",
    hash: "film/chat",
    order: 3,
    title: "3 · Field chat",
    doThis:
      "Real match, Field Chat open, mid-match turn count. Make one quick Castle→ground claim so the board looks live, then paste the tribute line below into chat and send. Wait for her real reply (2–8s). Frame chat + her answer.",
    pasteLine: FILM_TRIBUTE_LINE,
    issues: [
      "Real API — she may accept, counter, or refuse. That is the take; do not re-roll for a prettier line unless you want a second take.",
      "Bare site only (no ?t=). Castle needs at least 4 troops — default match does.",
      "If she asks to clarify, answer once more or cut on the first real diplomatic exchange.",
    ],
    boot: {
      kind: "live",
      sidePanel: "record",
      sidePanelOpen: false,
      chatOpen: true,
      turnsLeft: 18,
    },
  },
  {
    id: "proxy",
    hash: "film/proxy",
    order: 4,
    title: "4 · Proxy on the field",
    doThis:
      "Real Ruby match with RECORD and Field Chat open. Shows real in-game history, past deals, and Her Mind observations.",
    issues: [
      "Real API — her turns cost tokens and take time. Don’t expect instant replies.",
      "Named ?t= playtest links still have the one-match quota. Film on the bare site (no ?t=).",
      "You may need one player move first so she gets a turn to think on camera.",
    ],
    boot: {
      kind: "live",
      sidePanel: "record",
      sidePanelOpen: true,
      chatOpen: true,
      seedChat: true,
      turnsLeft: 14,
    },
  },
  {
    id: "dragon",
    hash: "film/dragon",
    order: 5,
    title: "5 · Dragon",
    doThis:
      "Contested mid-match on open (captures already swapped, Field Chat already full). Wait ~2s — she raises a Dragon from her palace onto Your Castle, then it climbs out. Frame chat, then the dive.",
    issues: [
      "Board + chat are seeded mid-fight at load; Dragon spend/damage/VFX are the live conjure path.",
      "Bare site only (no ?t=).",
    ],
    boot: {
      kind: "live",
      sidePanel: "record",
      sidePanelOpen: false,
      chatOpen: true,
      turnsLeft: 4,
      rubyDragon: true,
    },
  },
  {
    id: "montage",
    hash: "film/montage",
    order: 6,
    title: "6 · Match montage",
    doThis:
      "Picks up right after the dragon take — her banner on Your Castle, Field Chat open, 4 turns left. Do nothing: you type/send in chat, she answers, marches fire at speed. Frame chat + board. Cut on the end frame for the memory VO.",
    issues: [
      "Scripted speed continuation of the post-dragon board (typed chat + marches; not live queen API). Outcome is the staged mop-up for the cut.",
      "Bare site only (no ?t=).",
    ],
    boot: {
      kind: "live",
      sidePanel: "record",
      sidePanelOpen: false,
      chatOpen: true,
      turnsLeft: 4,
      montage: true,
    },
  },
];

export const FILM_HUB_HASH = "film";

export const readFilmHash = (hash?: string) =>
  (hash ?? (typeof window === "undefined" ? "" : window.location.hash))
    .replace(/^#/, "")
    .trim();

export const isFilmHash = (hash?: string) => {
  const value = readFilmHash(hash);
  return value === FILM_HUB_HASH || value.startsWith("film/");
};

export const readFilmShot = (hash?: string): FilmShot | undefined => {
  const value = readFilmHash(hash);
  if (!value || value === FILM_HUB_HASH) {
    if (value === FILM_HUB_HASH) {
      return {
        id: "hub",
        hash: FILM_HUB_HASH,
        order: 0,
        title: "Film hub",
        doThis: "Pick a shot.",
        issues: [],
        boot: { kind: "hub" },
      };
    }
    return undefined;
  }
  return FILM_SHOTS.find((shot) => shot.hash === value);
};

export const filmShotUrl = (shotHash: string, origin?: string) => {
  const base =
    origin ??
    (typeof window === "undefined"
      ? ""
      : window.location.origin + window.location.pathname);
  const search = typeof window === "undefined" ? "" : window.location.search;
  // Strip tester query so filming doesn’t sit on a one-match quota link by accident.
  const params = new URLSearchParams(search);
  params.delete("t");
  const q = params.toString();
  return `${base}${q ? `?${q}` : ""}#${shotHash}`;
};
