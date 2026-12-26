import { createGroundRim, projectedFootprint } from "./HexGeometry";
import { marchHeight } from "../../server/hex-board";
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3, type Object3D, type OrthographicCamera } from "three";

export function createOrderFocus(layer: HTMLElement, camera: OrthographicCamera, scene: Object3D) {
  const shade = document.createElement("div");
  shade.className = "ruby-order-focus";
  shade.innerHTML = `<svg width="100%" height="100%" aria-hidden="true">
    <defs>
      <radialGradient id="order-light">
        <stop offset=".45" stop-color="black"/><stop offset="1" stop-opacity="0"/>
      </radialGradient>
      <mask id="order-field" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="white"/>
        <polygon/><polygon/><ellipse fill="url(#order-light)"/><ellipse fill="url(#order-light)"/>
      </mask>
    </defs>
    <rect width="100%" height="100%" fill="#081627" opacity=".39" mask="url(#order-field)"/>
  </svg>`;
  layer.append(shade);
  const roofs = shade.querySelectorAll("ellipse");
  const masks = shade.querySelectorAll("mask polygon");
  const rims: ReturnType<typeof createGroundRim>[] = [];
  let path: InstancedMesh<BoxGeometry, MeshBasicMaterial> | undefined;
  let view = "";
  const clear = () => {
    for (const mesh of rims) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    rims.length = 0;
    if (path) {
      path.removeFromParent();
      path.geometry.dispose();
      path.material.dispose();
      path.dispose();
      path = undefined;
    }
    delete layer.dataset.orderFocus;
  };
  const point = new Vector3();
  return {
    clear,
    show(route: readonly {x:number; z:number}[], friendly: boolean, source: Object3D, target: Object3D) {
      clear();
      rims.push(createGroundRim(source, 0x8edfff), createGroundRim(target, friendly ? 0x72ffad : 0xff957a));
      const poses: Matrix4[] = [];
      let distance = .4;
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1], b = route[i];
        const dx = b.x - a.x, dz = b.z - a.z;
        const length = Math.hypot(dx, dz);
        for (; distance < length; distance += .84) {
          point.set(a.x + dx * distance / length, 0, a.z + dz * distance / length);
          point.y = marchHeight(point) + .13;
          poses.push(new Matrix4().makeRotationY(Math.atan2(dx, dz)).setPosition(point));
        }
        distance -= length;
      }
      path = new InstancedMesh(new BoxGeometry(.16, .06, .42),
        new MeshBasicMaterial({color: 0xffe6a1, toneMapped: false}), poses.length);
      path.name = "order-route";
      path.raycast = () => {};
      for (const [i, pose] of poses.entries()) path.setMatrixAt(i, pose);
      scene.add(...rims, path);
      view = "";
      layer.dataset.orderFocus = "";
    },
    update(width:number, height:number) {
      if (!rims.length) return;
      const key = [width, height, camera.zoom, camera.position.x, camera.position.y, camera.position.z]
        .map(n => Math.round(n * 1000)).join(",");
      if (key === view) return;
      view = key;
      const pixels = height * camera.zoom / (camera.top - camera.bottom);
      roofs.forEach((roof, i) => {
        const site = rims[i].position;
        const kind = rims[i].userData.rimKind;
        const castle = kind === "castle";
        point.copy(site).project(camera);
        roof.setAttribute("cx", String((1 + point.x) * width / 2));
        roof.setAttribute("cy", String((1 - point.y) * height / 2 - pixels * (castle ? 5 : 2)));
        roof.setAttribute("rx", String(pixels * (castle ? 9.5 : 3)));
        roof.setAttribute("ry", String(pixels * (castle ? 9 : 4)));
        masks[i].setAttribute("points", projectedFootprint(camera, width, height, site, kind, site.y));
      });
    },
  };
}
