import * as THREE from "three";
import { loadMapModel } from "./components/map-model";

/**
 * Fiery winged western dragon for conjure strikes.
 * Primary mesh: public/models/fiery-dragon.glb — hard-edged lofted hull body,
 * convex-hull skull/jaw, scalloped bat-wing membranes, ribbed ivory horns.
 * Built by scripts/build-fiery-dragon.mjs (node). Faces +Z; groups are
 * "body", "head", "wings" → "wingR"/"wingL" (userData.flapSide ±1).
 */

type DragonFlight = {
  root: THREE.Group;
  update: (dt: number) => boolean;
};

type DragonKind = "winged" | "chinese";

/** One draw per burst. Age controls trajectory, size and heat independent of frame rate. */
const spawnFireBurst = (parent: THREE.Object3D, at: THREE.Vector3) => {
  const geo = new THREE.SphereGeometry(1, 8, 6);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const group = new THREE.InstancedMesh(geo, mat, 28);
  group.position.copy(at);
  group.frustumCulled = false;
  parent.add(group);
  const sparks = Array.from({length:group.count}, (_,i) => ({
    color: new THREE.Color(i%3===0 ? 0xfff0a0 : i%2===0 ? 0xff6a1a : 0xe23b2a),
    scale: .12 + Math.random() * .28,
    origin: new THREE.Vector3((Math.random()-.5)*.6, .4+Math.random()*.8, (Math.random()-.5)*.6),
    velocity: new THREE.Vector3((Math.random()-.5)*4.5, 2.2+Math.random()*4.5, (Math.random()-.5)*4.5),
    maxLife: .45 + Math.random()*.55,
  }));
  const particle = new THREE.Object3D();
  const heat = new THREE.Color();
  let age = 0;
  const update = (dt:number) => {
    age += dt;
    let count = 0;
    for (const spark of sparks) {
      if (age >= spark.maxLife) continue;
      const remaining = 1 - age/spark.maxLife;
      particle.position.copy(spark.origin).addScaledVector(spark.velocity,age);
      particle.position.y -= 4.5*age*age;
      particle.scale.setScalar(spark.scale*Math.sqrt(remaining));
      particle.updateMatrix();
      group.setMatrixAt(count,particle.matrix);
      group.setColorAt(count++,heat.copy(spark.color).multiplyScalar(remaining));
    }
    group.count = count;
    if (!count) {
      parent.remove(group);
      group.dispose();
      geo.dispose();
      mat.dispose();
      return false;
    }
    group.instanceMatrix.needsUpdate = true;
    group.instanceColor!.needsUpdate = true;
    return true;
  };
  update(0);
  return {group,update};
};

const mesh = (
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
) => {
  const part = new THREE.Mesh(geo, material);
  part.position.set(x, y, z);
  part.scale.set(sx, sy, sz);
  part.castShadow = true;
  part.receiveShadow = true;
  return part;
};

// Bump when the GLB changes so a warm CDN / tab doesn't keep the old mesh.
const WINGED_URL = "models/fiery-dragon.glb?v=ember3";
let wingedTemplate: THREE.Group | null = null;
let wingedLoad: Promise<THREE.Group | null> | null = null;
let wingedLoadWarned = false;

type DragonPose = "fly" | "strike" | "leave";

// Match and site fix the lineage through warning, impact and replay.
const lineages = [
  {name:"Ember", beat:1, orbit:.56, bank:.28, lift:3, arc:6.5, hide:0x88251d, web:0xf28b3c, shade:0x401720},
  {name:"Rime", beat:.78, orbit:.46, bank:.19, lift:4.6, arc:-9, hide:0x4685b4, web:0xa4ecff, shade:0x182844},
  {name:"Verdigris", beat:1.18, orbit:.68, bank:.42, lift:2.2, arc:4, hide:0x19856d, web:0x76edaf, shade:0x0d3636},
  {name:"Crown", beat:.89, orbit:.52, bank:.35, lift:3.9, arc:-5, hide:0x90532a, web:0xffdc69, shade:0x492733},
];
const variants = new Map<number, THREE.Group>();
const lineageIndex = (key:string) => {
  let hash = 0;
  for (const ch of key) hash = Math.imul(hash, 31) + ch.charCodeAt(0);
  return (hash >>> 0) % lineages.length;
};

// Remap baked scale and vein highlights once per lineage, preserving their relief.
function tintDragon(root:THREE.Group, index:number) {
  const palette = lineages[index];
  const color = new THREE.Color();
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const name = mesh.material.name;
    if (name === "hideDark") {
      mesh.material = mesh.material.clone();
      mesh.material.color.setHex(palette.shade);
      return;
    }
    if (name !== "hide" && name !== "membrane") return;
    const web = name === "membrane";
    const bright = new THREE.Color(web ? palette.web : palette.hide);
    const dark = new THREE.Color(palette.shade);
    mesh.material = mesh.material.clone();
    mesh.material.emissive.copy(bright).multiplyScalar(web ? .08 : .025);
    mesh.geometry = mesh.geometry.clone();
    const colors = mesh.geometry.getAttribute("color");
    for (let i=0;i<colors.count;i++) {
      const strength = colors.getX(i);
      color.copy(dark).lerp(bright, Math.min(1,strength * (web ? 1.2 : 3)));
      color.multiplyScalar(.55 + .65 * strength);
      colors.setXYZ(i,color.r,color.g,color.b);
    }
  });
}

const tagWingedClone = (root: THREE.Group) => {
  root.name = "winged-dragon";
  root.userData.kind = "winged" satisfies DragonKind;
  const wings = root.getObjectByName("wings") as THREE.Group | undefined;
  const body = root.getObjectByName("body") as THREE.Group | undefined;
  const head = root.getObjectByName("head") as THREE.Group | undefined;
  const legs = root.getObjectByName("legs") as THREE.Group | undefined;
  root.userData.wings = wings;
  root.userData.body = body;
  root.userData.head = head;
  root.userData.jaw = head?.getObjectByName("jaw");
  root.userData.legs = legs;
  wings?.children.forEach((wing) => {
    if (wing.userData.flapSide === undefined) {
      wing.userData.flapSide = wing.position.x >= 0 ? 1 : -1;
    }
  });
  legs?.children.forEach((leg) => {
    if (leg.userData.legKind === undefined) {
      leg.userData.legKind = /hind/i.test(leg.name) ? "hind" : "fore";
    }
    if (leg.userData.legSide === undefined) {
      leg.userData.legSide = /L$/.test(leg.name) || leg.position.x < 0 ? -1 : 1;
    }
  });
  root.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh) return;
    const meshNode = node as THREE.Mesh;
    meshNode.castShadow = true;
    meshNode.receiveShadow = true;
  });
  return root;
};

/** Load the faceted GLB once; clones are used per strike. */
export const ensureWingedDragon = (): Promise<THREE.Group | null> => {
  if (wingedTemplate) return Promise.resolve(wingedTemplate);
  if (wingedLoad) return wingedLoad;
  wingedLoad = loadMapModel(WINGED_URL).then(({ scene }) => {
    // Share GPU buffers. Only the pose and morph weights belong to each clone.
    scene.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh)) return;
      const tail = mesh.parent?.name === "body";
      if (!tail && mesh.parent?.parent?.name !== "wings") return;
      const geometry = mesh.geometry;
      const base = geometry.getAttribute("position");
      const flex = base.clone();
      for (let i = 0; i < base.count; i++) {
        if (tail) {
          const weight = THREE.MathUtils.smoothstep(-base.getZ(i), 1, 4.4);
          flex.setXYZ(i, weight, .32 * weight, 0);
        } else {
          const x = Math.abs(base.getX(i));
          const tip = THREE.MathUtils.smoothstep(x, 2.33, 6);
          const edge = Math.min(0, base.getZ(i)) * THREE.MathUtils.smoothstep(x, 0, 2.33);
          flex.setXYZ(i, 0, -.9 * tip + .19 * edge, -.35 * tip);
        }
      }
      geometry.morphTargetsRelative = true;
      geometry.morphAttributes.position = [flex];
      mesh.updateMorphTargets();
    });
    wingedTemplate = scene;
    return wingedTemplate;
  }).catch(error => {
    wingedLoad = null;
    if (!wingedLoadWarned) {
      wingedLoadWarned = true;
      console.warn("[dragon] failed to load fiery-dragon.glb", error);
    }
    return null;
  });
  return wingedLoad;
};

/** Clone the loaded winged asset (call after ensureWingedDragon). */
export const buildWingedDragon = (key = ""): THREE.Group => {
  if (!wingedTemplate) {
    const empty = new THREE.Group();
    empty.name = "winged-dragon-missing";
    empty.userData.kind = "winged";
    return empty;
  }
  const index = lineageIndex(key);
  let template = variants.get(index);
  if (!template) {
    template = index ? wingedTemplate.clone(true) : wingedTemplate;
    if (index) tintDragon(template, index);
    variants.set(index, template);
  }
  const root = tagWingedClone(template.clone(true));
  root.userData.lineage = lineages[index].name;
  root.userData.beat = lineages[index].beat;
  return root;
};

// WebGL can block for a second linking morph texture shaders. Apply the same
// relative offsets to private position buffers there. WebGPU keeps shared rigs.
function softwareFlex(root:THREE.Group) {
  const parts: {geometry:THREE.BufferGeometry; update:()=>void}[] = [];
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const offset = mesh.geometry.morphAttributes.position?.[0];
    if (!offset) return;
    const base = mesh.geometry.getAttribute("position");
    const geometry = mesh.geometry = mesh.geometry.clone();
    geometry.morphAttributes = {};
    const position = geometry.getAttribute("position");
    position.setUsage(THREE.DynamicDrawUsage);
    parts.push({geometry,update(){
      const weight = mesh.morphTargetInfluences![0];
      for (let i=0;i<position.array.length;i++) {
        position.array[i] = base.array[i] + weight * offset.array[i];
      }
      position.needsUpdate = true;
    }});
  });
  return {
    update(){ for(const part of parts) part.update(); },
    dispose(){ for(const part of parts) part.geometry.dispose(); },
  };
}

export function dragonPatrol(key = "", cpuFlex = false) {
  if (!wingedTemplate) return;
  const root = buildWingedDragon(key);
  const flex = cpuFlex ? softwareFlex(root) : undefined;
  root.scale.setScalar(1.27);
  root.traverse(node => { if (node instanceof THREE.Mesh) node.raycast = () => {}; });
  return {
    root,
    profile: lineages[lineageIndex(key)],
    fly(time:number) { animateDragon(root, time * .78); flex?.update(); },
    dispose(){ flex?.dispose(); },
  };
}

/** Legacy long Chinese parade dragon (Dragon Lab "Previous"). */
export const buildChineseDragon = (): THREE.Group => {
  const root = new THREE.Group();
  root.name = "chinese-dragon";
  root.userData.kind = "chinese" satisfies DragonKind;

  const flat = (color: number, emissive = 0x000000) =>
    new THREE.MeshStandardMaterial({
      color,
      emissive,
      roughness: 0.78,
      metalness: 0.12,
      flatShading: true,
    });
  const scarlet = flat(0xc41e1e, 0x4a0808);
  const scarletDark = flat(0x8b1212, 0x2a0404);
  const gold = flat(0xffd24a, 0x6a3a00);
  const cream = flat(0xffe8c0);
  const ember = flat(0xff6a1a, 0xff3a00);
  const flame = flat(0xfff0a0, 0xffaa22);
  const ink = flat(0x0a0a0a);
  const fang = flat(0xf5f0e6);

  const body = new THREE.Group();
  body.name = "body";
  root.add(body);
  const segmentCount = 14;
  const bodyGeo = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < segmentCount; i++) {
    const t = i / (segmentCount - 1);
    const radius = THREE.MathUtils.lerp(0.78, 0.3, t);
    const seg = mesh(
      bodyGeo,
      i % 2 === 0 ? scarlet : scarletDark,
      0,
      0,
      -i * 0.95,
      radius * 1.2,
      radius * 0.95,
      radius * 1.1,
    );
    seg.userData.segmentIndex = i;
    body.add(seg);
    if (i < segmentCount - 2) {
      const spike = mesh(new THREE.ConeGeometry(0.2, 0.65, 5), gold, 0, radius * 1.05, -i * 0.95);
      spike.userData.segmentIndex = i;
      body.add(spike);
    }
  }
  for (let i = 1; i < segmentCount - 1; i += 2) {
    const belly = mesh(new THREE.BoxGeometry(0.6, 0.2, 0.75), cream, 0, -0.4, -i * 0.95);
    belly.userData.segmentIndex = i;
    body.add(belly);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.7, 1.35);
  head.scale.setScalar(1.35);
  root.add(head);
  head.add(mesh(new THREE.SphereGeometry(1.05, 10, 8), scarlet, 0, 0.2, 0.1, 1.25, 1.0, 1.15));
  head.add(mesh(new THREE.BoxGeometry(1.35, 0.7, 1.2), scarletDark, 0, -0.1, 0.55));
  head.add(mesh(new THREE.BoxGeometry(0.55, 0.28, 0.4), scarletDark, 0.45, 0.55, 0.55));
  head.add(mesh(new THREE.BoxGeometry(0.55, 0.28, 0.4), scarletDark, -0.45, 0.55, 0.55));
  head.add(mesh(new THREE.BoxGeometry(0.95, 0.5, 1.15), cream, 0, -0.05, 1.2));
  head.add(mesh(new THREE.BoxGeometry(0.9, 0.35, 0.85), scarletDark, 0, -0.55, 1.05));
  head.add(mesh(new THREE.BoxGeometry(0.75, 0.18, 0.55), ember, 0, -0.38, 1.15));
  for (const sx of [-0.28, 0.28, -0.12, 0.12]) {
    const tooth = mesh(new THREE.ConeGeometry(0.08, 0.35, 4), fang, sx, -0.22, 1.45);
    tooth.rotation.x = Math.PI;
    head.add(tooth);
  }
  head.add(mesh(new THREE.SphereGeometry(0.22, 7, 6), flame, 0.48, 0.42, 0.7));
  head.add(mesh(new THREE.SphereGeometry(0.22, 7, 6), flame, -0.48, 0.42, 0.7));
  head.add(mesh(new THREE.SphereGeometry(0.1, 5, 4), ink, 0.55, 0.45, 0.88));
  head.add(mesh(new THREE.SphereGeometry(0.1, 5, 4), ink, -0.55, 0.45, 0.88));
  const antlerL = mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.25, 5), gold, 0.45, 1.2, 0.0);
  antlerL.rotation.z = 0.4;
  antlerL.rotation.x = -0.3;
  head.add(antlerL);
  const antlerR = mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.25, 5), gold, -0.45, 1.2, 0.0);
  antlerR.rotation.z = -0.4;
  antlerR.rotation.x = -0.3;
  head.add(antlerR);

  const wings = new THREE.Group();
  wings.name = "wings";
  root.add(wings);
  const membrane = flat(0xff4a12, 0xff2200);
  membrane.side = THREE.DoubleSide;
  membrane.transparent = true;
  membrane.opacity = 0.92;
  const bone = flat(0xffcc44, 0x5a2800);
  const makeWing = (side: 1 | -1) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.4, 0.4, -1.0);
    wing.userData.flapSide = side;
    const arm = mesh(new THREE.CylinderGeometry(0.09, 0.14, 2.6, 5), bone, side * 1.2, 0.2, 0);
    arm.rotation.z = (side * Math.PI) / 2.15;
    wing.add(arm);
    const sail = mesh(new THREE.PlaneGeometry(4.0, 2.7, 1, 1), membrane, side * 2.0, 0.0, -0.6);
    sail.rotation.z = side * 0.55;
    sail.rotation.x = -0.35;
    wing.add(sail);
    wings.add(wing);
  };
  makeWing(1);
  makeWing(-1);

  root.userData.body = body;
  root.userData.wings = wings;
  root.userData.segmentCount = segmentCount;
  return root;
};

const animateDragon = (
  root: THREE.Group,
  phase: number,
  pose: DragonPose = "fly",
) => {
  const wings = root.userData.wings as THREE.Group | undefined;
  if (root.userData.kind === "winged") {
    const beat = phase * 6.6 * root.userData.beat;
    const drive = pose === "fly" ? .64 + .36 * Math.cos(phase * 1.5) : 1;
    const bob = -.08 * Math.sin(beat) * drive;
    const body = root.userData.body as THREE.Group | undefined;
    if (body) {
      if (body.userData.baseY === undefined) body.userData.baseY = body.position.y;
      body.position.y = (body.userData.baseY as number) + bob;
      const sway = .65 * Math.sin(beat * .5);
      for (const mesh of body.children) {
        const weights = (mesh as THREE.Mesh).morphTargetInfluences;
        if (weights) weights[0] = sway;
      }
    }
    const head = root.userData.head as THREE.Group | undefined;
    if (head) {
      if (head.userData.baseY === undefined) head.userData.baseY = head.position.y;
      head.position.y = (head.userData.baseY as number) + bob * 0.6;
      head.rotation.x = pose === "fly" ? .21 + .09 * Math.sin(phase * 1.9) : .14;
      head.rotation.y = pose === "fly" ? .14 * Math.sin(phase * 1.35) : 0;
      const jaw = root.userData.jaw as THREE.Group | undefined;
      if (jaw) jaw.rotation.x = pose === "strike" ? .64 + .11 * Math.sin(phase * 13) : .28 + .055 * Math.sin(phase * 3);
    }
    if (wings) {
      const flap = pose === "strike" ? .42 : Math.sin(beat) * .55 * drive;
      // On the upstroke the fingertips and trailing edge lag behind the wrist.
      const flex = pose === "strike" ? .35 : Math.cos(beat) * .85 * drive;
      for (const wing of wings.children) {
        const side = (wing.userData.flapSide as number) || 1;
        wing.rotation.z = side * (flap - .11);
        wing.rotation.x = -.12 + Math.abs(flap) * .22;
        for (const mesh of wing.children) {
          const weights = (mesh as THREE.Mesh).morphTargetInfluences;
          if (weights) weights[0] = flex;
        }
      }
    }
    // Legs: rake forward on the hit, trail back on the climb-out, pedal in flight.
    const legs = (root.userData.legs as THREE.Group | undefined)
      ?? (root.getObjectByName("legs") as THREE.Group | undefined);
    legs?.children.forEach((leg) => {
      if (leg.userData.baseRx === undefined) {
        leg.userData.baseRx = leg.rotation.x;
        leg.userData.baseRz = leg.rotation.z;
      }
      const baseRx = leg.userData.baseRx as number;
      const baseRz = leg.userData.baseRz as number;
      const kind = (leg.userData.legKind as string) || "fore";
      const side = (leg.userData.legSide as number) || 1;
      const fore = kind === "fore";
      if (pose === "strike") {
        // Reach / rake claws toward the monument (+Z).
        leg.rotation.x = baseRx + (fore ? -0.85 : -0.45);
        leg.rotation.z = baseRz + side * (fore ? 0.22 : 0.12);
      } else if (pose === "leave") {
        // Tuck and trail as it climbs away.
        leg.rotation.x = baseRx + (fore ? 0.55 : 0.85);
        leg.rotation.z = baseRz + side * 0.06;
      } else {
        const pedal =
          Math.sin(phase * 5.8 + (fore ? 0 : Math.PI) + side * 0.5) *
          (fore ? 0.28 : 0.22);
        leg.rotation.x = baseRx + pedal;
        leg.rotation.z = baseRz + side * 0.04;
      }
    });
    return;
  }

  const body = root.userData.body as THREE.Group | undefined;
  if (!body) return;
  body.children.forEach((child) => {
    const i = child.userData.segmentIndex as number | undefined;
    if (i === undefined) return;
    if (child.userData.baseY === undefined) child.userData.baseY = child.position.y;
    if (child.userData.baseX === undefined) child.userData.baseX = child.position.x;
    const wave = Math.sin(phase * 4.2 - i * 0.55) * 0.38;
    const bob = Math.sin(phase * 3.1 - i * 0.4) * 0.18;
    child.position.x = (child.userData.baseX as number) + wave;
    child.position.y = (child.userData.baseY as number) + bob;
  });
  if (!wings) return;
  const flap = Math.sin(phase * 9.5) * 0.55;
  wings.children.forEach((wing) => {
    const side = (wing.userData.flapSide as number) || 1;
    wing.rotation.z = side * (0.15 + flap);
    wing.rotation.x = -0.2 + Math.abs(flap) * 0.25;
  });
};

/**
 * Spawn a dragon that flies from `from` toward `to`, strikes, then leaves.
 * Default is the fiery winged western model.
 */
export const playDragonStrike = async (
  parent: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
  onHit?: () => void,
  kind: DragonKind = "winged",
  key = "",
  cpuFlex = false,
): Promise<DragonFlight | null> => {
  if (kind === "winged") await ensureWingedDragon();
  const root = kind === "chinese" ? buildChineseDragon() : buildWingedDragon(key);
  if (kind === "winged" && root.name === "winged-dragon-missing") return null;
  const flex = cpuFlex && kind === "winged" ? softwareFlex(root) : undefined;
  root.scale.setScalar(kind === "winged" ? 1.2 : 1.25);
  // Keep one pipeline through both fades. Changing depthWrite mid-flight stalls WebGPU.
  const surfaces = new Map<THREE.Material,THREE.Material>();
  const own = (source:THREE.Material) => {
    let material = surfaces.get(source);
    if (!material) {
      material = source.clone();
      material.transparent = true;
      surfaces.set(source,material);
    }
    return material;
  };
  root.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.material = Array.isArray(node.material) ? node.material.map(own) : own(node.material);
    }
  });
  parent.add(root);

  // Rise out of the raiser's keep, arc in, then climb into the sky and fade.
  const runway = new THREE.Vector3().subVectors(from, to);
  if (runway.lengthSq() < 0.01) runway.set(0, 0, 12);
  else runway.setLength(14);
  const start = from.clone().add(runway);
  start.y = 2.4;
  const climb = from.clone();
  climb.y = 7.5;
  const end = to.clone();
  end.y += 4.0;
  const mid = climb.clone().lerp(end, 0.45);
  mid.y = Math.max(mid.y, 12);
  const side = new THREE.Vector3().subVectors(end, climb);
  const lateral = new THREE.Vector3(-side.z, 0, side.x);
  if (lateral.lengthSq() > 0.01) {
    lateral.normalize().multiplyScalar(lineages[lineageIndex(key)].arc);
    mid.add(lateral);
  }
  const escape = end.clone().add(
    new THREE.Vector3().subVectors(end, from).setLength(18),
  );
  escape.y = 28;

  root.position.copy(start);
  root.visible = true;
  const facePoint = (point: THREE.Vector3, bank = 0, extraPitch = 0) => {
    if (root.position.distanceToSquared(point) < 0.0001) return;
    root.lookAt(point);
    root.rotateX(extraPitch);
    root.rotateZ(bank);
  };
  facePoint(climb, 0, 0.1);

  // Keep a horizontal heading at impact. Looking at the point directly below flips the skull.
  const heading = end.clone().sub(mid).setY(0);
  if (heading.lengthSq() < .001) heading.set(0,0,1);
  const aim = new THREE.Vector3();
  const departure = new THREE.Quaternion();
  let lastOpacity = -1;
  const setOpacity = (opacity: number) => {
    if (lastOpacity === opacity) return;
    lastOpacity = opacity;
    for (const material of surfaces.values()) material.opacity = opacity;
  };
  setOpacity(1);

  let elapsed = 0;
  let hit = false;
  let secondBurst = false;
  let done = false;
  const liftoff = 0.85;
  const approach = 2.35;
  const strikeHold = 0.85;
  const exit = 3.4;
  const fires: { update: (dt: number) => boolean }[] = [];

  const update = (dt: number) => {
    if (done) return false;
    elapsed += dt;
    for (let i = fires.length - 1; i >= 0; i--) {
      if (!fires[i].update(dt)) fires.splice(i, 1);
    }

    if (elapsed < liftoff) {
      animateDragon(root, elapsed, "fly");
      const t = elapsed / liftoff;
      const ease = t * t * (3 - 2 * t);
      root.position.copy(start.clone().lerp(climb, ease));
      setOpacity(0.35 + ease * 0.65);
      facePoint(end, Math.sin(ease * Math.PI) * 0.2, 0.12);
      return true;
    }

    if (elapsed < liftoff + approach) {
      animateDragon(root, elapsed, "fly");
      const t = (elapsed - liftoff) / approach;
      const ease = t * t * (3 - 2 * t);
      const a = climb.clone().lerp(mid, ease);
      const b = mid.clone().lerp(end, ease);
      root.position.copy(a.lerp(b, ease));
      setOpacity(1);
      const dive = 0.08 + ease * 0.5;
      const bank = Math.sin(ease * Math.PI) * 0.34;
      facePoint(aim.copy(end).setY(root.position.y).addScaledVector(heading, .01), bank, dive);
      return true;
    }

    if (!hit) {
      hit = true;
      root.position.copy(end);
      facePoint(aim.copy(end).add(heading), 0, 0.75);
      fires.push(spawnFireBurst(parent, end.clone().setY(end.y - 0.4)));
      onHit?.();
    }

    if (elapsed < liftoff + approach + strikeHold) {
      animateDragon(root, elapsed, "strike");
      const bite = (elapsed - liftoff - approach) / strikeHold;
      root.position.y = end.y + Math.sin(bite * Math.PI) * 0.35;
      facePoint(aim.copy(root.position).add(heading), 0, 0.58 + .22 * Math.sin(bite * Math.PI));
      departure.copy(root.quaternion);
      if (!secondBurst && bite > 0.35) {
        secondBurst = true;
        fires.push(spawnFireBurst(parent, end.clone().setY(end.y + 0.2)));
      }
      return true;
    }

    const exitT = (elapsed - liftoff - approach - strikeHold) / exit;
    if (exitT >= 1 && fires.length === 0) {
      done = true;
      root.parent?.remove(root);
      if (kind !== "winged") root.traverse(node => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
      flex?.dispose();
      for (const material of surfaces.values()) material.dispose();
      return false;
    }
    animateDragon(root, elapsed, "leave");
    const ease = 1 - (1 - Math.min(1, exitT)) * (1 - Math.min(1, exitT));
    root.position.copy(end.clone().lerp(escape, ease));
    setOpacity(1 - Math.min(1, exitT) * 0.95);
    // Pull out of the dive along the actual escape route.
    root.lookAt(aim.copy(escape).sub(end).add(root.position));
    root.rotateZ(ease * 0.28);
    root.quaternion.slerp(departure, 1 - THREE.MathUtils.smoothstep(exitT, 0, .19));
    return true;
  };

  return { root, update(dt) {
    const live = update(dt);
    if (live) flex?.update();
    return live;
  } };
};

export const looksLikeDragon = (name: string | undefined) =>
  /\b(dragon|wyrm|wyvern)\b/i.test(name ?? "");

/** Warm the winged GLB so the first strike does not hitch. */
export const preloadDragon = () => {
  void ensureWingedDragon();
};
