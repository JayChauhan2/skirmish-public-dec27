import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildBuilderMonumentGroup } from "../src/components/builderMonumentMesh";

const meshCount = (type: string) => {
  let count = 0;
  buildBuilderMonumentGroup(type, 1, -2).traverse((node) => {
    if (node instanceof THREE.Mesh) count += 1;
  });
  return count;
};

describe("builder monument meshes", () => {
  it("builds a real piece for every flair the list can drag", () => {
    for (const type of ["bannerpost", "garden", "fountain", "lantern", "campfire", "watchtower", "farm", "windmill", "well", "market"]) {
      expect(meshCount(type), type).toBeGreaterThan(2);
    }
  });

  it("builds a station tower rather than an empty group", () => {
    expect(meshCount("station1")).toBeGreaterThan(8);
    expect(meshCount("station10")).toBeGreaterThan(8);
  });
});
