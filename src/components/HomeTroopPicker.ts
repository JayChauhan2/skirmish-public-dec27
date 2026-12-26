import { homeTroopKind, type HomeProductionSite, type HomeTroopKind } from "../../server/battle-production";

import pikeman from "../assets/recruit-pikeman.webp";
import archer from "../assets/recruit-archer.webp";

export const createHomeTroopPicker = (onChoose: (kind: HomeTroopKind) => void) => {
  const element = document.createElement("div");
  element.className = "ruby-home-production";
  element.hidden = true;
  element.setAttribute("role", "group");
  element.setAttribute("aria-label", "Home troop production");
  const status = document.createElement("span");
  status.className = "ruby-home-production-status";
  const buttons = new Map<HomeTroopKind, HTMLButtonElement>();
  element.append(status);
  for (const kind of ["pikeman", "archer"] as const) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ruby-home-production-choice";
    button.setAttribute("aria-label", kind === "pikeman" ? "Produce pikemen" : "Produce archers");
    const portrait = document.createElement("img");
    portrait.src = kind === "pikeman" ? pikeman : archer;
    portrait.alt = "";
    const label = document.createElement("b");
    label.textContent = kind === "pikeman" ? "Pikemen" : "Archers";
    const check = document.createElement("span");
    check.className = "ruby-home-production-check";
    check.setAttribute("aria-hidden", "true");
    check.textContent = "✓";
    button.append(portrait, label, check);
    button.title = kind === "pikeman" ? "Produce pikemen to move and capture strongholds." : "Produce archers to fire from this home.";
    button.addEventListener("click", () => onChoose(kind));
    buttons.set(kind, button);
    element.append(button);
  }
  return {
    element,
    update(site: HomeProductionSite | null, remaining: number, cap: number, blocked: boolean, rounds = false, paused = false) {
      element.hidden = !site || site.owner !== "player" || site.monumentKind !== "home";
      if (element.hidden || !site) return;
      const full = (site.troops ?? 0) >= cap;
      status.textContent = full ? `HOME FULL · ${site.troops}/${cap}` : rounds ? `${paused ? "HIT · " : ""}${homeTroopKind(site).toUpperCase()} IN ${remaining} ROUND${remaining === 1 ? "" : "S"}` : `NEXT TROOP · ${Math.max(1, Math.ceil(remaining))}s`;
      for (const [kind, button] of buttons) {
        button.setAttribute("aria-pressed", String(homeTroopKind(site) === kind));
        button.disabled = blocked;
      }
    },
  };
};
