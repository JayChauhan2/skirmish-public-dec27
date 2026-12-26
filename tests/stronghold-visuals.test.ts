import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { STRONGHOLD_ROLES } from '../server/stronghold-roles';
import { buildStronghold, createStrongholdVisuals } from '../src/components/StrongholdVisuals';

const setup = () => {
  const scene = new THREE.Scene();
  const building = new THREE.Group();
  building.scale.setScalar(0.4);
  building.rotation.y = Math.PI / 2;
  building.userData.owner = 'player';
  building.userData.strongholdRole = 'granary';
  const original = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  foundation.userData.hexFoundation = true;
  building.add(original, foundation);
  scene.add(building);
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
  camera.position.set(8, 10, 8);
  camera.lookAt(0, 0, 0);
  const visuals = createStrongholdVisuals([building]);
  return { building, original, foundation, camera, visuals };
};

describe('stronghold presentation lifecycle', () => {
  it.each(['bridge_head', 'shrine'])('switches the %s ward with ownership', role => {
    const { building, visuals, camera } = setup();
    building.userData.strongholdRole = role;
    building.userData.potionWard = true;
    try {
      for (const owner of ['player', 'ruby', 'player']) {
        building.userData.owner = owner;
        visuals.update(1, camera, true);
        const ward = building.getObjectByName('landmark-ward')!;
        expect(ward.visible).toBe(owner === 'player');
        const bounds = new THREE.Box3().setFromObject(ward, true);
        expect(bounds.min.x).toBeGreaterThan(-2);
        expect(bounds.max.x).toBeLessThan(2);
      }
    } finally {
      visuals.dispose();
    }
  });

  it('batches the mill blades without locking the rotor or the watchtower bell', () => {
    const mill = buildStronghold('granary', true);
    const tower = buildStronghold('watchtower');
    try {
      const rotor = mill.root.children.find(child => child instanceof THREE.Group && child.position.z === 1.24)!;
      const bell = tower.root.children.find(child => child instanceof THREE.Mesh && child.position.y === 2.95)!;
      expect(rotor.children).toHaveLength(2);
      mill.update(1, false, 'player');
      tower.update(1, false, 'player');
      expect(rotor.rotation.z).toBeCloseTo(.35);
      expect(bell.rotation.z).toBeCloseTo(Math.sin(1.8) * .12);
      tower.update(2, true, 'ruby');
      expect(bell.rotation.z).toBe(0);
    } finally {
      mill.dispose();
      tower.dispose();
    }
  });

  it('keeps models within their hex footprint and suppresses particles with reduced motion', () => {
    for (const role of STRONGHOLD_ROLES) {
      const model = buildStronghold(role);
      model.update(0.6, false, 'player');
      const bounds = new THREE.Box3().setFromObject(model.root, true);
      expect(bounds.min.x).toBeGreaterThanOrEqual(-2);
      expect(bounds.max.x).toBeLessThanOrEqual(2);
      expect(bounds.min.z).toBeGreaterThanOrEqual(-2);
      expect(bounds.max.z).toBeLessThanOrEqual(2);
      model.update(2, true, 'player');
      const geometries = new Set<THREE.BufferGeometry>();
      model.root.traverse((node) => {
        if (node instanceof THREE.Mesh) geometries.add(node.geometry);
        if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshBasicMaterial) expect(node.visible).toBe(false);
      });
      expect(geometries.size).toBeGreaterThan(0);
      const disposals = [...geometries].map(geometry => vi.spyOn(geometry, 'dispose'));
      model.dispose();
      for (const dispose of disposals) expect(dispose).toHaveBeenCalledOnce();
    }
  });

  it('survives captures and editor changes, preserves markers, and restores the original model', () => {
    const { building, original, foundation, camera, visuals } = setup();
    visuals.update(0, camera, false);
    const root = building.getObjectByName('stronghold-granary')!;
    expect(original.visible).toBe(false);
    expect(foundation.visible).toBe(true);
    expect(root.getWorldScale(new THREE.Vector3()).x).toBeCloseTo(1);
    expect(root.getWorldQuaternion(new THREE.Quaternion()).angleTo(new THREE.Quaternion())).toBeCloseTo(0);
    building.userData.owner = 'ruby';
    const rebuilt = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    building.add(rebuilt);
    building.position.x = 2;
    visuals.update(1, camera, false);
    expect(rebuilt.visible).toBe(false);
    expect(root.getWorldPosition(new THREE.Vector3()).x).toBeCloseTo(2);
    building.userData.strongholdRole = 'shrine';
    visuals.update(2, camera, false);
    expect(root.parent).toBeNull();
    expect(building.getObjectByName('stronghold-shrine')).toBeDefined();
    delete building.userData.strongholdRole;
    visuals.update(3, camera, false);
    expect(original.visible).toBe(true);
    expect(rebuilt.visible).toBe(true);
    expect(foundation.visible).toBe(true);
    visuals.dispose();
  });

  it('does not emit ambient cues for hidden or offscreen buildings', () => {
    const { building, camera, visuals } = setup();
    const cue = vi.fn();
    visuals.update(1, camera, false, cue);
    visuals.update(9, camera, false, cue);
    expect(cue).toHaveBeenCalledOnce();
    cue.mockClear();
    building.visible = false;
    visuals.update(17, camera, false, cue);
    building.visible = true;
    building.position.x = 1000;
    visuals.update(25, camera, false, cue);
    expect(cue).not.toHaveBeenCalled();
    visuals.dispose();
  });
});
