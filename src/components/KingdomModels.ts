import { registerArcherRig } from './ArcherAnimation';
import * as THREE from 'three'
import { archerTroops } from '../../server/troop-rules'
import {
  buildCivCottage,
  buildCivOutpost,
  fillCivCastle,
  civPaletteFor,
  type CivBuildingPalette,
} from './civ-buildings'

type MaterialFactory = (color: number) => THREE.MeshStandardMaterial
type FieldKind = 'home' | 'outpost' | 'castle'

type FieldOwner = 'player' | 'ruby' | 'neutral'

const ownerFill = (owner: FieldOwner) =>
  owner === 'ruby' ? '#9e3048' : owner === 'neutral' ? '#6a6e72' : '#2f6a9c'
const ownerStroke = (owner: FieldOwner) =>
  owner === 'ruby' ? '#ffd0da' : owner === 'neutral' ? '#d4d8dc' : '#d7ebff'

const fieldOwnerOf = (parent: THREE.Object3D): FieldOwner => {
  const owner = parent.userData.owner
  if (owner === 'player' || owner === 'ruby' || owner === 'neutral') return owner
  return 'neutral'
}

/** Full heater shield: wide top, long sides, point at the bottom. */
const drawShield = (
  context: CanvasRenderingContext2D,
  cx: number,
  top: number,
  width: number,
  height: number,
) => {
  const half = width / 2
  const shoulder = top + height * 0.62
  context.beginPath()
  context.moveTo(cx - half, top)
  context.lineTo(cx + half, top)
  context.lineTo(cx + half * 0.92, shoulder)
  context.lineTo(cx, top + height)
  context.lineTo(cx - half * 0.92, shoulder)
  context.closePath()
}

/** One scalloped outline. The inside stays a single solid fill. */
const drawHomeCloud = (
  context: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
) => {
  const petals = 8
  const inner = radius * 0.78
  context.beginPath()
  for (let i = 0; i < petals; i++) {
    const valley = (Math.PI * 2 * i) / petals - Math.PI / 2
    const peak = valley + Math.PI / petals
    const next = valley + (Math.PI * 2) / petals
    const vx = cx + Math.cos(valley) * inner
    const vy = cy + Math.sin(valley) * inner
    const px = cx + Math.cos(peak) * radius
    const py = cy + Math.sin(peak) * radius
    const nx = cx + Math.cos(next) * inner
    const ny = cy + Math.sin(next) * inner
    if (i === 0) context.moveTo(vx, vy)
    context.quadraticCurveTo(px, py, nx, ny)
  }
  context.closePath()
}

const paintLabel = (
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
) => {
  context.font = `900 ${size}px "Baloo 2", "Trebuchet MS", sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.strokeStyle = '#1b2433'
  context.lineWidth = 7
  context.lineJoin = 'round'
  context.strokeText(text, x, y)
  context.fillStyle = '#fff'
  context.fillText(text, x, y)
}

/** Name at the top of the shape, troop count under it. Castles show the count only. */
const paintFieldTroops = (
  owner: FieldOwner,
  kind: FieldKind,
  count: number,
  label = '',
  countText?: string,
  reuse?: HTMLCanvasElement,
  rivalFill?: string,
  stronghold = false,
  archersOnly = false,
  frozen = false,
  warded = false,
) => {
  const canvas = reuse ?? document.createElement('canvas')
  if (!reuse) {
    canvas.width = kind === 'outpost' ? 150 : 180
    canvas.height = kind === 'outpost' ? 210 : 180
  }
  const context = canvas.getContext('2d')
  if (!context) return canvas
  if (reuse) context.clearRect(0, 0, canvas.width, canvas.height)
  const text = (countText ?? String(Math.max(0, Math.floor(count)))).trim() || '0'
  const cx = canvas.width / 2
  const cy = canvas.height / 2
  if (kind === 'outpost') drawShield(context, cx, 10, 124, 188)
  else if (kind === 'home') drawHomeCloud(context, cx, cy, 78)
  else {
    context.beginPath()
    context.arc(cx, cy, 62, 0, Math.PI * 2)
  }
  context.fillStyle = owner === 'ruby' && rivalFill ? rivalFill : ownerFill(owner)
  context.fill()
  if (stronghold) {
    context.strokeStyle = '#412710'
    context.lineWidth = 22
    context.lineJoin = 'round'
    context.stroke()
  }
  context.lineWidth = stronghold ? 13 : 7
  context.strokeStyle = stronghold ? '#ffcb32' : owner === 'ruby' && rivalFill ? '#fff2ca' : ownerStroke(owner)
  context.lineJoin = kind === 'outpost' ? 'miter' : 'round'
  context.stroke()
  // Battlements distinguish a two-point shield even against Marigold’s gold.
  if (stronghold && kind === 'outpost') {
    context.beginPath()
    context.moveTo(12, 4)
    for (const x of [39, 87]) {
      context.lineTo(x, 4)
      context.lineTo(x, 21)
      context.lineTo(x + 24, 21)
      context.lineTo(x + 24, 4)
    }
    context.lineTo(138, 4)
    context.lineTo(138, 33)
    context.lineTo(12, 33)
    context.closePath()
    context.fillStyle = '#ffcf39'
    context.fill()
    context.strokeStyle = '#412710'
    context.lineWidth = 7
    context.stroke()
  }
  const name = label.trim()
  const named = kind !== 'castle' && name.length > 0
  const countSize = text.length > 2 ? 34 : 59
  if (named) paintLabel(context, name, cx, kind === 'outpost' ? (stronghold ? 68 : 58) : 59, Math.min(countSize, 51))
  const y = named ? (kind === 'outpost' ? 126 : 118) : cy
  paintLabel(context, text, archersOnly ? cx - 19 : cx, y, countSize)
  if (archersOnly) {
    // Draw on the existing count texture so zoom and capture need no extra sprites.
    const x = cx + 20
    context.beginPath()
    context.moveTo(x - 17, y + 18)
    context.lineTo(x + 16, y - 19)
    context.lineTo(x - 9, y - 17)
    context.moveTo(x + 16, y - 19)
    context.lineTo(x + 14, y + 6)
    context.strokeStyle = '#172539'
    context.lineWidth = 17
    context.stroke()
    context.strokeStyle = '#ffe078'
    context.lineWidth = 10
    context.stroke()
  }
  if (frozen || warded) {
    context.fillStyle = frozen ? '#b8f5ff' : '#ffda70'
    context.fillRect(cx - 72, canvas.height - 48, 144, 48)
    context.fillStyle = '#092e62'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.font = 'bold 40px system-ui'
    context.fillText(frozen ? '❄ 1 turn' : 'WARD', cx, canvas.height - 24, 138)
  }
  return canvas
}

const fieldKindOf = (parent: THREE.Object3D): FieldKind => {
  const kind = parent.userData.monumentKind
  return kind === 'home' || kind === 'outpost' || kind === 'castle' ? kind : 'outpost'
}

/** Keep the production ring and count above the roof at tactical zoom. */
const troopCenterY = (parent: THREE.Object3D, roofHint: number) => {
  const kind = fieldKindOf(parent)
  if (kind === 'home') return 3.25
  if (kind === 'outpost') return 4.9
  return Math.max(3.2, roofHint * 0.42)
}

const troopScaleFor = (kind: FieldKind) =>
  kind === 'outpost'
    ? { x: 1.5, y: 2.1 }
    : kind === 'home'
      ? { x: 1.85, y: 1.85 }
      : { x: 1.7, y: 1.7 }

const removeFieldBadge = (parent: THREE.Object3D) => {
  const badges: THREE.Sprite[] = []
  parent.traverse(object => {
    if (object instanceof THREE.Sprite && object.userData.fieldBadge) badges.push(object)
  })
  for (const badge of badges) {
    const material = badge.material as THREE.SpriteMaterial
    material.map?.dispose()
    material.dispose()
    badge.parent?.remove(badge)
  }
}

const badgeTexture = (canvas: HTMLCanvasElement) => {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const onlyArchers = (site: THREE.Object3D, troops: number) =>
  troops > 0 && !site.userData.arrowsSpent && archerTroops({ ...site.userData, troops }) === troops

const repaintTroopSprite = (
  parent: THREE.Object3D,
  owner: FieldOwner,
  kind: FieldKind,
  label: string,
  count: number,
  countText?: string,
) => {
  parent.traverse(object => {
    if (!(object instanceof THREE.Sprite) || !object.userData.fieldTroops) return
    const material = object.material as THREE.SpriteMaterial
    const badge = object.userData
    const texture = material.map
    const archersOnly = onlyArchers(parent, count)
    const frozen = parent.userData.frozenFor === owner
    const warded = owner === 'player' && !!parent.userData.potionWard
    if (texture instanceof THREE.CanvasTexture && badge.fieldKind === kind) {
      if (badge.warded === warded && badge.frozen === frozen && badge.archersOnly === archersOnly && badge.troopCount === count && badge.troopCountText === countText &&
          badge.owner === owner && badge.fieldLabel === label && badge.rivalFill === parent.userData.rivalFill && badge.stronghold === !!parent.userData.strongholdRole) return
      paintFieldTroops(owner, kind, count, label, countText, texture.image, parent.userData.rivalFill, !!parent.userData.strongholdRole, archersOnly, frozen, warded)
      texture.needsUpdate = true
    } else {
      // A different monument shape may require different texture dimensions.
      texture?.dispose()
      material.map = badgeTexture(paintFieldTroops(owner, kind, count, label, countText, undefined, parent.userData.rivalFill, !!parent.userData.strongholdRole, archersOnly, frozen, warded))
      material.needsUpdate = true
    }
    badge.warded = warded
    badge.frozen = frozen
    badge.archersOnly = archersOnly
    object.userData.troopCount = Math.max(0, Math.floor(count))
    object.userData.troopCountText = countText
    object.userData.owner = owner
    object.userData.fieldKind = kind
    object.userData.stronghold = !!parent.userData.strongholdRole
    object.userData.rivalFill = parent.userData.rivalFill
    object.userData.fieldLabel = label
  })
}

/** Keep the name inside the troop shape when ownership or naming changes. */
export const setMonumentPill = (
  parent: THREE.Object3D,
  label: string,
  owner: FieldOwner,
) => {
  const kind = fieldKindOf(parent)
  removeFieldBadge(parent)
  if (kind === 'castle') return
  repaintTroopSprite(
    parent,
    owner,
    kind,
    label,
    Number(parent.userData.troops) || 0,
  )
}

export const addTroopCount = (parent: THREE.Object3D, y: number, count = 0) => {
  const owner = fieldOwnerOf(parent)
  const kind = fieldKindOf(parent)
  const label = String(
    parent.userData.displayName ?? parent.userData.monumentId ?? '',
  )
  const troopY = troopCenterY(parent, y)
  const archersOnly = onlyArchers(parent, count)
  const frozen = parent.userData.frozenFor === owner
  const warded = owner === 'player' && !!parent.userData.potionWard
  const troops = new THREE.Sprite(
    new THREE.SpriteMaterial({
      fog: false,
      map: badgeTexture(paintFieldTroops(owner, kind, count, label, undefined, undefined, parent.userData.rivalFill, !!parent.userData.strongholdRole, archersOnly, frozen, warded)),
      toneMapped: false,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  )
  const troopScale = troopScaleFor(kind)
  troops.position.set(0, troopY, 0)
  troops.scale.set(troopScale.x, troopScale.y, 1)
  troops.renderOrder = 20
  troops.userData = {
    fieldTroops: true,
    frozen, warded,
    archersOnly,
    stronghold: !!parent.userData.strongholdRole,
    rivalFill: parent.userData.rivalFill,
    troopLabel: true,
    troopY,
    troopCount: count,
    owner,
    fieldKind: kind,
    baseScaleX: troopScale.x,
    baseScaleY: troopScale.y,
    fieldLabel: label,
  }
  parent.add(troops)
}

export const setTroopCount = (
  parent: THREE.Object3D,
  count: number,
  countText?: string,
) => {
  const owner = fieldOwnerOf(parent)
  const kind = fieldKindOf(parent)
  const n = Math.max(0, Math.floor(count))
  const label = String(
    parent.userData.displayName ?? parent.userData.monumentId ?? '',
  )
  repaintTroopSprite(parent, owner, kind, label, n, countText)
}

/**
 * Zoom out → bigger placards. Distance from the camera focus → letter fades.
 * Troop counts stay opaque in the monument center.
 * Call once per frame from the battle animate loop.
 */
// Divide by clip W so ring spacing also holds when one home is farther away.
const homeMarkers: { badge: THREE.Sprite, ring: THREE.Sprite, center: THREE.Vector3, w: number, radius: number, x: number, y: number }[] = []
const separateHomeMarkers = (camera: THREE.OrthographicCamera) => {
  for (let pass = 0; pass < 7; pass++) {
    let moved = false
    for (const marker of homeMarkers) marker.x = marker.y = 0
    for (let i = 1; i < homeMarkers.length; i++) {
      const a = homeMarkers[i]
      for (let j = 0; j < i; j++) {
        const b = homeMarkers[j]
        const dx = a.center.x - b.center.x, dy = a.center.y - b.center.y
        const distance = Math.hypot(dx, dy)
        const shift = (a.radius + b.radius - distance) / 2
        if (shift <= 0) continue
        const x = distance ? dx * shift / distance : shift
        const y = distance ? dy * shift / distance : 0
        a.x += x
        a.y += y
        b.x -= x
        b.y -= y
        moved = true
      }
    }
    if (!moved) break
    for (const marker of homeMarkers) {
      marker.center.x += marker.x
      marker.center.y += marker.y
    }
  }
  for (const { badge, ring, center, w } of homeMarkers) {
    center.x *= w
    center.y *= w
    badge.position.copy(badge.parent!.worldToLocal(center.applyMatrix4(camera.matrixWorld)))
    ring.position.copy(badge.position)
  }
  homeMarkers.length = 0
}

export const updateFieldMarkerPresentation = (
  buildings: THREE.Object3D[],
  focusX: number,
  focusZ: number,
  cameraZoom: number,
  reachable?: ReadonlySet<THREE.Object3D>,
  camera?: THREE.OrthographicCamera,
  opacity = 1,
) => {
  const zoomFactor = Math.max(0.75, Math.min(2.4, 1.15 / Math.max(0.45, cameraZoom)))
  const scratch = new THREE.Vector3()
  for (const building of buildings) {
    building.getWorldPosition(scratch)
    const distance = Math.hypot(scratch.x - focusX, scratch.z - focusZ)
    // Near: full letter. Mid: soft. Far: gone.
    const nameOpacity =
      distance < 14 ? 1 : distance > 34 ? 0 : 1 - (distance - 14) / 20
    let troopBadge: THREE.Sprite | undefined
    let productionRing: THREE.Sprite | undefined
    // Badges and rings stay on the monument root through capture animations.
    for (const object of building.children) {
      if (!(object instanceof THREE.Sprite)) continue
      if (object.userData.troopProductionRing) {
        object.material.opacity = opacity
        productionRing = object
      } else if (object.userData.fieldTroops) {
        const bx = Number(object.userData.baseScaleX) || 2.15
        const by = Number(object.userData.baseScaleY) || 2.15
        object.scale.set(bx * zoomFactor, by * zoomFactor, 1)
        ;(object.material as THREE.SpriteMaterial).opacity = opacity * (!reachable || reachable.has(building) ? 1 : .44)
        object.visible = cameraZoom >= .25
        troopBadge = object
      } else if (object.userData.fieldBadge) {
        const bx = Number(object.userData.baseScaleX) || 1.35
        const by = Number(object.userData.baseScaleY) || 0.82
        object.scale.set(bx * zoomFactor, by * zoomFactor, 1)
        const material = object.material as THREE.SpriteMaterial
        material.opacity = nameOpacity * opacity
        object.visible = cameraZoom >= .25 && nameOpacity > 0.04
      }
    }
    // The respawn ring wraps the troop badge and grows with it, so zooming
    // out never hides it behind the badge. Its stroke sits at 77% of the
    // sprite, hence the 1.45 to clear the badge edge.
    if (productionRing && troopBadge) {
      productionRing.scale.setScalar(0)
      if (cameraZoom < .25) continue
      const size = Math.max(troopBadge.scale.x, troopBadge.scale.y) * 1.45
      productionRing.scale.set(size, size, 1)
      productionRing.position.set(troopBadge.position.x, troopBadge.position.y, troopBadge.position.z)
      productionRing.renderOrder = troopBadge.renderOrder + 1
      if (camera && troopBadge.userData.fieldKind === 'home') {
        const center = troopBadge.userData.markerCenter ??= new THREE.Vector3()
        center.set(0, troopBadge.userData.troopY, 0).applyMatrix4(building.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
        const radius = size * .41 * scratch.setFromMatrixScale(building.matrixWorld).x
        const w = camera.projectionMatrix.elements[11] * center.z + camera.projectionMatrix.elements[15]
        if (w <= 0) continue
        center.x /= w
        center.y /= w
        homeMarkers.push({ badge: troopBadge, ring: productionRing, center, w, radius: radius / w, x: 0, y: 0 })
      }
    }
  }
  if (camera) separateHomeMarkers(camera)
}

export const addTroopProductionRing = (parent: THREE.Object3D, y: number) => {const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;const context=canvas.getContext('2d'),ring=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),fog:false,transparent:true,depthTest:false,depthWrite:false}));ring.position.set(0,y,-.02);ring.scale.set(1.02,1.02,1);ring.userData={troopProductionRing:true,productionCanvas:canvas,productionContext:context};parent.add(ring)}
export const setTroopProductionProgress = (
  parent: THREE.Object3D,
  progress: number,
  active: boolean,
  options?: { accent?: string; shadow?: string },
) => {
  const ring = parent.children.find(child => child.userData.troopProductionRing)
  if (!(ring instanceof THREE.Sprite)) return
  ring.visible = active
  if (!active) return
  const context = ring.userData.productionContext as CanvasRenderingContext2D | null
  if (!context) return
  context.clearRect(0, 0, 96, 96)
  context.lineWidth = 7
  context.lineCap = 'round'
  context.strokeStyle = '#1b2638aa'
  context.beginPath()
  context.arc(48, 48, 37, 0, Math.PI * 2)
  context.stroke()
  context.strokeStyle = options?.accent ?? '#f2ca63'
  context.shadowColor = options?.shadow ?? '#5c3b15'
  context.shadowBlur = 5
  context.beginPath()
  context.arc(48, 48, 37, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, progress)))
  context.stroke()
  ring.material.map!.needsUpdate = true
}

const addSpear = (group: THREE.Group, material: MaterialFactory) => {
  const spear=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.7,6),material(0x765139));spear.position.set(.39,1.17,0);spear.rotation.z=-.15;group.add(spear)
  const tip=new THREE.Mesh(new THREE.ConeGeometry(.11,.35,5),material(0xcfd9dc));tip.position.set(.51,2.02,0);tip.rotation.z=-.15;group.add(tip)
}

const addBow = (group: THREE.Group, material: MaterialFactory, dressColor = 0x2e8540) => {
  // Left arm holding the bow forward
  const leftArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.075, 0.32, 6),
    material(dressColor),
  );
  leftArm.position.set(-0.25, 0.95, 0.12);
  leftArm.rotation.x = 0.75;
  leftArm.rotation.z = 0.3;
  group.add(leftArm);

  const leftHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 6, 6),
    material(0xf0c58e),
  );
  leftHand.position.set(-0.29, 0.88, 0.23);
  group.add(leftHand);

  // Right arm ready at side
  const rightArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.075, 0.32, 6),
    material(dressColor),
  );
  rightArm.position.set(0.25, 0.92, 0.04);
  rightArm.rotation.x = 0.3;
  rightArm.rotation.z = -0.3;
  group.add(rightArm);

  const rightHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 6, 6),
    material(0xf0c58e),
  );
  rightHand.position.set(0.29, 0.80, 0.13);
  group.add(rightHand);

  // Recurve Bow held in the left hand
  const bowGroup = new THREE.Group();
  bowGroup.position.set(-0.29, 0.88, 0.13);
  bowGroup.rotation.y = 0.18;
  bowGroup.rotation.z = -0.12;

  // Stave curve: grip at z=0.10, limbs curve forward, tips recurve back
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.46, -0.06),
    new THREE.Vector3(0, -0.40, -0.01),
    new THREE.Vector3(0, -0.20, 0.08),
    new THREE.Vector3(0, 0, 0.10),
    new THREE.Vector3(0, 0.20, 0.08),
    new THREE.Vector3(0, 0.40, -0.01),
    new THREE.Vector3(0, 0.46, -0.06),
  ]);
  const bowStave = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 16, 0.026, 6, false),
    material(0x4a2c17),
  );
  bowStave.castShadow = true;
  bowGroup.add(bowStave);

  // Leather grip wrap
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.11, 6),
    material(0x764b28),
  );
  grip.position.set(0, 0, 0.10);
  bowGroup.add(grip);

  // Bowstring connecting top and bottom tips
  const string = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.92, 4),
    material(0xf5f3ea),
  );
  string.position.set(0, 0, -0.06);
  bowGroup.add(string);

  group.add(bowGroup);
  registerArcherRig(group,{bow:bowGroup,rightArm,rightHand,leftArm,string});

  // Quiver on the back (slung over right shoulder)
  const quiver = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.07, 0.52, 6),
    material(0x5a3a28),
  );
  quiver.position.set(0.14, 1.05, -0.19);
  quiver.rotation.z = -0.38;
  quiver.rotation.x = -0.15;
  group.add(quiver);

  // Arrow shafts & fletchings in quiver
  [-0.03, 0, 0.03].forEach((offset) => {
    const arrow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.24, 4),
      material(0xa67c52),
    );
    arrow.position.set(0.14 + offset, 1.34, -0.19);
    arrow.rotation.z = -0.38;
    group.add(arrow);

    const fletching = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.08, 0.01),
      material(0xefede6),
    );
    fletching.position.set(0.14 + offset, 1.41, -0.19);
    fletching.rotation.z = -0.38;
    group.add(fletching);
  });
};

// Optional troopId picks the silhouette. Missing or unknown stays a spearman.
export const addSpearScout = (parent: THREE.Object3D, x: number, z: number, material: MaterialFactory, rotation = 0, dressColor = 0xd85c43, troopId = "pikeman", riverModel = false) => {
  const group=new THREE.Group();group.position.set(x,.03,z);group.rotation.y=rotation;parent.add(group)
  // The river model supplies the body and boots. Keep only the animated pivots.
  const rigOnly = riverModel && (troopId === "pikeman" || troopId === "archer")
  const legs = [-1, 1].map(side => {
    const leg = rigOnly ? new THREE.Group() : new THREE.Mesh(new THREE.CylinderGeometry(.055,.065,.46,8),material(0x4a3540))
    leg.position.set(side * .14, .25, side * .09)
    return leg
  })
  group.userData={scoutBaseX:x,scoutBaseZ:z,scoutLegs:legs,scoutBaseRotation:rotation,scoutCurrentRotation:rotation,troopId}
  if (rigOnly) {
    group.add(...legs)
    if (troopId === "archer") addBow(group, material, dressColor)
    return group
  }
  const body=new THREE.Mesh(new THREE.CylinderGeometry(.3,.38,.72,12),material(dressColor));body.position.y=.7;body.castShadow=true;group.add(body)
  const head=new THREE.Mesh(new THREE.SphereGeometry(.3,12,10),material(0xf0c58e));head.position.y=1.23;group.add(head)
  group.add(...legs)
  if (troopId === "catapult") {
    body.visible=false;head.visible=false;legs.forEach((leg)=>leg.visible=false)
    const bed=new THREE.Mesh(new THREE.BoxGeometry(.9,.22,1.25),material(0x6b4a32));bed.position.y=.35;bed.castShadow=true;group.add(bed)
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,1.15),material(0x8a6240));arm.position.set(0,.72,-.05);arm.rotation.x=-.7;group.add(arm)
    const cup=new THREE.Mesh(new THREE.SphereGeometry(.18,6,5),material(0xc45a3a));cup.position.set(0,1.05,.42);group.add(cup)
  } else if (troopId === "medic") {
    const staff=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,1.55,5),material(0xe8dcc8));staff.position.set(.34,1.15,0);group.add(staff)
    const cross=new THREE.Mesh(new THREE.BoxGeometry(.28,.1,.1),material(0xf4f4f4));cross.position.set(.34,1.85,0);group.add(cross)
    const upright=new THREE.Mesh(new THREE.BoxGeometry(.1,.28,.1),material(0xf4f4f4));upright.position.set(.34,1.85,0);group.add(upright)
  } else if (troopId === "scout") {
    const flagpole=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1.35,5),material(0x765139));flagpole.position.set(.32,1.2,0);group.add(flagpole)
    const flag=new THREE.Mesh(new THREE.PlaneGeometry(.42,.28),new THREE.MeshBasicMaterial({color:dressColor,side:THREE.DoubleSide}));flag.position.set(.55,1.7,0);group.add(flag)
  } else if (troopId === "archer") {
    body.scale.set(.7,1.2,.7);head.position.y=1.38;addBow(group, material, dressColor)
  }
  else if (troopId === "lancer" || troopId === "knight") {
    const horse=new THREE.Mesh(new THREE.BoxGeometry(.95,.38,1.35),material(0x6b4634));horse.position.set(0,.42,.05);horse.castShadow=true;group.add(horse)
    body.position.y=1.05;head.position.y=1.55
    legs.forEach((leg)=>leg.visible=false)
    const lance=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,2.15,5),material(0xcfd9dc));lance.position.set(.55,1.45,.4);lance.rotation.z=-1.15;lance.rotation.x=.4;group.add(lance)
    if (troopId === "knight") {
      const shield=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.08,8),material(0xd8d2c4));shield.position.set(-.38,1.15,.1);shield.rotation.z=Math.PI/2;group.add(shield)
    }
  } else {
    addSpear(group, material)
    const shield=new THREE.Mesh(new THREE.BoxGeometry(.52,.78,.08),material(0xd5d8e0));shield.position.set(-.38,.95,.16);group.add(shield)
  }
  return group
}

// Civ-6 style fortified outpost / watchtower with variant skins (station1–station10).
export const addStationVariant = (
  parent: THREE.Group,
  material: MaterialFactory,
  variant = 1,
  palette: { stone?: number; wood?: number; room?: number; roof?: number; pole?: number; flag?: number } = {},
) => {
  const roofColors = [0x477cb2, 0x386ba3, 0x5d6fa8, 0xd65443, 0x527c9c, 0x426a91, 0x6f8fa0, 0x486e9a, 0x5b6f9e, 0x315f99];
  const woodColors = [0x8c6745, 0x765139, 0x9b704b, 0x704929, 0x916f50, 0x79543c, 0x9b7b58, 0x6f5848, 0x755038, 0x826048];
  const index = Math.max(1, Math.min(10, Math.floor(variant))) - 1;
  const isRuby = palette.flag === 0xc74452 || palette.roof === 0x6a203a || palette.stone === 0x713744;
  const roof = palette.roof ?? roofColors[index];
  const wood = palette.wood ?? woodColors[index];

  buildCivOutpost(parent, isRuby ? 'ruby' : 'player', {
    variant,
    roofColor: roof,
    palette: {
      foundation: palette.stone,
      timber: wood,
      wall: palette.room,
      roof,
      pole: palette.pole,
      flag: palette.flag,
    },
  });
  const towerH = 3.6 + (variant % 3) * 0.35;
  addTroopCount(parent, towerH + 4.9);
}

export const addHomeHouse = (
  parent: THREE.Group,
  material: MaterialFactory,
  roofColor = 0xc85b43,
  palette: { foundation?: number; walls?: number } = {},
) => {
  const isRuby = palette.walls === 0xb84c57 || (roofColor >= 0x5a2030 && roofColor <= 0x8a2845);
  buildCivCottage(parent, isRuby ? 'ruby' : 'player', {
    roofColor,
    palette: {
      foundation: palette.foundation,
      wall: palette.walls,
    },
  });
  addTroopCount(parent, 3.8);
}

export const addHomeOutpost = (
  parent: THREE.Group,
  material: MaterialFactory,
  palette: { stone?: number; wood?: number; room?: number; roof?: number; pole?: number; flag?: number } = {},
) => {
  const isRuby = palette.flag === 0xc74452 || palette.roof === 0x6a203a || palette.stone === 0x713744;
  buildCivOutpost(parent, isRuby ? 'ruby' : 'player', {
    variant: 1,
    roofColor: palette.roof,
    palette: {
      foundation: palette.stone,
      timber: palette.wood,
      wall: palette.room,
      roof: palette.roof,
      pole: palette.pole,
      flag: palette.flag,
    },
  });
  addTroopCount(parent, 8.4);
}

export type CastlePalette = {
  foundation?: number;
  wall?: number;
  battlement?: number;
  roof?: number;
  window?: number;
  pole?: number;
  flag?: number;
};

export const castlePaletteFor = (owner: "player" | "ruby"): CastlePalette =>
  owner === "ruby"
    ? {
        foundation: 0x4a2b33,
        wall: 0x8a3c4a,
        battlement: 0xbf4d64,
        roof: 0x6e1b32,
        window: 0xffa454,
        pole: 0x401e25,
        flag: 0xc83248,
      }
    : {
        foundation: 0x6d6961,
        wall: 0xded2bd,
        battlement: 0x9e8e78,
        roof: 0x456c8c,
        window: 0xffe699,
        pole: 0x4f3625,
        flag: 0xe8ad30,
      };

// Fills an existing group at local origin so a capture can rebuild in place.
export const fillHomeCastle = (
  group: THREE.Group,
  material: MaterialFactory,
  palette: CastlePalette = {},
  hexFootprint = false,
) => {
  const isRuby = palette.wall === 0x8a3c4a || palette.wall === 0xb14854 || palette.roof === 0x6e1b32 || palette.roof === 0x6f1d38;
  fillCivCastle(group, isRuby ? "ruby" : "player", {
    foundation: palette.foundation,
    wall: palette.wall,
    trim: palette.battlement,
    roof: palette.roof,
    window: palette.window,
    pole: palette.pole,
    flag: palette.flag,
  }, hexFootprint);
};

export const addHomeCastle = (
  parent: THREE.Object3D,
  material: MaterialFactory,
  x: number,
  z: number,
  palette: CastlePalette = {},
  hexFootprint = false,
) => {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  fillHomeCastle(group, material, palette, hexFootprint);
  return group;
};
