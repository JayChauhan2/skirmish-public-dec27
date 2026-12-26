import {
  hexDistance,
  marchRoute,
  pointHex,
  riverCenterX,
  type MapPoint,
} from "./hex-board.js";
import { PLAYER_TURNS } from "./battle-clock.js";
import { rulers, worldRealms } from "./realm-atlas.js";
import type { OpponentId } from "./rival-profiles.js";
import { HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from "./battle-production.js";

export type Side = "player" | "ruby";
const enemy = (s: Side): Side => (s === "player" ? "ruby" : "player");
export type Post = {
  id: string;
  name: string;
  owner: Side;
  origin: Side;
  kind: "home" | "castle" | "outpost";
  position: MapPoint;
  troops: number;
  archer: boolean;
  role?: string;
  frozen?: boolean;
  ward?: boolean;
};
export type Field = {
  posts: Post[];
  blocked: ReadonlySet<string>;
  playerBlocked?: ReadonlySet<string>;
  truce: boolean;
  protected: Record<Side, string[]>;
  hazard?: string;
  lastRound: boolean;
  pressure: number;
  risk: number;
  trust: number;
};
export const corps = {
  guard: "Household guard",
  scouts: "Scouts",
  spies: "Infiltrators",
  cavalry: "Light cavalry",
  engines: "Siege engineers",
  mercs: "Mercenaries",
  fleet: "River fleet",
  rangers: "Rangers",
  quartermaster: "Quartermaster",
  captain: "Field captain",
};
type Corps = keyof typeof corps;
type Doctrine = {
  name: string;
  strength: Corps;
  second: Corps;
  line: string;
  reserve: number;
};
function doctrine(
  name: string,
  strength: Corps,
  second: Corps,
  reserve: number,
  line: string,
): Doctrine {
  return { name, strength, second, reserve, line };
}
export const doctrines: Record<OpponentId, Doctrine> = {
  "Empress Ruby": doctrine(
    "Imperial guard",
    "guard",
    "cavalry",
    2,
    "Ruby masses guards at the crossings. Cut her supplies or slip agents past them.",
  ),
  "Duke Bramble": doctrine(
    "Forest patrols",
    "rangers",
    "scouts",
    1,
    "Bramble hunts exposed patrols. Guard the crossing before sending scouts.",
  ),
  "Queen Marigold": doctrine(
    "Paid allegiance",
    "mercs",
    "spies",
    1,
    "Marigold hires soldiers and buys defections. Post guards where she can do the most harm.",
  ),
  "Lord Cinder": doctrine(
    "Foundry train",
    "engines",
    "guard",
    4,
    "Cinder brings siege crews. Seize their staging post or send guards to lift the siege.",
  ),
  "Queen Astrid": doctrine(
    "Pass wardens",
    "guard",
    "quartermaster",
    3,
    "Astrid fortifies the pass. Draw her reserves to one bridge and cross the other.",
  ),
  "Sultan Azran": doctrine(
    "Caravan riders",
    "cavalry",
    "mercs",
    2,
    "Azran sends riders after your supplies. Keep a guard on the river road.",
  ),
  "Lady Elowen": doctrine(
    "Mist patrols",
    "scouts",
    "rangers",
    1,
    "Elowen scouts your lines for ambushes. Patrol exposed outposts.",
  ),
  "King Rorik": doctrine(
    "Mountain raiders",
    "cavalry",
    "rangers",
    3,
    "Rorik raids from forward camps. Take those camps before his riders strike.",
  ),
  "Empress Ren": doctrine(
    "Strait watch",
    "guard",
    "fleet",
    3,
    "Ren protects the landing. Break her river patrols before committing siege crews.",
  ),
  "Lord Vesper": doctrine(
    "Blackwater agents",
    "spies",
    "scouts",
    1,
    "Vesper plants agents behind your lines. A guard sweep can catch them.",
  ),
  "Duchess Aurelia": doctrine(
    "Harvest levy",
    "quartermaster",
    "mercs",
    2,
    "Aurelia feeds a growing levy. Block her roads before she can hire more hands.",
  ),
  "King Magnus": doctrine(
    "Iron vanguard",
    "engines",
    "captain",
    5,
    "Magnus has the larger siege train. Attack his forward camps and avoid massing at one gate.",
  ),
  "Queen Nalia": doctrine(
    "Lagoon traders",
    "fleet",
    "mercs",
    2,
    "Nalia can close the river and hire fresh crews. Hold the bridgeheads.",
  ),
  "Admiral Drake": doctrine(
    "Corsair flotilla",
    "fleet",
    "cavalry",
    4,
    "Drake raids both banks. Move inland or guard the river crossings.",
  ),
};
const bound = (v: number, max = 9) => Math.max(0, Math.min(max, v));
function roll(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++)
    h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function region(id: OpponentId) {
  const seat = worldRealms[rulers.indexOf(id) + 1]!;
  const near = rulers
    .filter((r) => r !== id)
    .map((r) => {
      const p = worldRealms[rulers.indexOf(r) + 1]!;
      return { r, dist: Math.hypot(p.x - seat.x, p.z - seat.z) };
    })
    .sort((a, b) => a.dist - b.dist)[0]!;
  const island = seat.x > 250;
  return {
    biome: seat.biome,
    island,
    neighbor: near.r,
    sea: island || seat.x > 165,
    terrain: island
      ? "Island strait"
      : {
          alpine: "High passes",
          orchard: "Orchard roads",
          volcanic: "Volcanic ridges",
          desert: "Desert roads",
          meadow: "Open valley",
        }[seat.biome],
  };
}
export const battalions = {
  cavalry: { name: "Cavalry", strike: "Charge", range: 8, hit: 2 },
  engines: { name: "Engineers", strike: "Breach", range: 6, hit: 2 },
  rangers: { name: "Rangers", strike: "Skirmish", range: 7, hit: 1 },
} as const;
export type Battalion = keyof typeof battalions;
export const units = Object.keys(battalions) as Battalion[];
const vanguards: Record<OpponentId, Battalion> = {
  "Empress Ruby": "cavalry",
  "Duke Bramble": "rangers",
  "Queen Marigold": "cavalry",
  "Lord Cinder": "engines",
  "Queen Astrid": "rangers",
  "Sultan Azran": "cavalry",
  "Lady Elowen": "rangers",
  "King Rorik": "cavalry",
  "Empress Ren": "engines",
  "Lord Vesper": "rangers",
  "Duchess Aurelia": "engines",
  "King Magnus": "engines",
  "Queen Nalia": "rangers",
  "Admiral Drake": "cavalry",
};
export const counters: Record<Battalion, Battalion> = {
  cavalry: "rangers",
  engines: "cavalry",
  rangers: "engines",
};
type Action =
  | "march"
  | "strike"
  | "watch"
  | "raid"
  | "siege"
  | "plant"
  | "defect"
  | "wreck"
  | "guard"
  | "levy"
  | "ambush"
  | "blockade"
  | "rally"
  | "resupply";
// Rounds skipped after spending this turn. Shared by orders using the same corps.
export function restRounds(action: Action) {
  if (action === "march" || action === "plant") return 0;
  return ["levy", "siege", "blockade"].includes(action) ? 2 : 1;
}
export type Order = {
  unit?: Battalion;
  key: string;
  action: Action;
  corps: Corps;
  title: string;
  detail: string;
  target: string;
  site: string;
  cost: number;
  currency: "coin" | "food";
  chance: number;
  power: number;
  from?: string;
  rank: number;
  disabled?: string;
};
type Effect = {
  side: Side;
  target: string;
  kind: "plant" | "watch" | "siege" | "guard" | "blockade" | "wreck";
  until: number;
  from?: string;
  power: number;
};
export type Dispatch = {
  unit?: Battalion;
  from?: string;
  route?: MapPoint[];
  side: Side;
  target: string;
  text: string;
  delta: number;
  secret?: boolean;
  alarm?: boolean;
  action: Action;
};
export type History = {
  wins: OpponentId[];
  defeats: number;
  deceit: boolean;
  kept: boolean;
};
const camp = () => ({
  coin: 5,
  food: 5,
  morale: 3,
  cool: {} as Partial<Record<Corps, number>>,
  last: -5,
});
type Camp = ReturnType<typeof camp>;
const bank = (p: Post) =>
  Math.abs(p.position.x - riverCenterX(p.position.z)) < 15 ||
  p.role === "bridge_head";
const cap = (p: Post) =>
  p.kind === "castle"
    ? 99
    : p.kind === "home"
      ? HOME_TROOP_CAP
      : OUTPOST_TROOP_CAP;
export function recruits(n: number, archer: boolean) {
  return n + (archer ? n === 1 ? " archer" : " archers" : n === 1 ? " pikeman" : " pikemen");
}

export class Expedition {
  readonly land;
  readonly doctrine;
  readonly forces = { player: camp(), ruby: camp() };
  readonly legacy: Corps[];
  round = 1;
  effects: Effect[] = [];
  reports: Dispatch[] = [];
  get vanguard() {
    return vanguards[this.ruler];
  }
  readonly stations: Record<Side, Partial<Record<Battalion, string>>> = {
    player: {},
    ruby: {},
  };
  private feats = new Set<Action>();
  private lastKnown: Action[] = [];
  private roads = new Map<string, number>();
  private roadState = "";
  constructor(
    readonly ruler: OpponentId,
    readonly seed: string,
    readonly history: History,
  ) {
    this.land = region(ruler);
    this.doctrine = doctrines[ruler];
    this.legacy = [...new Set(history.wins.map((w) => doctrines[w].strength))];
    if (history.kept) this.forces.player.morale++;
    if (history.deceit) this.forces.ruby.coin++;
    if (history.wins.includes(this.land.neighbor)) this.forces.player.food += 2;
    if (this.land.island || this.land.biome === "orchard")
      this.forces.ruby.coin += 2;
    if (this.land.biome === "desert") this.forces.ruby.food++;
  }
  // Allocate forward forces by terrain, preserving every earned garrison and home.
  opening(posts: Post[]) {
    const result = new Map<string, number>();
    for (const side of ["player", "ruby"] as const) {
      const line = posts.filter(
        (p) => p.owner === side && p.kind === "outpost",
      );
      const keep = posts.find((p) => p.owner === side && p.kind === "castle");
      if (!line.length || !keep) continue;
      const key = this.seed + side;
      const depth = Math.floor(roll(key) * 3);
      const extra =
        side === "ruby"
          ? this.doctrine.reserve + Math.floor(roll(key + "strength") * 3)
          : Math.min(2, this.history.defeats);
      const axis = roll(key + "bank") > 0.5 ? 1 : -1;
      const value = (p: Post) =>
        roll(key + p.id) +
        Math.sign(p.position.z) * axis * 0.22 +
        (side === "ruby" && bank(p) ? (this.land.sea ? 0.8 : 0.2) : 0);
      line.sort((a, b) => value(b) - value(a));
      const forward = line
        .filter((p) => !p.frozen)
        .sort((a, b) => Number(bank(b)) - Number(bank(a)));
      const preferred =
        side === "ruby"
          ? this.vanguard
          : this.legacy.find((u) => units.includes(u as Battalion));
      const order = [...units].sort(
        (a, b) => Number(b === preferred) - Number(a === preferred),
      );
      for (const [i, unit] of order.entries())
        this.stations[side][unit] = (forward[i] ?? keep).id;
      for (const p of line) result.set(p.id, Math.min(cap(p), p.troops + 1));
      const reserve = Math.min(3, Math.max(0, keep.troops - 5), depth + 1);
      result.set(keep.id, keep.troops - reserve);
      for (let i = 0; i < reserve + extra; i++) {
        const p = line[i % Math.max(1, Math.ceil(line.length * 0.65))]!;
        result.set(p.id, Math.min(cap(p), result.get(p.id)! + 1));
      }
    }
    return result;
  }
  get secured() {
    return this.feats.size >= 2;
  }
  get completed() {
    const names: Partial<Record<Action, string>> = {
      strike: "Battalion strike",
      raid: "Raid",
      wreck: "Sabotage",
      defect: "Defections",
      siege: "Siege",
      ambush: "Ambush",
      blockade: "Blockade",
    };
    return [...this.feats].map((a) => names[a]).join(", ");
  }
  get progress() {
    return Math.min(2, this.feats.size);
  }
  get latest() {
    return this.reports.findLast((r) => !r.secret || r.side === "player");
  }
  get known() {
    return this.reports.findLast((r) => !r.secret);
  }
  get publicExchange() {
    const last = this.known;
    if (!last) return "";
    const other = this.reports.findLast((r) => !r.secret && r.side !== last.side);
    const describe = (r: Dispatch) =>
      (r.side === "ruby" ? "Your last public order: " : "Opponent’s last public order: ") + r.text;
    return (other ? describe(other) + " " : "") + describe(last);
  }
  private active(side: Side, target: string, kind: Effect["kind"]) {
    return this.effects.find(
      (e) =>
        e.side === side &&
        e.target === target &&
        e.kind === kind &&
        e.until >= this.round,
    );
  }
  stalled(owner: Side, id: string) {
    return !!this.active(enemy(owner), id, "wreck");
  }
  private distance(a: Post, b: Post, f: Field) {
    const key = [
      a.id,
      a.position.x,
      a.position.z,
      b.id,
      b.position.x,
      b.position.z,
    ].join("/");
    let d = this.roads.get(key);
    if (d === undefined) {
      d = marchRoute(a.position, b.position, 8, f.blocked)?.steps ?? Infinity;
      this.roads.set(key, d);
    }
    return d;
  }
  private legal(f: Field, side: Side, p: Post) {
    return !f.truce && !f.protected[side].includes(p.id) && !p.ward;
  }
  // A captured post scatters its detachments. Regroup at the keep, never at an enemy site.
  regroup(f: Field) {
    for (const side of ["player", "ruby"] as const) {
      const posts = f.posts.filter((p) => p.owner === side);
      for (const unit of units) {
        const id = this.stations[side][unit];
        if (id && !posts.some((p) => p.id === id)) {
          const keep =
            posts.find((p) => p.kind === "castle") ??
            posts.find((p) => p.kind === "outpost");
          this.stations[side][unit] = keep?.id;
          this.forces[side].cool[unit] = Math.max(
            this.forces[side].cool[unit] ?? 0,
            this.round + 1,
          );
        }
      }
    }
  }
  disposition(f: Field) {
    return (
      "Your specialty is " +
      battalions[this.vanguard].name +
      ". " +
      (["player", "ruby"] as const)
        .map(
          (side) =>
            (side === "ruby" ? "Your" : "Enemy") +
            " units: " +
            units
              .flatMap((u) => {
                const p = f.posts.find(
                  (p) => p.owner === side && p.id === this.stations[side][u],
                );
                return p ? [battalions[u].name + " at " + p.name] : [];
              })
              .join(", "),
        )
        .join(". ")
    );
  }
  orders(f: Field, side: Side) {
    if (side === "player" && f.playerBlocked)
      f = { ...f, blocked: f.playerBlocked };
    const revision = [...f.blocked].sort().join("|");
    if (revision !== this.roadState) {
      this.roads.clear();
      this.roadState = revision;
    }
    const mine = f.posts.filter((p) => p.owner === side),
      other = enemy(side);
    const bases = mine.filter(
      (p) => p.kind !== "home" && !p.frozen && p.troops > 0,
    );
    const c = this.forces[side],
      out: Order[] = [];
    const wild = f.hazard === "Sandstorm" || f.hazard === "Blizzard";
    const flood = f.hazard === "Flash flood";
    const native = (unit: Corps) =>
      side === "ruby"
        ? [this.doctrine.strength, this.doctrine.second].includes(unit)
        : this.legacy.includes(unit);
    const watch = mine.some((p) => p.role === "watchtower" && p.troops);
    const repeat = side === "ruby" ? this.lastKnown.slice(-3) : [];
    const familiar = (a: Action) => repeat.filter((x) => x === a).length;
    const activeGranary = mine.some((p) => p.role === "granary" && p.troops);
    const threat = repeat.some((a) =>
      ["raid", "blockade", "siege"].includes(a),
    );
    const homeSoil = this.land.biome;
    for (const p of f.posts) {
      const home = p.owner === side;
      const guarded = this.active(p.owner, p.id, "guard");
      const danger = this.active(other, p.id, "siege");
      const observed = this.active(side, p.id, "watch");
      const agent = this.active(side, p.id, "plant");
      const value =
        (p.role ? 1 : 0) +
        Math.min(3, p.troops * 0.6) +
        (p.kind === "castle" ? 1 : 0);
      const add = (
        action: Action,
        unit: Corps,
        title: string,
        detail: string,
        price: number,
        power: number,
        rank: number,
        from?: Post,
        chance = 100,
      ) => {
        const currency = [
          "spies",
          "mercs",
          "scouts",
          "captain",
          "quartermaster",
        ].includes(unit)
          ? "coin"
          : "food";
        const relief = side === "player" && action === "guard" && this.active(other, p.id, "blockade");
        const normalCost = Math.max(0, price - (price > 1 && native(unit) ? 1 : 0));
        const cost = relief ? Math.min(c[currency], normalCost) : normalCost;
        const wait = (c.cool[unit] ?? 0) - this.round;
        const disabled =
          wait > 0
            ? "Ready in " + wait + " round" + (wait === 1 ? "" : "s")
            : cost > c[currency]
              ? side === "player" ? currency === "food" && this.effects.some(e => e.kind === "blockade" && e.side !== side)
                ? "Lift the blockade with guards" : "Regrouping"
                : "Preparing"
              : undefined;
        out.push({
          key: action + "-" + p.id,
          action,
          corps: unit,
          title,
          detail,
          target: p.id,
          site: p.name,
          currency,
          cost,
          power,
          chance,
          from: from?.id,
          disabled,
          rank:
            rank +
            (side === "ruby"
              ? this.doctrine.strength === unit
                ? 3
                : this.doctrine.second === unit
                  ? 1.5
                  : 0
              : 0) +
            roll(this.seed + this.round + p.id + action) * 1.6,
        });
      };
      if (home) {
        if (!guarded && !p.frozen) {
          const gain = p.kind !== "home" && p.troops < cap(p) ? 1 : 0;
          add(
            "guard",
            "guard",
            "Post guards",
            (gain ? "Add one defender. " : "") +
              "Drive off spies, sieges and blockades. Protect this site for two rounds.",
            2,
            gain,
            danger
              ? p.kind === "castle" || p.troops >= 4
                ? 20
                : 9
              : this.active(other, p.id, "blockade")
                ? c.food <= 2
                  ? 16
                  : 6
                : value * 0.5 +
                  (p.role ? 1 : 0) +
                  (threat && bank(p) ? 3 : 0) +
                  Math.min(
                    5,
                    3 *
                      (familiar("plant") +
                        familiar("defect") +
                        familiar("wreck")),
                  ) +
                  f.pressure * 2,
          );
        }
        const hire = Math.min(
          cap(p) - p.troops,
          c.morale === 0 ? 1 : activeGranary ? 4 : 3,
        );
        if (hire > 0 && !p.frozen && p.kind !== "home")
          add(
            "levy",
            "mercs",
            "Recruit troops",
            "Recruit " + recruits(hire, p.archer) + " at " + p.name + ".",
            4,
            hire,
            hire + 2 * f.pressure + (p.role ? 1 : 0),
          );
        if (side === "ruby" && p.kind === "castle") {
          if (c.food <= 6)
            add(
              "resupply",
              "quartermaster",
              "Escort supplies",
              "Bring three provisions into camp and restore one morale.",
              1,
              3,
              6 - c.food,
            );
          if (c.morale < 3)
            add(
              "rally",
              "captain",
              "Rally the army",
              "Restore two morale. At zero morale, recruitment slows.",
              2,
              2,
              5 - c.morale,
            );
        }
        continue;
      }
      if (!this.legal(f, side, p)) continue;
      const range = wild ? 5 : this.land.biome === "alpine" ? 6 : 8;
      const approaches = bases
        .filter(
          (a) =>
            hexDistance(pointHex(a.position), pointHex(p.position)) <= range,
        )
        .map((a) => ({ a, d: this.distance(a, p, f) }))
        .filter((v) => v.d <= range)
        .sort((a, b) => a.d - b.d);
      const near = approaches[0],
        siegeBase = approaches.find((v) => v.a.troops >= 2)?.a;
      const base = near?.a;
      if (!observed && !agent && !guarded && !f.lastRound && base && p.troops)
        add(
          "watch",
          "scouts",
          "Scout the defenses",
          "Reveal the patrol pattern. Improve infiltration and enable a ranger ambush for three rounds.",
          1,
          0,
          value + (watch ? 1 : 0),
        );
      if (guarded) continue;
      if (!agent && !f.lastRound) {
        const chance = Math.round(
          Math.max(
            30,
            Math.min(
              100,
              76 +
                (observed ? 24 : 0) +
                (native("spies") ? 12 : 0) +
                (wild ? 8 : 0) +
                (watch ? 5 : 0) -
                (p.kind === "castle" ? 16 : 0) -
                Math.min(18, p.troops * 3) -
                (side === "player" && this.history.deceit ? 8 : 0),
            ),
          ),
        );
        add(
          "plant",
          "spies",
          "Plant an agent",
          chance +
            "% chance. Next turn, bribe defenders or sabotage supplies. Discovery costs one morale.",
          2,
          0,
          value + chance / 50 + (observed ? 4 : 0) - f.trust,
          undefined,
          chance,
        );
      }
      if (agent) {
        if (p.troops)
          add(
            "defect",
            "spies",
            "Buy defections",
            "Pay up to three defenders to desert. The agent escapes.",
            2,
            Math.min(p.troops, 3),
            9 + value,
          );
        if (
          !this.stalled(p.owner, p.id) &&
          (p.kind === "home" || this.forces[other].food > 0)
        )
          add(
            "wreck",
            "spies",
            "Sabotage stores",
            "Destroy up to three provisions." +
              (p.kind === "home"
                ? " Halt recruitment here for two rounds."
                : ""),
            1,
            3,
            8 + (p.kind === "home" ? 2 : 0),
          );
      }
      if (!base) continue;
      if (p.troops > 0 && observed)
        add(
          "ambush",
          "rangers",
          "Ambush the patrol",
          "Strike from " + base.name + ". Remove up to three defenders.",
          2,
          Math.min(3, p.troops),
          7 + value,
          base,
        );
      if (
        p.kind !== "home" &&
        bank(p) &&
        !flood &&
        this.forces[other].food < 9 &&
        !this.effects.some((e) => e.side === side && e.kind === "blockade") &&
        bank(base) &&
        !f.lastRound
      )
        add(
          "blockade",
          "fleet",
          "Blockade the river",
          "Stop the next two supply deliveries. The enemy can lift the blockade with guards.",
          this.land.sea ? 2 : 3,
          0,
          4 + f.risk,
          base,
        );
      if (
        c.food < 9 &&
        near!.d <= (homeSoil === "desert" ? 7 : 5) &&
        !wild &&
        !flood &&
        this.forces[other].food > 0 &&
        p.kind !== "castle"
      )
        add(
          "raid",
          "cavalry",
          "Raid supplies",
          "Ride from " +
            base.name +
            " and steal up to two provisions. No ground changes hands.",
          1,
          2,
          3 + f.risk * 3 + (c.food < 3 ? 2 : 0),
          base,
        );
      if (
        p.troops >= 2 &&
        !this.active(side, p.id, "siege") &&
        !f.lastRound &&
        siegeBase
      ) {
        const power =
          (native("engines") ? 5 : 4) + Number(homeSoil === "volcanic");
        add(
          "siege",
          "engines",
          "Lay siege",
          "From " +
            siegeBase.name +
            ", remove up to " +
            power +
            " defenders after the enemy responds. Guards can stop it.",
          3,
          power,
          value + 2 + f.pressure,
          siegeBase,
        );
      }
    }
    // React only to observable orders. Old attacks lose influence as play changes.
    const recent =
      side === "ruby"
        ? this.reports.filter((r) => r.side === "player" && !r.secret).slice(-3)
        : [];
    for (const unit of units) {
      const favored = side === "ruby" && unit === this.vanguard;
      const spec = battalions[unit];
      const origin = mine.find((p) => p.id === this.stations[side][unit]);
      if (!origin || origin.frozen) continue;
      const mounted = unit === "cavalry",
        engine = unit === "engines";
      const suited =
        favored ||
        native(unit) ||
        (mounted && homeSoil === "desert") ||
        (engine && homeSoil === "volcanic") ||
        (!mounted && !engine && homeSoil === "alpine");
      const range = Math.min(
        8,
        spec.range +
          Number(suited) -
          (wild ? 2 : 0) -
          (mounted && homeSoil === "alpine" ? 2 : 0),
      );
      for (const p of f.posts) {
        if (
          p === origin ||
          p.kind === "home" ||
          hexDistance(pointHex(origin.position), pointHex(p.position)) > range
        )
          continue;
        const friendly = p.owner === side;
        if (
          friendly
            ? p.frozen || !!Object.values(this.stations[side]).includes(p.id)
            : !p.troops || !this.legal(f, side, p)
        )
          continue;
        if (!friendly && mounted && (wild || flood)) continue;
        const d = this.distance(origin, p, f);
        if (d > range) continue;
        const guarding = this.active(other, p.id, "guard");
        const counter = counters[unit];
        const resisted = this.stations[other][counter] === p.id;
        const bonus = mounted
          ? p.archer
          : engine
            ? !!p.role || p.kind === "castle"
            : !!this.active(side, p.id, "watch") || p.archer;
        const power = friendly
          ? 0
          : Math.min(
              p.troops,
              Math.max(
                0,
                spec.hit +
                  Number(bonus) +
                  Number(suited) -
                  Number(resisted) -
                  Number(!!guarding && !engine),
              ),
            );
        if (!friendly && !power) continue;
        const cost = friendly ? 0 : 1;
        const wait = (c.cool[unit] ?? 0) - this.round;
        const exposed = Object.values(this.stations[other]).includes(p.id);
        const defend = recent.reduce(
          (score, r) =>
            score +
            (r.action === "strike" && r.unit && counters[r.unit] === unit
              ? r.target === p.id
                ? 8
                : bank(p)
                  ? 3
                  : 0
              : 0),
          0,
        );
        // Punish repeated sorties only while their battalion is still at the observed base.
        const counterattack = !friendly && side === "ruby"
          ? recent.filter(r => r.action === "strike" && r.unit && r.from === p.id &&
              counters[r.unit] === unit && this.stations.player[r.unit] === p.id).length
          : 0;
        const rank = friendly
          ? defend +
            (bank(p) ? 3 : 0) +
            f.pressure * 2 +
            (this.active(other, p.id, "siege") ? 0 : 1)
          : Math.min(6, counterattack * 3) + power * 2 +
            (power === p.troops ? 2 : 0) +
            (exposed ? 1 : 0) +
            (p.role ? 1 : 0) +
            f.risk +
            (mounted ? f.pressure : 0);
        out.push({
          key:
            (friendly ? "march-" : "strike-") +
            unit +
            "-" +
            origin.id +
            "-" +
            p.id,
          unit,
          corps: unit,
          action: friendly ? "march" : "strike",
          from: origin.id,
          target: p.id,
          site: p.name,
          title: friendly ? "Move" : spec.strike,
          detail: friendly
            ? "Move the battalion here. Pikemen stay behind."
            : (resisted ? battalions[counter].name + " resist. " : "") +
              "Return after striking. Pikemen take ground.",
          power,
          cost,
          currency: "food",
          chance: 100,
          rank:
            rank +
            (favored ? 3 : native(unit) ? 2 : 0) +
            roll(this.seed + unit + p.id + this.round),
          disabled:
            wait > 0
              ? "Ready in " + wait + (wait === 1 ? " round" : " rounds")
              : cost > c.food
                ? "Regrouping"
                : undefined,
        });
      }
    }
    return out.sort((a, b) => b.rank - a.rank);
  }
  choose(f: Field) {
    this.regroup(f);
    const choices = this.orders(f, "ruby").filter((o) => !o.disabled);
    const first = choices[0];
    if (!first || f.lastRound || this.forces.ruby.last === this.round) return;
    // Preserve the final response for the board planner and avoid setting up
    // a follow-up that the court cannot take before the player's final order.
    if (this.round >= PLAYER_TURNS - 1) return;
    const urgent =
      first.rank >= 15 ||
      first.action === "defect" ||
      first.action === "ambush" ||
      first.action === "wreck";
    // Keep the normal conquest planner in charge of most moves.
    const gap = this.round - this.forces.ruby.last;
    if (
      !urgent &&
      (gap < 2 ||
        roll(this.seed + "/orders/" + this.round) >
          0.09 + Math.min(0.35, first.rank * 0.035) + 0.12 * f.pressure)
    )
      return;
    return first;
  }
  private record(d: Dispatch) {
    this.reports.push(d);
    if (d.side === "player" && !d.secret) this.lastKnown.push(d.action);
    return d;
  }
  commit(f: Field, side: Side, key: string) {
    const c = this.forces[side];
    if (c.last === this.round) return;
    const o = this.orders(f, side).find((o) => o.key === key && !o.disabled);
    if (!o) return;
    const p = f.posts.find((p) => p.id === o.target)!;
    const foe = this.forces[enemy(side)];
    const origin = o.unit ? f.posts.find((a) => a.id === o.from) : undefined;
    const route = origin
      ? marchRoute(
          origin.position,
          p.position,
          8,
          side === "player" ? (f.playerBlocked ?? f.blocked) : f.blocked,
        )?.points
      : undefined;
    if (o.unit && !route) return;
    c[o.currency] -= o.cost;
    c.last = this.round;
    c.cool[o.corps] = this.round + 1 + restRounds(o.action);
    let delta = 0,
      secret = false,
      alarm = false,
      text = "";
    const mark = (kind: Effect["kind"], duration: number) =>
      this.effects.push({
        side,
        target: p.id,
        kind,
        until: this.round + duration,
        from: o.from,
        power: o.power,
      });
    const spend = (stock: Camp, n: number) => {
      const a = Math.min(stock.food, n);
      stock.food -= a;
      return a;
    };
    switch (o.action) {
      case "march":
        this.stations[side][o.unit!] = p.id;
        text = battalions[o.unit!].name + " moved from " + origin!.name + ".";
        break;
      case "strike":
        delta = -o.power;
        text =
          battalions[o.unit!].name +
          " struck from " +
          origin!.name +
          ". " +
          o.power +
          " fell.";
        break;
      case "guard": {
        const captured = this.active(enemy(side), p.id, "plant");
        const lifted = this.active(enemy(side), p.id, "siege")
          ? "Siege lifted. "
          : this.active(enemy(side), p.id, "blockade")
            ? "River reopened. "
            : "";
        this.effects = this.effects.filter(
          (e) => e.target !== p.id || e.side === side || e.kind === "wreck",
        );
        mark("guard", 1);
        delta = o.power;
        if (captured) foe.morale = bound(foe.morale - 1, 5);
        text =
          lifted +
          (captured ? "Caught a spy. " : "") +
          "Guards posted for two rounds.";
        break;
      }
      case "levy":
        delta = o.power;
        text = "Recruited " + recruits(delta, p.archer) + ".";
        break;
      case "watch":
        mark("watch", 3);
        secret = true;
        text = "Patrol mapped. Rangers can ambush from a nearby post.";
        break;
      case "plant":
        if (
          roll(this.seed + "agent" + this.round + side + p.id) * 100 <
          o.chance
        ) {
          mark("plant", 3);
          secret = true;
          text =
            "Agent inside. Choose defections or sabotage within three rounds.";
        } else {
          alarm = true;
          c.morale = bound(c.morale - 1, 5);
          text = "The guards caught the spy.";
        }
        break;
      case "wreck":
      case "defect":
        this.effects = this.effects.filter(
          (e) => e.side !== side || e.target !== p.id || e.kind !== "plant",
        );
        if (o.action === "wreck") {
          if (p.kind === "home") mark("wreck", 1);
          spend(foe, 3);
          text = "Stores burned." +
            (p.kind === "home" ? " Recruitment halted." : "");
        } else {
          delta = -o.power;
          text =
            o.power +
            (o.power === 1 ? " defender deserted." : " defenders deserted.");
        }
        break;
      case "raid": {
        const amount = spend(foe, Math.min(o.power, 9 - c.food));
        c.food += amount;
        text = "Riders stole " + amount + " food and returned.";
        break;
      }
      case "rally":
        c.morale = bound(c.morale + 2, 5);
        text = "The captain rallied the troops.";
        break;
      case "resupply":
        c.food = bound(c.food + 3);
        c.morale = bound(c.morale + 1, 5);
        text = "The army restocked its camp.";
        break;
      case "siege":
        mark("siege", 1);
        text =
          side === "player"
            ? "Siege crews deployed. Hold " +
              f.posts.find((a) => a.id === o.from)?.name +
              " with two troops."
            : "Under siege. Post guards here now.";
        break;
      case "blockade":
        mark("blockade", 3);
        text = "River closed. Guards can reopen it before supplies arrive.";
        break;
      case "ambush":
        this.effects = this.effects.filter(
          (e) => e.side !== side || e.target !== p.id || e.kind !== "watch",
        );
        delta = -o.power;
        text = "Rangers struck the patrol. " + o.power + " fell.";
        break;
    }
    if (delta < 0) foe.morale = bound(foe.morale - 1, 5);
    if (
      side === "player" &&
      !alarm &&
      ["defect", "wreck", "raid", "ambush", "strike"].includes(o.action)
    )
      this.feats.add(o.action);
    return this.record({
      target: p.id,
      text: p.name + " · " + text,
      side,
      action: o.action,
      unit: o.unit,
      from: o.from,
      route,
      delta,
      secret,
      alarm,
    });
  }
  // The attacker waits through one enemy order. Recheck both ends and any peace signed meanwhile.
  resolveSieges(f: Field, side: Side) {
    const due = this.effects.filter(
      (e) => e.side === side && e.kind === "siege",
    );
    this.effects = this.effects.filter((e) => !due.includes(e));
    return due.map((e) => {
      const p = f.posts.find((a) => a.id === e.target);
      const source = f.posts.find((a) => a.id === e.from);
      const hit =
        p &&
        p.owner !== side &&
        source?.owner === side &&
        !source.frozen &&
        source.troops >= 2 &&
        this.legal(f, side, p) &&
        marchRoute(
          source.position,
          p.position,
          8,
          side === "player" ? (f.playerBlocked ?? f.blocked) : f.blocked,
        )
          ? Math.min(e.power, p.troops)
          : 0;
      if (hit) {
        if (side === "player") this.feats.add("siege");
        const foe = this.forces[enemy(side)];
        foe.morale = bound(foe.morale - 1, 5);
      }
      return this.record({
        side,
        target: e.target,
        text:
          (p?.name ?? e.target) +
          " · " +
          (hit
            ? "Siege cost the garrison " + hit + " troops."
            : "Siege lifted."),
        delta: hit ? -hit : 0,
        action: "siege",
      });
    });
  }
  next(f: Field) {
    this.effects = this.effects.filter((e) => {
      const p = f.posts.find((a) => a.id === e.target);
      return (
        p &&
        (e.kind === "guard"
          ? p.owner === e.side
          : p.owner !== e.side && this.legal(f, e.side, p))
      );
    });
    for (const side of ["player", "ruby"] as const) {
      const c = this.forces[side];
      const homes = f.posts.filter(
        (p) =>
          p.owner === side && p.kind === "home" && !this.stalled(side, p.id),
      );
      const blocked = this.effects.some(
        (e) => e.kind === "blockade" && e.side !== side,
      );

      if (homes.length && this.round % 2 === 0) {
        const delivery =
          1 +
          Number(
            f.posts.some(
              (p) => p.owner === side && p.role === "granary" && p.troops,
            ),
          );
        if (!blocked) c.food = bound(c.food + delivery);
        else if (side === "ruby" && c.food < 9) this.feats.add("blockade");
      }
      if (homes.length >= 3 && this.round % 2 === 0) c.coin = bound(c.coin + 1);
      // The player commands troops. Camp staff handle replenishment between turns.
      if (side === "player") {
        if (c.coin < 4) c.coin++;
        if (!blocked && c.food < 3) c.food++;
        if (c.food && c.morale < 2) c.morale++;
      }
      if (!c.food) c.morale = bound(c.morale - 1, 5);
      else if (c.morale < 3 && homes.length >= 5 && this.round % 4 === 0)
        c.morale++;
    }
    this.round++;
    this.regroup(f);
    this.effects = this.effects.filter((e) => e.until >= this.round);
  }
}
