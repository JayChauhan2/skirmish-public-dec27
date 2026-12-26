import { fieldOrders } from "../src/components/FieldReport";
import { expect, it } from "vitest";
import { Expedition, type Post, type Field } from "../server/expedition";
import { rulers } from "../server/realm-atlas";
import { matchRewardBreakdown } from "../server/kingdom-economy";
const history = { wins: [], defeats: 0, deceit: false, kept: false };
const make = (seed = "test") => new Expedition("Empress Ruby", seed, history);
function board(): Field {
  const posts: Post[] = [];
  for (const owner of ["player", "ruby"] as const) {
    const x = owner === "player" ? -15.2 : -32.5;
    const add = (
      id: string,
      kind: Post["kind"],
      troops: number,
      u: number,
      z: number,
    ) =>
      posts.push({
        owner,
        origin: owner,
        id: owner + id,
        name: owner + id,
        kind,
        troops,
        position: { x: u, z },
        archer: false,
      });
    add("A", "outpost", 3, x, 18.8);
    add("B", "outpost", 1, x, 11.3);
    add("C", "castle", 9, owner === "player" ? 0 : -47.6, 0);
    for (let j = 0; j < 3; j++)
      add("H" + j, "home", 2, owner === "player" ? 12 : -60, j * 7);
  }
  return {
    posts,
    blocked: new Set(),
    truce: false,
    protected: { player: [], ruby: [] },
    lastRound: false,
    pressure: 0,
    risk: 0,
    trust: 0,
  };
}
it.each(rulers)(
  "%s varies openings and reacts to the player without leaking a hidden agent",
  (ruler) => {
    const f = board(),
      starts = new Set<string>(),
      choices = new Set<string>();
    let changed = 0;
    for (let i = 0; i < 80; i++) {
      const w = new Expedition(ruler, String(i), history);
      const start = w.opening(f.posts);
      expect(start.size).toBe(6);
      expect([...start.values()].every((n) => n >= 1 && n <= 9)).toBe(true);
      starts.add([...start].join());
      const first = w.choose(f)?.key;
      choices.add(first ?? "move");
      const other = new Expedition(ruler, String(i), {
        ...history,
        deceit: true,
        defeats: 2,
        wins: [w.land.neighbor],
      });
      expect(other.forces.player.food).toBe(7);
      expect(
        other.orders(f, "player").find((o) => o.key === "plant-rubyC")!.chance,
      ).toBeLessThan(
        w.orders(f, "player").find((o) => o.key === "plant-rubyC")!.chance,
      );
      if (
        other.choose({ ...f, pressure: 1, risk: 1, trust: -1 })?.key !== first
      )
        changed++;
      const planted = w.commit(f, "player", "plant-rubyC");
      if (planted?.secret) {
        expect(w.known).toBeUndefined();
        expect(w.choose(f)?.key).toBe(first);
      }
    }
    expect(changed).toBeGreaterThan(0);
    expect(starts.size).toBeGreaterThan(5);
    expect(choices.size).toBeGreaterThan(1);
  },
);
it("rejects stale orders, enforces a single spend and rechecks relief, losing the base and treaties", () => {
  for (const cause of [
    "peace",
    "guard",
    "capture",
    "hit",
    "ward",
    "protection",
    "depleted",
  ]) {
    const f = board(),
      w = make();
    expect(
      w.commit({ ...f, truce: true }, "player", "siege-rubyA"),
    ).toBeUndefined();
    expect(w.commit(f, "player", "siege-rubyA")).toBeTruthy();
    expect(w.commit(f, "player", "guard-playerA")).toBeUndefined();
    expect(w.forces.player.food).toBe(2);
    if (cause === "peace") f.truce = true;
    if (cause === "guard")
      expect(w.commit(f, "ruby", "guard-rubyA")?.text).toContain("lifted");
    if (cause === "capture") f.posts[0].owner = "ruby";
    if (cause === "depleted") f.posts[0].troops = 1;
    if (cause === "ward") f.posts[6].ward = true;
    if (cause === "protection") f.protected.player.push("rubyA");
    expect(w.resolveSieges(f, "player")[0]?.delta ?? 0).toBe(
      cause === "hit" ? -3 : 0,
    );
    expect(w.resolveSieges(f, "player")).toEqual([]);
  }
});
it("blocks two deliveries, only credits a successful interception, and gives the defender recourse", () => {
  const f = board(),
    w = make();
  expect(w.commit(f, "player", "blockade-rubyA")).toBeTruthy();
  expect(w.progress).toBe(0);
  for (let i = 0; i < 4; i++) w.next(f);
  expect(w.progress).toBe(1);
  expect(w.forces.ruby.food).toBe(5);
  w.next(f);
  w.next(f);
  expect(w.forces.ruby.food).toBe(6);
  const relief = make();
  relief.commit(f, "player", "blockade-rubyA");
  relief.commit(f, "ruby", "guard-rubyA");
  relief.next(f);
  relief.next(f);
  expect(relief.progress).toBe(0);
  expect(relief.forces.ruby.food).toBe(5);
});
it("requires scouting, honours weather, consumes intel and pays only once for two successful tactics", () => {
  const w = make(),
    f = board();
  expect(
    w
      .orders({ ...f, hazard: "Flash flood" }, "player")
      .some((o) => ["blockade", "raid"].includes(o.action)),
  ).toBe(false);
  expect(w.commit(f, "player", "ambush-rubyA")).toBeUndefined();
  expect(w.commit(f, "player", "watch-rubyA")?.secret).toBe(true);
  w.next(f);
  expect(w.commit(f, "player", "ambush-rubyA")?.delta).toBe(-3);
  w.next(f);
  expect(w.commit(f, "player", "raid-rubyB")).toBeTruthy();
  expect(w.secured).toBe(true);
  expect(w.orders(f, "player").some((o) => o.action === "ambush")).toBe(false);
  for (const surrendered of [false, true]) {
    const pay = (expedition: boolean) =>
      matchRewardBreakdown("defeat", { surrendered, expedition }).gems;
    expect(pay(true) - pay(false)).toBe(surrendered ? 0 : 25);
  }
});
it("scouts cannot reveal secret orders, guards catch spies at homes, and sabotage stops two recruitments", () => {
  const f = board();
  for (const catchSpy of [false, true]) {
    const w = Array.from({ length: 40 }, (_, i) => make(String(i))).find(
      (e) => e.commit(f, "player", "plant-rubyH0")?.secret,
    )!;
    if (catchSpy)
      expect(w.commit(f, "ruby", "guard-rubyH0")?.text).toContain("Caught");
    w.next(f);
    expect(!!w.commit(f, "player", "wreck-rubyH0")).toBe(!catchSpy);
    for (let i = 0; i < 3; i++) {
      expect(w.stalled("ruby", "rubyH0")).toBe(!catchSpy && i < 2);
      w.next(f);
    }
  }
});
it("respects a player's bridge pledge without granting immunity from the rival's siege", () => {
  const w = make(),
    f = board();
  const cells = new Set<string>();
  for (let q = -40; q <= 20; q++)
    for (let r = -14; r <= 14; r++) cells.add(q + "," + r);
  f.playerBlocked = cells;
  expect(w.orders(f, "player").some((o) => o.from)).toBe(false);
  expect(w.orders(f, "ruby").some((o) => o.from)).toBe(true);
});
it.each([false, true])(
  "preserves budget, secrecy and ownership across 25 turns, battalions %s",
  (mobile) => {
    const used = new Set<string>();
    for (const ruler of rulers) {
      const w = new Expedition(ruler, "pressure", history),
        f = mobile ? reinforced() : board();
      if (mobile) w.opening(f.posts);
      for (let round = 1; round <= 25; round++) {
        f.truce = round % 7 === 0;
        f.lastRound = round === 25;
        for (const side of ["player", "ruby"] as const) {
          const options = w.orders(f, side).filter((o) => !o.disabled);
          const o =
            side === "ruby"
              ? w.choose(f)
              : options[(round * 17) % options.length];
          if (!o) continue;
          const d = w.commit(f, side, o.key)!;
          used.add(o.action);
          const site = f.posts.find((p) => p.id === o.target)!;
          if (f.truce) expect(site.owner).toBe(side);
          site.troops += d.delta;
          expect(site.troops).toBeGreaterThanOrEqual(0);
          expect(w.forces[side][o.currency]).toBeGreaterThanOrEqual(0);
          if (d.secret) expect(w.known).not.toBe(d);
        }
        for (const side of ["ruby", "player"] as const)
          for (const event of w.resolveSieges(f, side)) {
            f.posts.find((p) => p.id === event.target)!.troops += event.delta;
          }
        w.next(f);
      }
    }
    expect(used.size).toBeGreaterThanOrEqual(10);
    if (mobile)
      expect([...used]).toEqual(expect.arrayContaining(["march", "strike"]));
  },
);

function reinforced() {
  const f = board();
  for (const post of f.posts.filter((p) => p.id.endsWith("H0"))) {
    post.kind = "outpost";
    f.posts.push({
      ...post,
      id: post.owner + "D",
      position: { x: post.owner === "player" ? -8 : -40, z: 11 },
    });
    post.position = { x: post.owner === "player" ? -13 : -35, z: 4 };
  }
  return f;
}
it.each(rulers)(
  "%s deploys a specialty and adapts to visible strikes, then forgets them",
  (ruler) => {
    const w = new Expedition(ruler, "field", history),
      f = reinforced();
    w.opening(f.posts);
    expect(new Set(Object.values(w.stations.ruby)).size).toBe(3);
    expect(w.disposition(f)).toContain("Your specialty");
    const move = w.orders(f, "ruby").find((o) => o.action === "march")!;
    expect(move).toBeDefined();
    const attacker =
      move.unit === "rangers"
        ? "cavalry"
        : move.unit === "engines"
          ? "rangers"
          : "engines";
    const rank = () =>
      w.orders(f, "ruby").find((o) => o.key === move.key)!.rank;
    const strike = {
      side: "player",
      target: move.target,
      action: "strike",
      delta: -1,
      text: "",
      unit: attacker,
    } as const;
    w.reports.push({ ...strike, secret: true });
    expect(rank()).toBe(move.rank);
    w.reports.push(strike);
    expect(rank()).toBeCloseTo(move.rank + 8);
    for (let i = 0; i < 3; i++) w.reports.push({ ...strike, action: "guard" });
    expect(rank()).toBe(move.rank);
    const own = w
      .orders(f, "player")
      .find((o) => o.action === "march" && o.target !== "playerC")!;
    const start = f.posts.map((p) => p.troops);
    const event = w.commit(f, "player", own.key)!;
    expect(event.route!.length).toBeGreaterThan(1);
    expect(w.stations.player[own.unit!]).toBe(own.target);
    expect(f.posts.map((p) => p.troops)).toEqual(start);
    expect(w.commit(f, "player", own.key)).toBeUndefined();
    f.posts.find((p) => p.id === own.target)!.owner = "ruby";
    w.regroup(f);
    expect(w.stations.player[own.unit!]).toBe("playerC");
    expect(w.forces.player.cool[own.unit!]).toBeGreaterThan(w.round);
  },
);
it("rechecks route, treaty, weather, owner, wards and cost before dispatch", () => {
  const f = board(),
    w = make();
  w.opening(f.posts);
  const charge = w
    .orders(f, "player")
    .find((o) => o.unit === "cavalry" && o.action === "strike")!;
  expect(charge).toBeDefined();
  const blocked = new Set<string>();
  for (let q = -40; q <= 20; q++)
    for (let r = -14; r <= 14; r++) blocked.add(q + "," + r);
  for (const patch of [
    { truce: true },
    { hazard: "Sandstorm" },
    { hazard: "Blizzard" },
    { hazard: "Flash flood" },
    { playerBlocked: blocked },
    { protected: { player: [charge.target], ruby: [] } },
  ]) {
    expect(w.commit({ ...f, ...patch }, "player", charge.key)).toBeUndefined();
  }
  const target = f.posts.find((p) => p.id === charge.target)!,
    from = f.posts.find((p) => p.id === charge.from)!;
  target.ward = true;
  expect(w.commit(f, "player", charge.key)).toBeUndefined();
  target.ward = false;
  target.owner = "player";
  expect(w.commit(f, "player", charge.key)).toBeUndefined();
  target.owner = "ruby";
  from.frozen = true;
  expect(w.commit(f, "player", charge.key)).toBeUndefined();
  from.frozen = false;
  expect(w.forces.player.food).toBe(5);
  w.forces.player.food = 0;
  expect(w.commit(f, "player", charge.key)).toBeUndefined();
  w.forces.player.food = 1;
  expect(w.commit(f, "player", charge.key)?.delta).toBe(-charge.power);
  expect(w.forces.player.food).toBe(0);
  expect(w.progress).toBe(1);
  expect(w.stations.player.cavalry).toBe(from.id);
  w.next(f);
  expect(
    w.orders(f, "player").some((o) => o.unit === "cavalry" && !o.disabled),
  ).toBe(false);
});

it("prioritizes a visible siege without revealing rival scouts or agents", () => {
  const war = make();
  const active = { until: war.round + 1, power: 1 };
  war.effects.push(
    { ...active, target: "rubyA", side: "player", kind: "watch" },
    { ...active, target: "playerA", side: "ruby", kind: "watch" },
    { ...active, target: "playerB", side: "ruby", kind: "plant" },
    { ...active, target: "playerC", side: "ruby", kind: "siege" },
  );
  const { pending, orders } = fieldOrders(war, board());
  expect(pending.map((p) => p.target)).toEqual(["playerC", "rubyA"]);
  expect(pending[0].urgent).toBe(true);
  expect(orders.some((o) => o.action === "guard" && o.target === pending[0].target)).toBe(true);
  expect(war.reports).toEqual([]);
});

it.each(rulers)("%s keeps both public orders in context while ignoring covert scouting", (ruler) => {
  const w = new Expedition(ruler, "exchange", history);
  const f = board();
  w.opening(f.posts);
  expect(w.publicExchange).toBe("");
  const guard = w.commit(f, "player", "guard-playerA")!;
  const reply = w.commit(f, "ruby", "guard-rubyB")!;
  const before = w.publicExchange;
  expect(before).toBe("Opponent’s last public order: " + guard.text + " Your last public order: " + reply.text);
  w.next(f);
  expect(w.commit(f, "player", "watch-rubyA")?.secret).toBe(true);
  expect(w.publicExchange).toBe(before);
  w.next(f);
  const next = w.commit(f, "player", "guard-playerB")!;
  expect(w.publicExchange).toBe("Your last public order: " + reply.text + " Opponent’s last public order: " + next.text);
});

it("handles camp recovery and recruits the troops named in the order", () => {
  const w = make(), f = board();
  Object.assign(w.forces.player, { coin: 0, food: 0, morale: 0 });
  for (const archer of [true, false]) {
    f.posts[0].archer = archer;
    for (let i = 0; i < 4; i++) w.next(f);
    const options = w.orders(f, "player");
    expect(options.some(o => ["rally", "resupply"].includes(o.action))).toBe(false);
    const order = options.find(o => o.key === "levy-playerA")!;
    const unit = archer ? "archers" : "pikemen";
    expect(order.detail).toContain(order.power + " " + unit + " at playerA");
    expect(w.commit(f, "player", order.key)?.text).toContain(order.power + " " + unit);
  }
});

it("allows an isolated player to reopen the river without going into debt", () => {
  const w = make(), f = board();
  w.forces.player.food = 0;
  expect(w.commit(f,"ruby","blockade-playerA")).toBeTruthy();
  expect(w.commit(f,"player","guard-playerA")?.text).toContain("River reopened");
  expect(w.forces.player.food).toBe(0);
  w.next(f);
  expect(w.forces.player.food).toBeGreaterThan(0);
});

it.each(rulers)("%s prioritizes a visible attacking base only while the attacker stays", ruler => {
  const w = new Expedition(ruler, "counter", history);
  const f = reinforced();
  w.opening(f.posts);
  const move = w.orders(f, "ruby").find(o => o.action === "strike")!;
  expect(move).toBeDefined();
  const attacker = move.unit === "rangers" ? "cavalry" : move.unit === "engines" ? "rangers" : "engines";
  w.stations.player[attacker] = move.target;
  const rank = () => w.orders(f, "ruby").find(o => o.key === move.key)!.rank;
  const base = rank();
  const report = {side:"player", unit:attacker, from:move.target, target:move.from!, action:"strike", delta:-1, text:""} as const;
  w.reports.push({...report,secret:true});
  expect(rank()).toBe(base);
  w.reports.push(report, report, report);
  expect(rank()).toBeCloseTo(base + 6);
  w.stations.player[attacker] = undefined;
  expect(rank()).toBeCloseTo(move.rank);
});
