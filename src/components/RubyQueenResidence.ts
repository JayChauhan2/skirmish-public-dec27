import * as THREE from 'three';
import type { RubyQueenFigure } from './RubyQueenFigure';

/** One physical figure, independently owned so castle demolition cannot dispose her. */
export function createQueenResidence(queen: RubyQueenFigure, palace: THREE.Object3D, scene: THREE.Scene) {
  scene.attach(queen.root);
  const home = new THREE.Vector3(), dock = new THREE.Vector3();
  const homeRotation = new THREE.Quaternion();
  const from = new THREE.Vector3(), fromRotation = new THREE.Quaternion();
  let fromScale=1, progress=1, docked=false;
  const homeHeight = 12.2;
  return {
    update(dt: number, camera: THREE.OrthographicCamera, host: HTMLElement, chat: HTMLElement | null, reducedMotion: boolean) {
      const shouldDock = palace.userData.owner !== 'ruby';
      let dockScale = 1;
      if (shouldDock) {
        camera.updateMatrixWorld(true);
        const hostRect = host.getBoundingClientRect();
        const chatRect = chat?.getBoundingClientRect();
        // Her smoke ends just above chat. Keep the entire body below the top HUD.
        const bottom = Math.max(145,Math.min(hostRect.height-24,(chatRect?.top ?? hostRect.bottom-190)-hostRect.top-8));
        const pixelsHigh = Math.min(hostRect.width<700 ? 165 : 235,Math.max(85,bottom-95));
        const centreX = THREE.MathUtils.clamp(chatRect ? (chatRect.left+chatRect.right)/2-hostRect.left : hostRect.width-160,90,hostRect.width-90);
        // Figure is about twelve world units tall at its original internal scale.
        dockScale = pixelsHigh*(camera.top-camera.bottom)/(hostRect.height*camera.zoom*12);
        // Orthographic projection keeps her screen size independent of depth.
        // Stay in front of terrain without compiling a second scene on capture.
        const depth = camera.near + Math.max(12, 6 * dockScale);
        dock.set(centreX/hostRect.width*2-1,1-bottom/hostRect.height*2,
          (depth-camera.near)*2/(camera.far-camera.near)-1).unproject(camera);
      } else {
        palace.getWorldQuaternion(homeRotation);
        home.set(0,homeHeight,0).applyMatrix4(palace.matrixWorld);
      }
      if (shouldDock !== docked) {
        from.copy(queen.root.position); fromRotation.copy(queen.root.quaternion); fromScale=queen.root.scale.x;
        docked=shouldDock;progress=0;
      }
      progress=Math.min(1,progress+dt/(reducedMotion ? 0.18 : 1.65));
      const t=progress*progress*(3-2*progress);
      const destination=docked?dock:home;
      const rotation=docked?camera.quaternion:homeRotation;
      const scale=docked?dockScale:1;
      if (progress<1) {
        queen.root.position.lerpVectors(from,destination,t);
        // A visible rising arc, then a soft landing at the destination.
        queen.root.position.addScaledVector(new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),Math.sin(Math.PI*t)*3);
        queen.root.quaternion.slerpQuaternions(fromRotation,rotation,t);
        queen.root.scale.setScalar(THREE.MathUtils.lerp(fromScale,scale,t));
      } else {
        queen.root.position.copy(destination);queen.root.quaternion.copy(rotation);queen.root.scale.setScalar(scale);
      }
      queen.setPresence(1);
      queen.setViewerFacing(docked);
      queen.root.userData.residence=docked ? (progress<1?'flying-to-chat':'chat') : (progress<1?'flying-to-castle':'castle');
    },
    dispose() { queen.root.removeFromParent(); },
  };
}
