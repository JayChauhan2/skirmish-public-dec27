import { expect, test } from "vitest";
import { Group, InstancedMesh, Scene, Vector3 } from "three";
import { createWardGlow, tickWardGlow } from "../src/battleFx";
import { createIceEnclosure, spawnPotionThrow, tickCombatFx } from "../src/components/battle-combat-fx";

test.each([["fire",1,false,52],["freeze",.55,false,28],["heal",1,true,8]] as const)(
  "%s stays in one batch and expires cleanly", (kind,quality,reduced,count)=>{
    const scene = new Scene();
    const fx = [spawnPotionThrow(scene,new Vector3(),new Vector3(15,0,0),kind,.8,reduced,quality)];
    tickCombatFx(fx,.3);
    expect(scene.children).toHaveLength(1);
    const batch = scene.children[0] as InstancedMesh;
    expect(batch.count).toBe(count);
    const x = batch.instanceMatrix.array[12];
    expect(Math.abs(x - (reduced ? 15 : 15*.3/.8))).toBeLessThan(reduced ? 2.7 : .3);
    tickCombatFx(fx,.6);
    if (!reduced) expect(batch.instanceMatrix.array[12]).toBeGreaterThan(15);
    tickCombatFx(fx,2);
    expect(scene.children).toHaveLength(0);
    expect(fx).toHaveLength(0);
  });

test("frozen castles use one ground mesh and one batch of ice shards", () => {
  const castle = new Group();
  castle.userData.monumentKind = "castle";
  const frost = createIceEnclosure(castle);
  expect(frost.parent).toBe(castle);
  expect(frost.children).toHaveLength(2);
  expect(frost.children[1]).toBeInstanceOf(InstancedMesh);
  expect((frost.children[1] as InstancedMesh).count).toBe(22);
});

test("ice stays on the board hex when a realm shrinks and rotates its outpost", () => {
  const site = new Group();
  site.scale.setScalar(.57);
  site.rotation.y = 1.2;
  const frost = createIceEnclosure(site);
  expect(frost.getWorldScale(new Vector3()).x).toBeCloseTo(1);
  expect(frost.localToWorld(new Vector3(0,0,2.5)).z).toBeCloseTo(2.5);
  expect((frost.children[0] as InstancedMesh).geometry.type).toBe("ShapeGeometry");
});

test("a castle ward covers the walls and towers without extra render batches", () => {
  const scene = new Scene();
  const castle = new Group();
  castle.userData.monumentKind = "castle";
  scene.add(castle);
  const ward = createWardGlow(castle);
  tickWardGlow(ward, 1);
  expect(ward.parent).toBe(scene);
  expect(ward.children).toHaveLength(3);
  expect(ward.children[1].scale.x).toBeGreaterThan(6);
  expect(ward.children[1].scale.y).toBeGreaterThan(12);
});
