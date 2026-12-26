import { battleHudPosition } from "./components/battleHudPosition";
import * as THREE from "three";

/** Crimson plate with a gold lip, sized to the line so monument names stay readable. */
const paintIntentPlate = (labelText: string) => {
  const canvas = document.createElement("canvas");
  const text = labelText.replace(/\s+/g, " ").trim();
  const measure = canvas.getContext("2d");
  if (!measure) return canvas;
  measure.font = "800 42px Arial, sans-serif";
  const width = Math.min(720, Math.ceil(measure.measureText(text).width) + 48);
  const height = 84;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const plate = (x: number, y: number, w: number, h: number, r: number) => {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  };
  plate(2, 6, width - 4, height - 12, 18);
  context.fillStyle = "#3a1422";
  context.fill();
  plate(2, 2, width - 4, height - 12, 18);
  context.fillStyle = "#ffe59b";
  context.fill();
  plate(10, 10, width - 20, height - 30, 14);
  const fill = context.createLinearGradient(0, 10, 0, height - 16);
  fill.addColorStop(0, "#c45462");
  fill.addColorStop(0.5, "#8f3044");
  fill.addColorStop(1, "#5c1a2e");
  context.fillStyle = fill;
  context.fill();
  context.fillStyle = "rgba(255,245,186,.35)";
  context.fillRect(18, 14, width - 36, 3);

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fff6d4";
  context.shadowColor = "#3a1020";
  context.shadowOffsetY = 2;
  context.shadowBlur = 0;
  const maxWidth = width - 48;
  let size = 42;
  let shown = text;
  for (; size >= 26; size -= 2) {
    context.font = `800 ${size}px Arial, sans-serif`;
    if (context.measureText(shown).width <= maxWidth) break;
  }
  if (context.measureText(shown).width > maxWidth) {
    while (shown.length > 1 && context.measureText(`${shown}…`).width > maxWidth) {
      shown = shown.slice(0, -1);
    }
    shown = `${shown.trimEnd()}…`;
  }
  context.fillText(shown, width / 2, (height - 8) / 2 + 2);
  return canvas;
};

/**
 * Ruby's next-target telegraph: crimson dashed arc + hollow ring.
 * Distinct from the player's gold forecast field.
 */
export const createIntentField = (scene: THREE.Scene, host?: HTMLElement) => {
  const group = new THREE.Group();
  group.name = "ruby-intent-telegraph";
  scene.add(group);
  type IntentTone = "next" | "future";
  // Retain each arc's shader and GPU buffers between turns.
  function createArc(tone: IntentTone) {
    const style =
      tone === "future"
        ? {
            color: 0xffb1ba,
            opacity: 0.52,
            dashSize: 0.7,
            gapSize: 0.65,
            ringInner: 3.05,
            ringOuter: 3.32,
          }
        : {
            color: 0xff6b7a,
            opacity: 0.78,
            dashSize: 0.9,
            gapSize: 0.55,
            ringInner: 3.5,
            ringOuter: 3.85,
          };
    const line = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineDashedMaterial({
        color: style.color,
        dashSize: style.dashSize,
        gapSize: style.gapSize,
        transparent: true,
        opacity: style.opacity,
        depthWrite: false,
      }),
    );

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(style.ringInner, style.ringOuter, 48),
      new THREE.MeshBasicMaterial({
        color: style.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: tone === "future" ? 0.6 : 0.85,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;

    const scout = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 0.9, 5),
      new THREE.MeshBasicMaterial({ color: style.color }),
    );
    scout.rotation.x = Math.PI / 2;

    const label = new THREE.Sprite(new THREE.SpriteMaterial({
      transparent: true, depthTest: false, depthWrite: false,
    }));
    label.renderOrder = 40;
    group.add(line, ring, scout, label);
    return { tone, line, ring, scout, label, text: "", curve: new THREE.QuadraticBezierCurve3() };
  }

  type Arc = ReturnType<typeof createArc>;
  const projected = new THREE.Vector3();
  const paths: Arc[] = [];
  const idle: Record<IntentTone, Arc[]> = { next: [], future: [] };
  const clear = () => {
    for (const arc of paths) {
      arc.line.visible = arc.ring.visible = arc.scout.visible = arc.label.visible = false;
      idle[arc.tone].push(arc);
    }
    paths.length = 0;
    group.visible = false;
  };

  return {
    clear,
    get active() { return paths.length > 0; },
    set(
      source: THREE.Object3D,
      target: THREE.Object3D,
      labelText: string,
      options?: { tone?: IntentTone },
    ) {
      const tone = options?.tone === "future" ? "future" : "next";
      if (tone === "next") clear();
      const start = source.getWorldPosition(new THREE.Vector3());
      const end = target.getWorldPosition(new THREE.Vector3());
      start.y += 1.35;
      end.y += 1.35;
      const middle = start.clone().lerp(end, 0.5);
      middle.y += Math.min(14, start.distanceTo(end) * 0.22);
      const curve = new THREE.QuadraticBezierCurve3(start, middle, end);
      const arc = idle[tone].pop() ?? createArc(tone);
      const { line, ring, label, scout } = arc;
      arc.curve = curve;
      const points = curve.getPoints(48);
      line.geometry.setFromPoints(points);
      line.geometry.computeBoundingSphere();
      const distances = line.geometry.getAttribute("lineDistance");
      if (!distances) line.computeLineDistances();
      else {
        let length = 0;
        for (let i = 1; i < points.length; i++) {
          length += points[i].distanceTo(points[i - 1]);
          distances.setX(i, length);
        }
        distances.needsUpdate = true;
      }
      ring.position.copy(end);
      ring.position.y -= 1;
      if (!label.material.map || arc.text !== labelText) {
        label.material.map?.dispose();
        label.material.map = new THREE.CanvasTexture(paintIntentPlate(labelText));
        label.material.map.colorSpace = THREE.SRGBColorSpace;
        arc.text = labelText;
      }
      label.position.copy(ring.position);
      label.scale.set(0, 0, 1);
      line.visible = ring.visible = scout.visible = label.visible = true;
      paths.push(arc);
      group.visible = true;
    },
    update(time: number, visible: boolean, reducedMotion = false, worldUnitsPerPixel = 0.04, camera?: THREE.Camera, chatInset = 0, badges: DOMRect[] = []) {
      if (!paths.length) {
        group.visible = false;
        return;
      }
      group.visible = visible;
      if (!visible) return;
      const labelScale = worldUnitsPerPixel;
      const rect = host?.getBoundingClientRect();
      const choosing = host?.parentElement?.hasAttribute("data-convoy-choice");
      paths.forEach((path, index) => {
        const drift = reducedMotion
          ? 0.55
          : path.tone === "future"
            ? (0.12 + (time * 0.22 + index * 0.25)) % 1
            : (time * 0.28 + index * 0.12) % 1;
        path.curve.getPoint(drift, path.scout.position);
        // Draw at 3x resolution; size in CSS pixels, independent of map zoom.
        const canvas = path.label.material.map!.image as HTMLCanvasElement;
        // Place the warning inward, clear of the target's troop badge.
        if (camera instanceof THREE.OrthographicCamera) {
          const anchor = path.label.position.copy(path.ring.position);
          projected.copy(anchor).project(camera);
          const width = (camera.right - camera.left) / (camera.zoom * labelScale);
          const height = (camera.top - camera.bottom) / (camera.zoom * labelScale);
          const x = (1 + projected.x) * width / 2;
          const y = (1 - projected.y) * height / 2;
          const inset = canvas.width / 6 + 6;
          // Keep the warning attached to an on-screen site, clear of the top controls.
          path.label.visible = !(choosing && path.tone === "future") && x >= 0 && x <= width && y >= 0 && y <= height;
          const short = height <= 450;
          const shift = THREE.MathUtils.clamp(x, inset, Math.max(inset, width - inset - (short ? chatInset : 0))) - x;
          // Anchor to the ring in screen pixels so zoom cannot lift the warning over another site.
          let lift = y > height - 64 ? 48 : -40;
          let offset = shift;
          if (path.label.visible && host && rect) {
            const half = canvas.height / 6 + 3;
            const point = battleHudPosition(host, rect, x + shift, y - lift, inset, half, undefined, badges, true);
            offset = point.left - x;
            lift = y - point.top;
            badges.push(new DOMRect(rect.left + point.left - inset, rect.top + point.top - half, 2 * inset, 2 * half));
          }
          anchor.addScaledVector(projected.setFromMatrixColumn(camera.matrixWorld, 0), offset * labelScale);
          anchor.addScaledVector(projected.setFromMatrixColumn(camera.matrixWorld, 1), lift * labelScale);
        }
        path.label.scale.set(
          canvas.width / 3 * labelScale,
          canvas.height / 3 * labelScale,
          1,
        );
        path.ring.scale.setScalar(
          reducedMotion
            ? 1
            : 1 +
                Math.sin(
                  time * (path.tone === "future" ? 1.8 : 2.4) + index,
                ) *
                  0.06,
        );
      });
    },
    dispose() {
      clear();
      for (const arc of [...idle.next, ...idle.future]) {
        // Three sprites share geometry with every other sprite in the scene.
        arc.label.material.map?.dispose();
        arc.label.material.dispose();
        for (const part of [arc.line, arc.ring, arc.scout]) {
          part.geometry.dispose();
          part.material.dispose();
        }
      }
      group.clear();
      scene.remove(group);
    },
  };
};
