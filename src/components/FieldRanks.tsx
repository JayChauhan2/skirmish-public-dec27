import { useLayoutEffect, useRef, useState } from "react";
import {
  battalions,
  recruits,
  restRounds,
  counters,
  type Dispatch,
  units,
  type Battalion,
  type Order,
} from "../../server/expedition";
import type { FieldOrders } from "./FieldReport";
import "./field-ranks.css";

const crests = {
  cavalry:
    "M5 21h15l-2-5c1-6-2-10-7-12L8 2v5L3 13l3 2 5-3c0 4-6 4-6 9Z M9 9h1 M13 3q9 3 8 12",
  engines:
    "M4 19h16M6 15l5-9 5 9M5 5l14 7M17 11l4-5M9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  rangers: "M4 3Q34 12 4 21L9 12Z M4 12h18l-3-3M22 12l-3 3",
};
export const Crest = ({ unit }: { unit: Battalion }) => (
  <svg
    viewBox="0 0 24 24"
    width="24"
    height="24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    <path d={crests[unit]} />
  </svg>
);
export function UnitDrill() {
  const [unit, set] = useState<Battalion>("cavalry");
  return (
    <div className="unit-drill">
      <div>
        {units.map((u) => (
          <button
            type="button"
            key={u}
            aria-pressed={unit === u}
            onClick={() => set(u)}
          >
            <Crest unit={u} />
            {battalions[u].name}
          </button>
        ))}
      </div>
      <div role="status">
        {
          {
            cavalry: "Charge archers. Rangers can stop you.",
            engines: "Break through guards. Avoid cavalry.",
            rangers: "Scout first, then strike harder.",
          }[unit]
        }
      </div>
      <div>
        <span>Green · Move without food</span>　
        <span>Orange · Strike for <PriceIcon kind="food" /> 1 food, rest 1 round</span>
      </div>
    </div>
  );
}
const signs: Partial<Record<Order["action"], string>> = {
  guard: "M12 2 3 6v6q1 6 9 10 8-4 9-10V6Z M12 5v14",
  watch: "M2 12Q12-3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  plant: "M3 17Q12-11 21 17L12 22Z M6 14q6-6 12 0M9 15h1m4 0h1",
  raid: "M3 3l4 1 12 14-2 1L4 7Z M13 19l6-6 M5 19l4-4M5 13l6 6M14 9l6-6-1 5-3 3",
  siege: "M3 21V5h4v4h3V5h4v4h3V5h4v16ZM10 21v-5q2-3 4 0v5",
  blockade: "M2 13h20l-4 5H6ZM12 13V2l7 8h-7M3 21h18",
  levy: "M4 20v-4q5-6 10 0v4M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 6v7m-3-3h6",
  resupply: "M3 9h18v11H3ZM6 9V5h12v4M3 9l18 11M3 20 21 9",
  rally: "M5 22V2m0 2h15l-5 5 5 5H5",
  wreck: "M3 21 15 9m-5-4 3-3 8 8-3 3ZM3 5l4 4M15 17l3 4",
  defect: "M3 8q9-8 18 0v8q-9 8-18 0ZM3 8q9 8 18 0m-13 4v7m8-7v7",
  ambush: "M3 20 20 3M10 3h10v10M3 9v11h11",
};
export const orderNames = {
  guard: "Guards",
  plant: "Send spy",
  watch: "Scout",
  raid: "Raid",
  siege: "Siege",
  defect: "Bribe",
  wreck: "Sabotage",
  ambush: "Ambush",
  blockade: "Blockade",
  rally: "Rally",
  levy: "Recruit troops",
  resupply: "Supplies",
  march: "Move",
  strike: "Strike",
};
export function orderSymbol(o: Pick<Dispatch, "unit" | "action">) {
  return o.unit ? crests[o.unit] : signs[o.action];
}
export function resourceIcon(kind: Order["currency"]) {
  return import.meta.env.BASE_URL + "icons/hud/" + kind + ".svg";
}

export function PriceIcon({ kind }: { kind: Order["currency"] | "time" }) {
  if (kind !== "time")
    return <img className="order-resource" src={resourceIcon(kind)} alt="" />;
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    >
      <path d="M5 3h14M5 21h14M7 3v5l10 8v5M17 3v5L7 16v5" />
    </svg>
  );
}
function PriceTag({ order }: { order: Order }) {
  return (
    <span className="rank-price" aria-hidden="true">
      {order.cost ? (
        <>
          {order.cost}
          <PriceIcon kind={order.currency} />
        </>
      ) : (
        "Free"
      )}
    </span>
  );
}
function Cost({ o, balance }: { o: Order; balance: number }) {
  const rest = restRounds(o.action);
  const resource = o.currency === "food" ? "food" : "funds";
  return (
    <div className="rank-cost">
      <span data-short={balance < o.cost}>
        {!!o.cost && <PriceIcon kind={o.currency} />}
        {o.cost
          ? `Costs ${o.cost} ${resource} · You have ${balance}`
          : "No supplies needed"}
      </span>
      <span>
        <PriceIcon kind="time" />
        {rest
          ? `Rest ${rest} round${rest === 1 ? "" : "s"}`
          : "Ready next round"}
      </span>
    </div>
  );
}
function explain(o: Order, archer: boolean, home: boolean, source?: string) {
  const losses = o.power + (o.power === 1 ? " defender" : " defenders");
  switch (o.action) {
    case "levy":
      return (
        "Recruit " +
        recruits(o.power, archer) +
        " at " +
        o.site +
        (archer
          ? " to fire at nearby enemies."
          : " to defend it or march from here.")
      );
    case "guard":
      return (
        (o.power ? "Add " + recruits(1, archer) + ". " : "") +
        "Stop spies, sieges and blockades for two rounds."
      );
    case "plant":
      return (
        o.chance +
        "% chance. Pay even if caught. Success unlocks bribes or sabotage."
      );
    case "watch":
      return "Unlock an ambush and improve spy odds for 3 rounds.";
    case "raid":
      return "Steal up to 2 food. Riders return without taking land.";
    case "siege":
      return (
        "Siege crews can hit up to " +
        losses +
        " next turn. Keep two troops at " +
        source +
        ". Guards can stop them."
      );
    case "defect":
      return "Convince " + losses + " to desert. Your spy escapes.";
    case "wreck":
      return (
        "Destroy up to 3 food. Your spy leaves." +
        (home ? " Stop recruitment here for two rounds." : "")
      );
    case "ambush":
      return "Rangers take out " + losses + " and return.";
    case "blockade":
      return "Block the next two enemy deliveries. Guards can reopen the river.";
    case "march":
      return "Move the battalion here. The garrison stays behind.";
    case "strike":
      return "Remove " + losses + " and return safely. No capture.";
    default:
      return o.detail;
  }
}
export const groupOf = (o: Order) => o.unit ?? o.action;
export type RanksView = FieldOrders & {
  group?: string;
  picked?: Order;
  selected?: string;
};
export function FieldRanks({
  view,
  choose,
  locate,
  issue,
}: {
  view: RanksView;
  choose: (group?: string, id?: string) => void;
  locate: (id: string) => void;
  issue: (o: Order) => void;
}) {
  const { orders, field, war, group, picked: o, selected } = view;
  const [hover, preview] = useState<string>();
  const wheel = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLElement>(null);
  // The toolbar wraps as operations unlock. Reserve room for the recap and side notices on resize.
  useLayoutEffect(() => {
    const node = panel.current;
    const map = node?.closest<HTMLElement>(".ruby-battle-map");
    if (!node || !map) return;
    const sync = () => {
      map.style.setProperty(
        "--field-clearance",
        node.offsetHeight +
          parseFloat(getComputedStyle(node).bottom) +
          7 +
          "px",
      );
      const room =
        map.getBoundingClientRect().right - node.getBoundingClientRect().right;
      map.style.setProperty("--field-side-room", Math.floor(room) + "px");
    };
    // Updating nearby notices in the observer itself can trigger a second layout.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    });
    observer.observe(map);
    sync();
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      map.style.removeProperty("--field-clearance");
      map.style.removeProperty("--field-side-room");
    };
  }, []);
  const site = (id?: string) => field.posts.find((p) => p.id === id);
  const label = (id?: string) => site(id)?.name.replace(/^Outpost /, "") ?? "—";
  const urgent = view.pending[0];
  const stock = war.forces.player;
  const options = orders.filter((a) => groupOf(a) === group);
  const index = options.findIndex((a) => a.key === o?.key);
  const step = (d: number) =>
    choose(
      group,
      options[(index + d + options.length) % options.length].target,
    );
  const actions = orders
    .filter(
      (a) =>
        !a.unit && (!selected || a.target === selected || a.from === selected),
    )
    .sort((a, b) => Number(!!a.disabled) - Number(!!b.disabled));
  // Keep controls in place when a new turn changes target scores.
  const sequence = Object.keys(orderNames);
  const quick = actions
    .filter((a, i) => actions.findIndex((v) => v.action === a.action) === i)
    .sort((a, b) => sequence.indexOf(a.action) - sequence.indexOf(b.action));
  const spokes = [
    ...units.map((u) => {
      const routes = orders.filter((a) => a.unit === u);
      return (
        routes.find((a) => a.target === selected) ??
        routes.find((a) => !a.disabled) ??
        routes[0]
      );
    }),
    ...quick,
  ];
  const hovered = spokes.find((a) => a && a.key === hover);
  const blocked = war.effects.find(
    (e) => e.side === "ruby" && e.kind === "blockade",
  );
  const stores = (
    <div className="rank-stock" aria-live="polite">
      <span>
        <PriceIcon kind="time" />1 turn per order
      </span>
    </div>
  );
  const detail = (a: Order) =>
    explain(
      a,
      !!site(a.target)?.archer,
      site(a.target)?.kind === "home",
      site(a.from)?.name,
    );
  const describe = (a: Order) =>
    [
      a.disabled,
      detail(a),
      "1 turn",
      a.cost
        ? a.cost + (a.currency === "food" ? " food" : " funds")
        : "No supplies needed",
    ]
      .filter(Boolean)
      .join(". ");
  const counter =
    site(o?.target)?.owner === "ruby" &&
    units.find((u) => war.stations.ruby[u] === o?.target);
  const advantage =
    o?.unit &&
    o.action === "strike" &&
    (counter === counters[o.unit]
      ? battalions[counter].name + " resist this attack."
      : o.unit === "engines"
        ? "Bypass guards. Strong against forts."
        : o.unit === "cavalry"
          ? "Long reach. Strong against archers."
          : "Strong against scouted sites and archers.");
  return (
    <section
      ref={panel}
      className="field-ranks"
      aria-label="Field orders"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") choose();
      }}
    >
      {group ? (
        <div className="rank-preview" key={o?.key}>
          <div>
            <button
              aria-label="Previous site"
              disabled={options.length < 2}
              onClick={() => step(-1)}
            >
              ‹
            </button>
            <strong>
              {o && !o.unit && (
                <>
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d={orderSymbol(o)} />
                  </svg>
                  {orderNames[o.action]} ·{" "}
                </>
              )}
              {o?.unit && (
                <>
                  <Crest unit={o.unit} />
                  {battalions[o.unit].name}{" "}
                </>
              )}
              {o?.from && o.unit && " · " + label(o.from) + " → "}
              {o?.site ?? "No route"}
              {counter && (
                <span title={battalions[counter].name} className="enemy-crest">
                  <Crest unit={counter} />
                </span>
              )}
            </strong>
            <button
              aria-label="Next site"
              disabled={options.length < 2}
              onClick={() => step(1)}
            >
              ›
            </button>
            <button aria-label="Cancel field order" onClick={() => choose()}>
              ×
            </button>
          </div>
          {o && (
            <>
              <small aria-live="polite">
                {advantage && <b>{advantage} </b>}
                {detail(o)}
              </small>
              <Cost o={o} balance={stock[o.currency]} />
              <button
                className="rank-send"
                disabled={!!o.disabled}
                onClick={() => issue(o)}
              >
                {o.disabled === "Regrouping" && <PriceIcon kind={o.currency} />}
                {o.disabled === "Regrouping"
                  ? "Need " +
                    (o.cost - stock[o.currency]) +
                    " more " +
                    (o.currency === "food" ? "food" : "funds")
                  : (o.disabled ?? o.title + " · End turn")}
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          {selected ? (
            <button className="rank-context" onClick={() => choose()}>
              {site(selected)?.name} · Show all orders ×
            </button>
          ) : (
            urgent && (
              <button
                className="rank-context"
                data-danger={urgent.urgent}
                onClick={() =>
                  urgent.urgent &&
                  orders.some(
                    (a) => a.action === "guard" && a.target === urgent.target,
                  )
                    ? choose("guard", urgent.target)
                    : locate(urgent.target)
                }
              >
                {urgent.line} ›
              </button>
            )
          )}
          <button
            className="open-wheel"
            aria-label="Open orders"
            aria-haspopup="dialog"
            onClick={() => {
              preview(undefined);
              wheel.current?.showModal();
            }}
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              aria-hidden="true"
            >
              <circle cx="16" cy="16" r="13" />
              <circle cx="16" cy="16" r="10" />
              <path
                d="M16 0l3 13 13 3-13 3-3 13-3-13-13-3 13-3Z"
                fill="currentColor"
              />
            </svg>
            <span>
              Orders<small>Cavalry · Engineers · Rangers · More</small>
            </span>
          </button>
          {stores}
          <dialog
            className="order-wheel"
            ref={wheel}
            aria-label="Choose a field order"
            onClick={(e) => {
              if (
                e.target === e.currentTarget ||
                e.target === e.currentTarget.firstElementChild
              )
                wheel.current?.close();
            }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <div className="wheel-face" data-dense={spokes.length > 10}>
              <div className="wheel-hub">
                <strong>
                  {hovered?.site ??
                    (selected ? site(selected)?.name : "Field orders")}
                </strong>
                <div className="wheel-balance">
                  <PriceIcon kind="food" />
                  {stock.food} food · <PriceIcon kind="coin" />
                  {stock.coin} funds · 1 turn
                </div>
                {hovered ? (
                  <>
                    <p>{detail(hovered)}</p>
                    <p>
                      {!!hovered.cost && <PriceIcon kind={hovered.currency} />}
                      {hovered.cost
                        ? `Costs ${hovered.cost} ${hovered.currency === "food" ? "food" : "funds"}`
                        : "No supplies needed"}
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      {blocked
                        ? "Food blocked. Post guards at " +
                          site(blocked.target)?.name +
                          "."
                        : "Strongholds deliver food every other round. Staff a granary for extra food."}
                    </p>
                    <p>
                      {blocked ? "Funds" : "Food below 3 and funds"} below 4
                      regain one each round.
                    </p>
                  </>
                )}
                <button onClick={() => wheel.current?.close()}>Close</button>
              </div>
              {spokes.map((a, i) => {
                const angle = (i * Math.PI * 2) / spokes.length;
                const unit = units[i];
                const name = unit
                  ? battalions[unit].name
                  : orderNames[a!.action];
                return (
                  <button
                    key={name}
                    className="wheel-order"
                    data-unit-id={unit}
                    data-action={unit ?? a?.action}
                    style={{
                      left: 40 + 39 * Math.sin(angle) + "%",
                      top: 41 - 41 * Math.cos(angle) + "%",
                      animationDelay: i * 18 + "ms",
                    }}
                    disabled={!a}
                    data-unavailable={!a || !!a.disabled}
                    onPointerMove={() => preview(a?.key)}
                    onPointerLeave={() => preview(undefined)}
                    onFocus={(e) => {
                      if (e.currentTarget.matches(":focus-visible"))
                        preview(a?.key);
                    }}
                    onBlur={() => preview(undefined)}
                    aria-label={name}
                    aria-description={a && describe(a)}
                    onClick={() => {
                      if (a) {
                        choose(groupOf(a), a.target);
                      }
                    }}
                  >
                    {unit ? (
                      <Crest unit={unit} />
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinejoin="round"
                      >
                        <path d={signs[a!.action]} />
                      </svg>
                    )}
                    <span>{name}</span>
                    {a ? (
                      <small>
                        {unit && a.title} <PriceTag order={a} />
                      </small>
                    ) : (
                      <small>No route</small>
                    )}
                  </button>
                );
              })}
            </div>
          </dialog>
        </>
      )}
    </section>
  );
}
