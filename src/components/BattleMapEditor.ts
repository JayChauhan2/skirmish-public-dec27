import * as THREE from 'three';
import { hexCenter, hexKey, pointHex } from '../../server/hex-board';
import { type HexLayout, type HexPlacement } from '../../server/hex-layout';
import { type StrongholdRole } from '../../server/stronghold-roles';
import { MAP_DRAFT_KEY, moveMapSite, setSiteRole, type MapDraft } from '../mapArrangement';
import { createHexMarker, foundationHeight } from './HexGeometry';

export type MapEditorStatus = { message: string; canUndo: boolean; ready: boolean };
export type BattleMapEditor = ReturnType<typeof createBattleMapEditor>;
export type MapEditorSelection = Pick<HexPlacement, 'key' | 'kind' | 'owner' | 'role'> | null;

export function createBattleMapEditor(options: {
  initial: HexLayout; draft?: MapDraft; objects: THREE.Object3D[]; scouts: THREE.Object3D[];
  scene: THREE.Scene; camera: THREE.Camera; canvas: HTMLCanvasElement;
  onStatus: (status: MapEditorStatus) => void;
  onSelect?: (selection: MapEditorSelection) => void;
}) {
  const {initial, objects, scouts, scene, camera, canvas, onStatus, onSelect} = options;
  let layout = options.draft?.layout ?? initial;
  let ready = options.draft?.status === 'ready';
  const history: HexLayout[] = [];
  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const ground = new THREE.Vector3();
  let drag: {object: THREE.Object3D; offset: THREE.Vector3; candidate: HexLayout | null; marker: ReturnType<typeof createHexMarker>; startX: number; startY: number; moved: boolean} | null = null;
  let selectedKey: string | null = null;
  let selectMarker: ReturnType<typeof createHexMarker> | null = null;
  let disposed = false;
  let revision = 0;
  let syncQueue = Promise.resolve();
  const status = (message: string) => { if (!disposed) onStatus({message,canUndo:history.length>0,ready}); };
  const publishSelection = () => {
    if (disposed) return;
    const site = layout.sites.find((row) => row.key === selectedKey);
    onSelect?.(
      site
        ? {
            key: site.key,
            kind: site.kind,
            owner: site.owner,
            ...(site.role ? { role: site.role } : {}),
          }
        : null,
    );
  };
  const clearSelectMarker = () => {
    if (!selectMarker) return;
    scene.remove(selectMarker);
    selectMarker.geometry.dispose();
    selectMarker.material.dispose();
    selectMarker = null;
  };
  const showSelectMarker = (object: THREE.Object3D) => {
    clearSelectMarker();
    const origin = object.getWorldPosition(new THREE.Vector3());
    selectMarker = createHexMarker(object.userData.monumentKind ?? 'wing', 0xffd27a, true);
    selectMarker.position.set(origin.x, origin.y + foundationHeight(object) + .05, origin.z);
    scene.add(selectMarker);
  };
  const selectSite = (key: string | null) => {
    selectedKey = key;
    const object = key
      ? objects.find((row) => row.userData.layoutKey === key) ?? null
      : null;
    if (object) showSelectMarker(object);
    else clearSelectMarker();
    publishSelection();
  };
  const position = (object: THREE.Object3D, x: number, z: number) => {
    const previous = object.getWorldPosition(new THREE.Vector3());
    const next = new THREE.Vector3(x,previous.y,z), delta = next.clone().sub(previous);
    object.position.copy(object.parent!.worldToLocal(next));
    object.updateWorldMatrix(true,true);
    scouts.filter(scout=>scout.userData.station === object).forEach(scout=>{
      const moved = scout.getWorldPosition(new THREE.Vector3()).add(delta);
      scout.position.copy(scout.parent!.worldToLocal(moved));
      scout.userData.scoutBaseX = scout.position.x;
      scout.userData.scoutBaseZ = scout.position.z;
    });
  };
  const paintRoleLabels = () => {
    objects.forEach((object) => {
      const site = layout.sites.find((row) => row.key === object.userData.layoutKey);
      object.userData.strongholdRole = site?.role;
    });
  };
  const apply = () => {
    layout.sites.forEach(site=>{
      const object = objects.find(object=>object.userData.layoutKey === site.key)!;
      position(object,site.position.x,site.position.z);
      object.userData.hex = site.hex;
      object.userData.hexFootprint = site.footprint;
    });
    paintRoleLabels();
    if (selectedKey) {
      const object = objects.find((row) => row.userData.layoutKey === selectedKey);
      if (object) showSelectMarker(object);
      else selectSite(null);
    }
    publishSelection();
  };
  const save = () => {
    const draft: MapDraft = {version:1,status:ready?'ready':'draft',updatedAt:new Date().toISOString(),layout};
    let localSaved = false;
    try { localStorage.setItem(MAP_DRAFT_KEY,JSON.stringify(draft)); localSaved = true; } catch { /* Report explicitly below. */ }
    const currentRevision = ++revision;
    const localMessage = localSaved ? 'Saved in this browser.' : 'Browser save unavailable. Export your layout before leaving.';
    status(`${ready ? 'Ready for implementation. ' : ''}${localMessage}`);
    // Ordered writes prevent an older slow request from replacing the latest arrangement.
    if (import.meta.env.DEV) syncQueue = syncQueue.then(async()=>{
      try {
        const response = await fetch('/api/map-arrangement',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)});
        if (!response.ok) throw new Error('Draft sync failed');
        if (revision === currentRevision) status(ready ? 'Ready for implementation. Saved to this browser and project.' : 'Draft saved to this browser and project.');
      } catch {
        if (revision === currentRevision) status(`${localMessage} Project sync unavailable; use Export layout.`);
      }
    });
    return draft;
  };
  const cast = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(pointer,camera);
    return ray.ray.intersectPlane(plane,ground);
  };
  const clearDrag = () => {
    if (!drag) return;
    scene.remove(drag.marker);
    drag.marker.geometry.dispose(); drag.marker.material.dispose();
    drag = null; canvas.style.cursor = 'grab';
  };
  apply();
  save();
  return {
    down(event: PointerEvent) {
      if (event.button !== 0 || !cast(event)) return false;
      const hit = ray.intersectObjects(objects,true).find(hit=>hit.object instanceof THREE.Mesh && hit.object.visible);
      let object: THREE.Object3D | null = hit?.object ?? null;
      while (object && !objects.includes(object)) object = object.parent;
      if (!object) {
        const key = hexKey(pointHex({x:ground.x,z:ground.z}));
        const site = layout.sites.find(site=>site.footprint.some(hex=>hexKey(hex)===key));
        object = objects.find(object=>object.userData.layoutKey === site?.key) ?? null;
      }
      if (!object) {
        selectSite(null);
        status('Click a home or outpost to tag it, or drag any site to move it.');
        return false;
      }
      const origin = object.getWorldPosition(new THREE.Vector3());
      const marker = createHexMarker(object.userData.monumentKind ?? 'wing',0x68f0a0,true);
      marker.position.set(origin.x,origin.y+foundationHeight(object)+.04,origin.z); scene.add(marker);
      drag = {object,offset:origin.clone().sub(ground),candidate:layout,marker,startX:event.clientX,startY:event.clientY,moved:false};
      canvas.setPointerCapture(event.pointerId); canvas.style.cursor = 'grabbing';
      status('Drag onto a free hex on this faction’s bank. Red means the placement is blocked.');
      return true;
    },
    move(event: PointerEvent) {
      if (!drag) return false;
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6) drag.moved = true;
      if (!cast(event)) { drag.candidate = null; return true; }
      const hex = pointHex({x:ground.x+drag.offset.x,z:ground.z+drag.offset.z});
      const centre = hexCenter(hex);
      drag.candidate = moveMapSite(layout,drag.object.userData.layoutKey,hex);
      position(drag.object,centre.x,centre.z);
      drag.marker.position.x = centre.x; drag.marker.position.z = centre.z;
      drag.marker.material.color.setHex(drag.candidate ? 0x68f0a0 : 0xff5268);
      return true;
    },
    up(event: PointerEvent) {
      if (!drag) return false;
      const candidate = event.type === 'pointercancel' ? null : drag.candidate;
      const changed = candidate && JSON.stringify(candidate) !== JSON.stringify(layout);
      const clicked = !drag.moved;
      const key = String(drag.object.userData.layoutKey ?? '');
      clearDrag();
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if (changed) { history.push(layout); layout = candidate; ready = false; }
      apply();
      if (clicked && key) {
        selectSite(key);
        const site = layout.sites.find((row) => row.key === key);
        status(
          site && (site.kind === 'home' || site.kind === 'outpost')
            ? `Selected ${site.kind}. Pick a stronghold role below, or drag to move it.`
            : 'Castles and side plots can move, but only homes and outposts take stronghold roles.',
        );
      } else if (changed) save();
      else status(candidate ? 'Position unchanged.' : 'Drop cancelled. Buildings need free, dry hexes on their faction’s bank.');
      if (changed && !clicked) save();
      return true;
    },
    setRole(role: StrongholdRole | null) {
      if (drag || !selectedKey) return false;
      const next = setSiteRole(layout, selectedKey, role);
      if (!next) {
        status('Only homes and outposts can take a stronghold role.');
        return false;
      }
      if (JSON.stringify(next) === JSON.stringify(layout)) {
        status(role ? 'That role is already on this site.' : 'No role on this site.');
        return true;
      }
      history.push(layout);
      layout = next;
      ready = false;
      apply();
      save();
      status(role ? `Tagged as ${role.replace('_', ' ')}.` : 'Cleared the stronghold role.');
      return true;
    },
    selectedKey: () => selectedKey,
    undo() { if (drag) return; const previous = history.pop(); if (previous) {layout=previous;ready=false;apply();save();} },
    reset() { if (drag) return; history.push(layout);layout=initial;ready=false;selectSite(null);apply();save(); },
    finish() { if (drag) return; ready=true;save(); },
    export() {
      const draft = save();
      const url = URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}));
      const anchor = document.createElement('a'); anchor.href=url;anchor.download='skirmish-map-arrangement.json';anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    },
    dispose() { disposed=true;clearDrag();clearSelectMarker(); },
  };
}
