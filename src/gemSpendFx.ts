import gemImage from "./assets/gem.png";
import { icon3dUrl } from "./icons3d";

/** How many flying gems to show for a spend (capped so it stays readable). */
export const spendGemCount = (cost: number) =>
  Math.min(14, Math.max(5, Math.round(cost / 35)));

/**
 * DOM gem spend: burst from the purse, fly to the click, and shrink away.
 * Inverse of the in-battle earn shower that flies into the counter.
 */
export const burstSpendGems = (
  fromEl: HTMLElement | null | undefined,
  clientX: number,
  clientY: number,
  count = 8,
) => {
  if (typeof document === "undefined") return;
  const spendGemUrl = icon3dUrl("gem") || gemImage;
  const from = fromEl?.getBoundingClientRect();
  const startX = from ? from.left + from.width * 0.35 : clientX;
  const startY = from ? from.top + from.height * 0.55 : clientY;
  const layer = document.createElement("div");
  layer.className = "kh-gem-spend-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  const gems: HTMLImageElement[] = [];
  for (let i = 0; i < count; i++) {
    const gem = document.createElement("img");
    gem.src = spendGemUrl;
    gem.alt = "";
    gem.className = "kh-gem-spend";
    gem.style.left = `${startX}px`;
    gem.style.top = `${startY}px`;
    const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.7;
    const pop = 28 + Math.random() * 42;
    gem.style.setProperty("--pop-x", `${Math.cos(angle) * pop}px`);
    gem.style.setProperty("--pop-y", `${Math.sin(angle) * pop - 18}px`);
    gem.style.setProperty("--to-x", `${clientX - startX}px`);
    gem.style.setProperty("--to-y", `${clientY - startY}px`);
    gem.style.setProperty("--delay", `${i * 28}ms`);
    gem.style.setProperty("--spin", `${(Math.random() * 280 - 140).toFixed(0)}deg`);
    layer.appendChild(gem);
    gems.push(gem);
  }

  window.setTimeout(() => {
    layer.remove();
  }, 900 + count * 28);
};
