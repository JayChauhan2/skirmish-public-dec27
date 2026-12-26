import { WebGPURenderer } from "three/webgpu";
import { battleMaterials } from "./battle-node-materials";

export async function createBattleRenderer() {
  const forceWebGL = new URLSearchParams(window.location.search).get("renderer") === "webgl";
  const renderer = new WebGPURenderer({ antialias: true, forceWebGL });
  await renderer.init();
  // Three r185 gives each instance matrix uniform block a unique shader name.
  // Use its vertex attribute path so WebGL can share programs across scenery.
  const backend = renderer.backend;
  const isWebGPU = "isWebGPUBackend" in backend && backend.isWebGPUBackend === true;
  const caps = "capabilities" in backend && backend.capabilities;
  if (!isWebGPU && caps && typeof caps === "object" && "maxUniformBlockSize" in caps) {
    caps.maxUniformBlockSize = 0;
  }
  return Object.assign(renderer, { battleMaterials, isWebGPU });
}

export type BattleRenderer = Awaited<ReturnType<typeof createBattleRenderer>>;
