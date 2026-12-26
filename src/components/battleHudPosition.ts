// Keep floating map controls close to their sites without covering the HUD.
export function battleHudPosition(host: HTMLElement, rect: DOMRect, menuLeft: number, menuTop: number, halfWidth: number, halfHeight: number, shield?: DOMRect, badges: DOMRect[] = [], avoidSupply = false) {
  const clampLeft = (left: number) => Math.max(halfWidth + 8, Math.min(rect.width - halfWidth - 8, left));
  const clampTop = (top: number) => Math.max(halfHeight + 8, Math.min(rect.height - halfHeight - 8, top));
  const preferred = { left: clampLeft(menuLeft), top: clampTop(menuTop) };
  const obstacles = Array.from(host.closest('.ruby-battle-map')!.querySelectorAll<HTMLElement>(
    '.ruby-top-left,.ruby-top-left-tools,.ruby-surrender-offer,.ruby-top-right,.ruby-top-stack,.battle-resources,.ruby-director-toast,.ruby-chat-stack,.ruby-potion-station,.ruby-guide-card,.field-help,.field-ranks,.ruby-order-status' + (avoidSupply ? ',.ruby-supply-marker' : ''),
  )).map(element => element.getBoundingClientRect()).filter(bounds => bounds.width > 0 && bounds.height > 0);
  if (shield) obstacles.push(shield);
  const controls = obstacles.length;
  obstacles.push(...badges);
  const overlap = (candidate: typeof preferred) => obstacles.reduce((area, bounds) => area +
    Math.max(0, Math.min(candidate.left + halfWidth, bounds.right - rect.left) - Math.max(candidate.left - halfWidth, bounds.left - rect.left)) *
    Math.max(0, Math.min(candidate.top + halfHeight, bounds.bottom - rect.top) - Math.max(candidate.top - halfHeight, bounds.top - rect.top)), 0);
  let best = preferred;
  let area = overlap(preferred);
  let distance = 0;
  if (area > 0) {
    const lefts = [preferred.left, clampLeft(0), clampLeft(rect.width), ...obstacles.flatMap(bounds => [
      clampLeft(bounds.left - rect.left - halfWidth - 8),
      clampLeft(bounds.right - rect.left + halfWidth + 8),
    ])];
    const tops = [preferred.top, clampTop(0), clampTop(rect.height), ...obstacles.flatMap(bounds => [
      clampTop(bounds.top - rect.top - halfHeight - 8),
      clampTop(bounds.bottom - rect.top + halfHeight + 8),
    ])];
    // Only cross the HUD edges. Try each badge edge on its own axis to
    // avoid a grid search over every pair of troop counts on every frame.
    const uniqueTops = new Set(tops.slice(0, 3 + 2 * controls));
    for (const top of tops.slice(3 + 2 * controls)) {
      const candidate = { left: preferred.left, top };
      const nextArea = overlap(candidate);
      const nextDistance = (top - preferred.top) ** 2;
      if (nextArea < area || (nextArea === area && nextDistance < distance)) {
        best = candidate;
        area = nextArea;
        distance = nextDistance;
      }
    }
    for (const left of new Set(lefts)) for (const top of uniqueTops) {
      const nextDistance = (left - preferred.left) ** 2 + (top - preferred.top) ** 2;
      if (area === 0 && nextDistance >= distance) continue;
      const candidate = { left, top };
      const nextArea = overlap(candidate);
      if (nextArea < area || (nextArea === area && nextDistance < distance)) {
        best = candidate;
        area = nextArea;
        distance = nextDistance;
      }
    }
  }
  return best;
}
