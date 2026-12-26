import * as THREE from 'three';
import { createHexMarker, foundationHeight } from './HexGeometry';

const MOVE_COLOR = 0x52ff9b;
const ATTACK_COLOR = 0xffa24b;

/** Visible above buildings as well as on the ground; labels share the legal target list. */
export function createMoveDestinations(scene: THREE.Scene, layer: HTMLElement) {
  type Entry = {
    destination: THREE.Object3D;
    valid: boolean;
    fill: ReturnType<typeof createHexMarker>;
    border?: ReturnType<typeof createHexMarker>;
    label: HTMLElement;
    line?: SVGLineElement;
    anchorHeight: number;
    width: number;
    height: number;
    offsets: {dx:number;dy:number}[];
  };
  const entries: Entry[] = [];
  const lines=document.createElementNS('http://www.w3.org/2000/svg','svg');
  lines.classList.add('ruby-move-destination-lines');
  layer.appendChild(lines);
  const projected = new THREE.Vector3(), position = new THREE.Vector3();
  const bounds = new THREE.Box3();
  const clear = () => {
    for (const entry of entries) {
      for (const marker of [entry.fill,entry.border]) {
        if (!marker) continue;
        scene.remove(marker);marker.geometry.dispose();marker.material.dispose();
      }
      entry.label.remove();
      entry.line?.remove();
    }
    entries.length=0;
  };
  return {
    clear,
    has: (destination: THREE.Object3D) => entries.some(entry=>entry.valid && entry.destination===destination),
    show(destinations: THREE.Object3D[], buildings: THREE.Object3D[], source: THREE.Object3D, title: (building: THREE.Object3D)=>string, onPick: (building: THREE.Object3D)=>void, volley = false, canCapture?: (target: THREE.Object3D) => boolean) {
      clear();
      for (const destination of buildings) {
        if (destination===source || !destination.visible) continue;
        const valid=destinations.includes(destination);
        const friendly=destination.userData.owner===source.userData.owner;
        const color=valid ? friendly?MOVE_COLOR:ATTACK_COLOR : 0x15202a;
        const fill=createHexMarker(destination.userData.monumentKind,color,true);
        fill.name=valid?'move-destination-fill':'unavailable-destination-fill';
        fill.userData.destination=destination;
        fill.material.toneMapped=false;
        fill.material.opacity=valid ? .36 : .18;
        const border=valid?createHexMarker(destination.userData.monumentKind,color,false,.83):undefined;
        if (border) {border.material.toneMapped=false;border.name='move-destination-outline';border.userData.destination=destination;scene.add(border);}
        scene.add(fill);
        const label=document.createElement(valid?'button':'span');
        label.className=`ruby-move-destination ${valid?(friendly?'friendly':'hostile'):'unavailable'}`;
        label.dataset.destination=String(destination.userData.monumentId);
        if (valid) {
          const weak = !friendly && canCapture && !canCapture(destination);
          const action=friendly?'MOVE':weak?'CAN’T CAPTURE':'ATTACK';
          label.textContent=volley ? `Fire at ${destination.userData.displayName || title(destination)}` : `${friendly?'↓':'⚔'} ${action} · ${title(destination)}`;
          label.setAttribute('aria-label',`${volley?'Fire at':friendly?'Move troops to':'Attack'} ${title(destination)}${weak?' (cannot capture)':''}`);
          (label as HTMLButtonElement).type='button';
          label.addEventListener('click',event=>{event.stopPropagation();onPick(destination);});
        } else {
          label.textContent='×';
          label.setAttribute('aria-label',`${title(destination)}: unavailable from ${title(source)}`);
        }
        layer.appendChild(label);
        let line: SVGLineElement | undefined;
        if (valid) {
          line=document.createElementNS('http://www.w3.org/2000/svg','line');
          line.setAttribute('stroke',friendly?'#52ff9b':'#ffa24b');lines.appendChild(line);
        }
        destination.getWorldPosition(position);
        bounds.setFromObject(destination);
        // Stay above the roof/placard so a full-size castle cannot hide the target.
        entries.push({width:0,height:0,offsets:[],destination,valid,fill,border,label,line,anchorHeight:bounds.max.y-position.y+.65});
      }
      // Give clickable labels first choice of free space.
      entries.sort((a,b) => Number(b.valid) - Number(a.valid));
    },
    update(camera: THREE.Camera, width: number, height: number, time: number, reducedMotion: boolean, badges: readonly DOMRect[] = []) {
      if (!entries.length) return;
      type Rect = {left:number;right:number;top:number;bottom:number};
      const layerRect=layer.getBoundingClientRect();
      const obstacles: Rect[] = Array.from(layer.closest('.ruby-battle-map')!.querySelectorAll<HTMLElement>(
        '.ruby-top-left,.ruby-top-right,.ruby-top-stack,.ruby-chat-stack,.ruby-potion-station,.ruby-selection-toolbar,.ruby-move-status,.ruby-guide-card',
      )).filter(element=>!element.hidden).map(element=>element.getBoundingClientRect()).filter(rect=>rect.width && rect.height)
        .map(rect=>({left:rect.left-layerRect.left-5,right:rect.right-layerRect.left+5,top:rect.top-layerRect.top-5,bottom:rect.bottom-layerRect.top+5}));
      for (const badge of badges) obstacles.push({
        left:badge.left-layerRect.left, right:badge.right-layerRect.left,
        top:badge.top-layerRect.top, bottom:badge.bottom-layerRect.top,
      });
      const overlaps=(a:Rect,b:Rect)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      // Batch layout reads before writing any positions. The search order
      // only changes on resize or font load, never when the camera moves.
      for (const entry of entries) {
        const w = entry.label.offsetWidth, h = entry.label.offsetHeight;
        if (entry.width === w && entry.height === h) continue;
        entry.width = w;
        entry.height = h;
        const steps = entry.valid ? [0,1,-1,2,-2,3,-3,4,-4] : [0];
        entry.offsets = steps.flatMap(i => steps.map(j => ({dx:i*(w+10)/2,dy:j*(h+8)})))
          .sort((a,b) => a.dx*a.dx + a.dy*a.dy - b.dx*b.dx - b.dy*b.dy);
      }
      for (const entry of entries) {
        entry.destination.getWorldPosition(position);
        const base=foundationHeight(entry.destination);
        entry.fill.position.set(position.x,position.y+base+.045,position.z);
        entry.border?.position.copy(entry.fill.position);
        if (entry.valid) entry.fill.material.opacity=reducedMotion ? .4 : .36+.08*Math.sin(time*3);
        projected.copy(entry.fill.position).project(camera);
        const groundX=(projected.x+1)*width/2,groundY=(1-projected.y)*height/2;
        const visible=entry.destination.visible && projected.z>=-1 && projected.z<=1 && groundX>0 && groundX<width && groundY>0 && groundY<height;
        if (!visible) {
          entry.label.style.visibility='hidden';
          entry.line?.setAttribute('visibility','hidden');
          continue;
        }
        projected.copy(position);projected.y+=entry.anchorHeight;projected.project(camera);
        const labelWidth=entry.width,labelHeight=entry.height;
        const x=THREE.MathUtils.clamp((projected.x+1)*width/2,labelWidth/2+8,width-labelWidth/2-8);
        const y=THREE.MathUtils.clamp((1-projected.y)*height/2,labelHeight+8,height-8);
        const rectAt=(x:number,y:number):Rect=>({left:x-labelWidth/2-4,right:x+labelWidth/2+4,top:y-labelHeight-4,bottom:y+4});
        let placed:{x:number;y:number}|undefined;
        for (const {dx,dy} of entry.offsets) {
          const rect=rectAt(x+dx,y+dy);
          if (rect.left<4||rect.right>width-4||rect.top<4||rect.bottom>height-4) continue;
          if (!obstacles.some(obstacle=>overlaps(rect,obstacle))) {placed={x:x+dx,y:y+dy};obstacles.push(rect);break;}
        }
        entry.label.style.visibility=placed?'visible':'hidden';
        entry.line?.setAttribute('visibility',placed?'visible':'hidden');
        if (!placed) continue;
        entry.label.style.left=`${placed.x}px`;entry.label.style.top=`${placed.y}px`;
        if (entry.line) {
          entry.line.setAttribute('x1',String(placed.x));entry.line.setAttribute('y1',String(placed.y+4));
          entry.line.setAttribute('x2',String((projected.x+1)*width/2));entry.line.setAttribute('y2',String((1-projected.y)*height/2));
        }
      }
    },
  };
}
