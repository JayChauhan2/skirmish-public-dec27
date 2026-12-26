import * as THREE from 'three';
import { hexOutline, siteFootprint } from '../../server/hex-layout';

export const footprintShape = (kind: string, inset = 1) => {
  const points = hexOutline(siteFootprint({q:0,r:0},kind));
  const shape = new THREE.Shape(points.map(point => new THREE.Vector2(point.x*inset,-point.z*inset)));
  shape.closePath();
  return shape;
};

export const footprintGeometry = (kind: string, border = false, outlineInset = 0.955) => {
  const shape = footprintShape(kind);
  if (border) {
    const points = hexOutline(siteFootprint({q:0,r:0},kind));
    const hole = new THREE.Path(points.reverse().map(point=>new THREE.Vector2(point.x*outlineInset,-point.z*outlineInset)));
    hole.closePath();
    shape.holes.push(hole);
  }
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI/2);
};

export const createHexMarker = (kind: string, color: number, filled = false, outlineInset = 0.955) => {
  const mesh = new THREE.Mesh(footprintGeometry(kind,!filled,outlineInset), new THREE.MeshBasicMaterial({
    color, transparent:true, opacity:filled ? 0.22 : 0.95,
    depthTest:true, depthWrite:false, side:THREE.DoubleSide,
  }));
  mesh.renderOrder = filled ? 28 : 30;
  mesh.userData.hexMarker = true;
  mesh.raycast = () => {};
  return mesh;
};

export const foundationHeight = (site: THREE.Object3D) => site.userData.monumentKind === 'castle'
  ? Number(site.userData.hexBaseHeight) || .65 : site.userData.hexSiteKind === 'wing' ? .28 : .12;

// Sit just above the foundation so roofs, walls and troops occlude the far edge.
export function createGroundRim(site: THREE.Object3D, color: number) {
  const {monumentKind: kind} = site.userData;
  const castle = kind === 'castle';
  const rim = createHexMarker(kind, color, false, castle ? .967 : .91);
  rim.userData.rimKind = kind;
  rim.name = 'site-ground-rim';
  rim.material.toneMapped = false;
  site.getWorldPosition(rim.position);
  // Sites start below ground during the opening rise. Keep the rim on the board.
  rim.position.y = foundationHeight(site) + .035;
  return rim;
}

export const selectedHexColor = (owner: string) => owner === 'ruby' ? 0xff5975 : 0x50d6ff;

// Use the board's actual tile edges for screen-space highlights.
export function projectedFootprint(camera: THREE.OrthographicCamera, width: number, height: number,
  center: {x: number; z: number}, kind: string, elevation = .28) {
  const point = new THREE.Vector3();
  return hexOutline(siteFootprint({q:0,r:0}, kind)).map(({x,z}) => {
    point.set(center.x + x, elevation, center.z + z).project(camera);
    return `${(1 + point.x) * width / 2},${(1 - point.y) * height / 2}`;
  }).join(" ");
}
