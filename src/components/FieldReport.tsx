import { type Expedition, type Field } from "../../server/expedition";
export function fieldOrders(war: Expedition, field: Field) {
  const orders = war.orders(field, "player");
  const pending = war.effects
    .filter((e) => e.side === "player" || !["watch", "plant"].includes(e.kind))
    .map((e) => {
      const post = field.posts.find((p) => p.id === e.target);
      const name = post?.name ?? e.target;
      const left = e.until - war.round + 1;
      const effect = {
        siege:
          e.side === "player"
            ? "Siege crews deployed"
            : "Under siege. Post guards now.",
        plant: "Agent inside",
        watch: "Patrol mapped",
        guard: "Guard patrol",
        wreck: "Recruitment halted",
        blockade:
          e.side === "ruby"
            ? "River blockaded. Post guards here."
            : "River blockaded",
      }[e.kind];
      return {
        target: e.target,
        urgent:
          e.side === "ruby" && (e.kind === "siege" || e.kind === "blockade"),
        line:
          name +
          " · " +
          effect +
          (e.kind === "siege"
            ? ""
            : " · " + left + (left === 1 ? " round" : " rounds")),
      };
    });
  pending.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  return { orders, war, pending, field };
}
export type FieldOrders = ReturnType<typeof fieldOrders>;

export function FieldReport({
  view,
  locate,
}: {
  view: FieldOrders;
  locate: (id: string) => void;
}) {
  const { war, field, pending } = view;
  return (
    <details className="field-report">
      <summary>{war.doctrine.name} · Field report</summary>
      <p>{war.doctrine.line}</p>
      {pending.map((p) => (
        <button key={p.line} onClick={() => locate(p.target)}>
          {p.line}
        </button>
      ))}

      <details>
        <summary>
          {war.secured
            ? "25 gems secured unless you surrender"
            : "Field commission · " + war.progress + "/2"}
        </summary>
        {war.completed && <p>Completed · {war.completed}</p>}
        {!war.secured && (
          <p>
            Earn 25 gems for two different successes. Surrender forfeits the
            reward. Strike with a battalion, raid, hit with siege engines,
            ambush, stop a delivery, buy defections or sabotage stores.
          </p>
        )}
      </details>
      <details>
        <summary>Terrain and supply routes</summary>
        <p>
          {field.hazard === "Flash flood"
            ? "Floodwaters halt cavalry raids and new blockades."
            : field.hazard === "Blizzard" || field.hazard === "Sandstorm"
              ? "Poor visibility hides agents, stops cavalry raids and shortens supply routes."
              : war.land.sea
                ? "Coastal crews can cut off enemy deliveries."
                : {
                    alpine: "Mountain passes limit operations to six steps.",
                    desert: "Desert riders can raid from seven steps away.",
                    volcanic:
                      "Local stone lets siege crews hit one extra defender.",
                    orchard:
                      "Orchard trade helps the defending court recruit early.",
                    meadow:
                      "The open valley allows support from eight steps away.",
                  }[war.land.biome]}
        </p>
        <p>Hold the granary to recruit an extra soldier. Guards can lift a blockade.</p>
        <p>{war.land.neighbor} is the nearest court.</p>
      </details>
      {war.reports
        .filter((r) => r.side === "player" && r.secret)
        .slice()
        .reverse()
        .map((r, i) => (
          <p key={i}>Private order · {r.text}</p>
        ))}
    </details>
  );
}
