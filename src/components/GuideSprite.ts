import { batchKeep } from "./kingdom-keep-details";
import * as THREE from "three";

/**
 * Rowan, the field guide: a grown forest ranger in a green hood and cloak,
 * rendered in his own transparent canvas from the hips up. He breathes,
 * blinks, follows the cursor with his head and eyes, moves his mouth while
 * talking, and plays a gesture per step.
 */

export type GuideGesture = "wave" | "explain" | "point" | "present" | "cheer";

export type GuideSprite = {
  setTalking: (talking: boolean) => void;
  setGesture: (gesture: GuideGesture) => void;
  /** Cursor position relative to him, -1..1 on each axis (+x right, +y up). */
  setLook: (x: number, y: number) => void;
  resize: () => void;
  dispose: () => void;
};

const SKIN = 0xd7a582;
const HAIR = 0x462e23;
const HOOD = 0x193e36;
const CLOAK = 0x27533f;
const TUNIC = 0x405342;
const LEATHER = 0x6b4a2c;
const GOLD = 0xe0b54a;

// Sculpt in head coordinates so lids, lips and the animated jaw share one surface.
function rangerFace() {
  const face = new THREE.SphereGeometry(1, 144, 108);
  const position = face.attributes.position;
  const color = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  const jaw = position.clone();
  const skin = new THREE.Color(SKIN), hair = new THREE.Color(HAIR);
  const blush = new THREE.Color(0xbc6150), shade = new THREE.Color(0x7f4439);
  const tone = new THREE.Color();
  const smooth = THREE.MathUtils.smoothstep;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) * .39 - .02;
    const front = smooth(position.getZ(i), .1, .65);
    const x = position.getX(i) * (.29 - .029 * smooth(-y, .02, .34));
    const u = Math.abs(x);
    const bump = (cx: number, cy: number, w: number, h: number) =>
      Math.exp(-(((u - cx) / w) ** 2 + ((y - cy) / h) ** 2)) * front;
    const eye = bump(.114, .042, .079, .045);
    const cheek = bump(.157, -.028, .096, .077);
    const tip = bump(0, -.059, .039, .042);
    const wing = bump(.043, -.078, .022, .02);
    const lip = bump(0, -.169, .093, .049);
    const beardLine = -.201 + .126 * smooth(u, .05, .21) + .135 * smooth(u, .2, .27);
    const grain = Math.sin(i * 81.749 + 4.7 * Math.sin(i * 7.7));
    const beard = smooth(beardLine - y + grain * .009, -.034, .024);
    const crease = bump(.113, .078, .065, .009);
    const shadow = bump(.12, .047, .09, .059);
    const underEye = bump(.116, .009, .067, .011);
    const smileLine = bump(.072 - (y+.115)*.63, -.12, .012, .054);
    const z = position.getZ(i) * .294 + .022 * front
      + .043 * bump(0, .008, .038, .121) + .049 * tip + .023 * wing
      + .031 * bump(.104, .109, .105, .034) - .028 * eye + .029 * cheek
      - .007 * crease - .005 * smileLine + .005 * underEye
      + .035 * lip + .079 * bump(0, -.307, .165, .078) + .016 * beard * front;
    position.setXYZ(i, x, y, z);
    jaw.setXYZ(i, x, y - .04 * smooth(-y, .145, .24), z);
    tone.copy(skin).lerp(blush, .39 * cheek + .48 * tip + .44 * wing)
      .lerp(shade, .8 * shadow + .32 * crease + .32 * underEye + .29 * smileLine +
        .65 * bump(.032, -.091, .03, .015) + .64 * lip)
      .lerp(hair, beard)
      .multiplyScalar((1 - .55 * smooth(u, .175, .3) - .31 * smooth(y, .13, .25)) *
        (1 + grain * (.021 + beard * .23)));
    color.setXYZ(i, tone.r, tone.g, tone.b);
  }
  face.setAttribute("color", color);
  face.morphAttributes.position = [jaw];
  face.computeVertexNormals();
  return face;
}

export const createGuideSprite = (canvas: HTMLCanvasElement): GuideSprite | null => {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(2, Math.max(canvas.clientWidth < 220 ? 1.5 : 1, window.devicePixelRatio || 1)));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.76, 3.92);
  camera.lookAt(0, 0.63, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa97b6d, 1.22));
  const key = new THREE.DirectionalLight(0xffebd2, 2.68);
  key.position.set(-4.2, 3.6, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc2e7ff, 2.05);
  rim.position.set(3, 2, -3);
  scene.add(rim);

  const disposables: { dispose: () => void }[] = [];
  const mat = (color: number, options: THREE.MeshStandardMaterialParameters = {}) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...options });
    disposables.push(material);
    return material;
  };
  const basic = (color: number) => {
    const material = new THREE.MeshBasicMaterial({ color });
    disposables.push(material);
    return material;
  };
  const mesh = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const lathe = (points: [number, number][], segments = 32) =>
    new THREE.LatheGeometry(
      new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(24),
      segments,
    );

  const skin = mat(SKIN, { roughness: 0.62 });
  const hair = mat(HAIR, { roughness: 0.8 });
  const hood = mat(HOOD, { side: THREE.DoubleSide });
  const cloak = mat(CLOAK, { side: THREE.DoubleSide });
  const tunic = mat(TUNIC);
  const leather = mat(LEATHER, { roughness: 0.55 });
  const gold = mat(GOLD, { metalness: 0.8, roughness: 0.3 });

  // A shared woven surface catches the key light at the collar and hood folds.
  const weave = new Uint8Array(128 * 128);
  for (let i = 0; i < weave.length; i++) {
    const x = i % 128, y = Math.floor(i / 128);
    weave[i] = 175 + ((x + y * 3) % 4) * 15 + 26 * Math.sin(i * 9.713);
  }
  const wool = new THREE.DataTexture(weave, 128, 128, THREE.RedFormat);
  wool.wrapS = wool.wrapT = THREE.RepeatWrapping;
  wool.magFilter = THREE.LinearFilter;
  wool.minFilter = THREE.LinearMipmapLinearFilter;
  wool.generateMipmaps = true;
  wool.needsUpdate = true;
  disposables.push(wool);
  for (const cloth of [tunic, cloak, hood]) {
    cloth.bumpMap = wool;
    cloth.bumpScale = .016;
  }

  const rowan = new THREE.Group();
  rowan.position.y = -0.18;
  scene.add(rowan);

  // ----- Torso: broad shoulders tapering to a belted waist -----
  const body = new THREE.Group();
  rowan.add(body);
  const torso = mesh(
    body,
    lathe([
      [0.34, -1.25],
      [0.31, -0.72],
      [0.35, -0.42],
      [0.47, -0.02],
      [0.5, 0.2],
      [0.4, 0.4],
      [0.15, 0.5],
    ]),
    tunic,
  );
  torso.scale.z = 0.62;
  // Lacing down the tunic front.
  for (let i = 0; i < 4; i++) {
    const lace = mesh(body, new THREE.BoxGeometry(0.14, 0.018, 0.02), leather, 0, 0.18 - i * 0.13, 0.355 - i * 0.012);
    lace.rotation.z = i % 2 ? 0.5 : -0.5;
  }
  const belt = mesh(body, new THREE.TorusGeometry(0.32, 0.055, 8, 28), leather, 0, -0.7, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.64, 1);
  // Baldric strap across the chest for the quiver.
  const strap = new THREE.Group();
  strap.position.set(.065, -.172, .35);
  strap.rotation.set(-.07, 0, .62);
  body.add(strap);
  mesh(strap, new THREE.BoxGeometry(.116, 1.25, .032), leather);
  const stitch = mat(0xad8053);
  for (const side of [-1, 1]) {
    mesh(strap, new THREE.BoxGeometry(.006, 1.22, .005), stitch, side * .047, 0, .017);
    mesh(strap, new THREE.BoxGeometry(.012, .145, .019), gold, side * .065, .018, .021);
    mesh(strap, new THREE.BoxGeometry(.133, .012, .019), gold, 0, .018 + side * .066, .021);
  }
  mesh(strap, new THREE.BoxGeometry(.009, .074, .015), gold, 0, .054, .03);
  mesh(body, new THREE.BoxGeometry(0.14, 0.13, 0.05), gold, 0, -0.7, 0.22);
  // Shoulder mantle of the cloak, with a leaf clasp.
  const mantle = mesh(
    body,
    lathe([
      [0.17, 0.57],
      [0.4, 0.5],
      [0.57, 0.36],
      [0.6, 0.2],
    ], 96),
    cloak,
  );
  // Gather the mantle near the clasp and let the folds widen at the hem.
  const drape = mantle.geometry.attributes.position;
  for (let i = 0; i < drape.count; i++) {
    const x = drape.getX(i), y = drape.getY(i), z = drape.getZ(i);
    const angle = Math.atan2(x, z);
    const fold = (.57 - y) * (.063 * Math.sin(angle * 12 + y * 5) + .035 * Math.cos(angle * 7));
    drape.setXYZ(i, x * (1 + fold), y + fold * .42, z * (1 + fold));
  }
  mantle.geometry.computeVertexNormals();
  mantle.scale.z = 0.72;
  // A stitched wool collar folds around the neck and fastens at the breast.
  const edging = mat(0xb59960, { roughness: .66 });
  const lining = mat(0x132f2c);
  function seam(parent: THREE.Object3D, points: number[][], radius: number, surface: THREE.Material) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x,y,z]) => new THREE.Vector3(x,y,z)));
    const steps = Math.max(6, Math.ceil(curve.getLength() * 24));
    return mesh(parent, new THREE.TubeGeometry(curve, steps, radius, 6, false), surface);
  }
  for (const side of [-1,1]) {
    seam(body, [[side*.59,.26,.14],[side*.39,.21,.365],[side*.15,.27,.41],[0,.35,.42]], .016, edging);
    seam(body, [[side*.41,.59,-.06],[side*.37,.53,.22],[side*.18,.44,.36],[0,.36,.42]], .078, hood);
    seam(body, [[side*.37,.45,.26],[side*.24,.36,.37],[0,.31,.43]], .024, lining);
  }
  mesh(body, new THREE.TorusGeometry(.084,.013,8,24), edging, 0,.35,.488);
  const clasp = mesh(body, new THREE.SphereGeometry(0.07, 12, 10), gold, 0, 0.355, 0.49);
  clasp.scale.set(0.7, 1.2, 0.4);
  batchKeep(body);
  // Cloak hanging down his back.
  const back = mesh(body, new THREE.PlaneGeometry(1.0, 1.7, 6, 8), cloak, 0, -0.55, -0.36);
  back.rotation.x = 0.1;
  mesh(body, new THREE.CylinderGeometry(0.13, 0.16, 0.2, 14), skin, 0, 0.56, 0);

  // Quiver over his right shoulder.
  const quiver = new THREE.Group();
  quiver.position.set(-0.3, 0.3, -0.36);
  quiver.rotation.z = 0.5;
  body.add(quiver);
  mesh(quiver, new THREE.CylinderGeometry(0.1, 0.085, 0.8, 12), leather);
  for (let i = 0; i < 3; i++) {
    mesh(quiver, new THREE.CylinderGeometry(0.012, 0.012, 0.34, 5), mat(0xd9c28a), -0.04 + i * 0.04, 0.55, i % 2 ? 0.03 : -0.02);
    const fletch = mesh(quiver, new THREE.ConeGeometry(0.035, 0.13, 4), mat(i % 2 ? 0xf2efe2 : 0xb23b3b), -0.04 + i * 0.04, 0.72, i % 2 ? 0.03 : -0.02);
    fletch.rotation.x = Math.PI;
  }

  // Arms: shoulder pivot -> elbow pivot -> hand.
  type Arm = { shoulder: THREE.Group; elbow: THREE.Group; side: number; wrist: THREE.Group; fingers: THREE.Group[] };
  const buildArm = (side: number): Arm => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.46, 0.3, 0);
    body.add(shoulder);
    mesh(shoulder, new THREE.SphereGeometry(0.13, 14, 12), tunic);
    mesh(shoulder, new THREE.CapsuleGeometry(0.1, 0.34, 5, 12), tunic, 0, -0.27, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.52;
    shoulder.add(elbow);
    mesh(elbow, new THREE.SphereGeometry(0.095, 12, 10), tunic);
    mesh(elbow, new THREE.CapsuleGeometry(0.078, 0.3, 5, 12), skin, 0, -0.22, 0);
    // Leather bracer.
    mesh(elbow, new THREE.CylinderGeometry(0.092, 0.084, 0.24, 14), leather, 0, -0.24, 0);
    for (const y of [-.13,-.34]) {
      mesh(elbow, new THREE.CylinderGeometry(.095,.094,.022,16), stitch, 0, y);
    }
    const wrist = new THREE.Group();
    wrist.position.y = -.41;
    elbow.add(wrist);
    const palm = mesh(wrist, new THREE.SphereGeometry(1,16,12), leather, 0,-.068,0);
    palm.scale.set(.093,.116,.051);
    const thumb = mesh(wrist, new THREE.CapsuleGeometry(.028,.073,5,10), skin, side*.092,-.082,0);
    thumb.rotation.z = side*.68;
    const fingers = [.071,.094,.102,.09].map((length,i) => {
      const digit = new THREE.Group();
      digit.position.set(side*(i-1.5)*.04, -.133 + (i===0 ? .014 : 0), 0);
      wrist.add(digit);
      mesh(digit, new THREE.CapsuleGeometry(.021,length,5,10), skin, 0,-length*.5,0);
      return digit;
    });
    return { shoulder, elbow, side, wrist, fingers };
  };
  const arms = [buildArm(-1), buildArm(1)];

  // ----- Head: adult proportions, hood up -----
  const head = new THREE.Group();
  head.position.y = 0.97;
  head.scale.setScalar(1.14);
  rowan.add(head);
  const face = mesh(head, rangerFace(), mat(0xffffff, { vertexColors: true, roughness: .75 }));
  // Hair at the brow, under the hood.
  const fringe = mesh(head, new THREE.SphereGeometry(0.335, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.3), hair, 0, 0.03, 0.01);
  fringe.rotation.x = .03;
  const chestnut = mat(0x68422f);
  for (const side of [-1, 1]) {
    seam(head, [[side*.15,.257,.19],[side*.232,.185,.165],[side*.257,.021,.135]], .047, hair);
    seam(head, [[side*.139,.282,.18],[side*.214,.21,.199],[side*.25,.144,.162]], .009, chestnut);
  }
  seam(head, [[-.19,.229,.164],[-.063,.211,.267],[.09,.239,.238],[.16,.284,.162]], .035, hair);
  seam(head, [[-.19,.225,.185],[-.063,.211,.30],[.09,.242,.268],[.15,.266,.193]], .006, chestnut);
  // Taper the brow, hair and moustache into individual locks.
  const locks = new THREE.Group();
  head.add(locks);
  function lock(points: number[][], radius: number, surface: THREE.Material) {
    const strand = seam(locks, points, radius, surface);
    const tube = strand.geometry as THREE.TubeGeometry;
    const { path, tubularSegments, radialSegments } = tube.parameters;
    const vertices = tube.attributes.position;
    const v = new THREE.Vector3();
    for (let i=0; i<=tubularSegments; i++) {
      const t = i / tubularSegments;
      const center = path.getPointAt(t);
      const weight = (.43 + .57*Math.sin(Math.PI*t)) * (1 - t**4);
      for (let j=0; j<=radialSegments; j++) {
        const index = i*(radialSegments+1)+j;
        v.fromBufferAttribute(vertices,index).lerp(center,1-weight);
        vertices.setXYZ(index,v.x,v.y,v.z);
      }
    }
    tube.computeVertexNormals();
  }
  for (let i = 0; i < 7; i++) {
    const offset = i * .008;
    lock([[.156,.27+offset,.185],[.045,.212+offset,.299-offset*.43],
      [-.092,.197+offset,.291-offset*.35],[-.205,.213+offset,.183]],.009,i%3===0 ? chestnut : hair);
  }
  const eyes: { group: THREE.Group; iris: THREE.Group }[] = [];
  const lid = mat(0x904637);
  const lowerLip = mat(0x975545);
  for (const side of [-1, 1]) {
    const group = new THREE.Group();
    group.position.set(side * .112, .045, .284);
    group.rotation.y = side * .3;
    head.add(group);
    const white = mesh(group, new THREE.SphereGeometry(1, 20, 12), mat(0xcdbca7));
    white.scale.set(.062, .024, .021);
    const iris = new THREE.Group();
    iris.position.z = .022;
    group.add(iris);
    mesh(iris, new THREE.CircleGeometry(.025, 20), basic(0x233529));
    mesh(iris, new THREE.CircleGeometry(.021, 20), basic(0x68764b), 0, 0, .001);
    mesh(iris, new THREE.CircleGeometry(.014, 16), basic(0x101810), 0, 0, .002);
    mesh(iris, new THREE.CircleGeometry(.005, 8), basic(0xffefcf), -.008, .008, .003);
    seam(group, [[-.061,0,0],[0,.023,.022],[.061,0,0]], .006, hair);
    seam(group, [[-.06,0,0],[0,-.022,.018],[.06,0,0]], .005, lid);
    eyes.push({ group, iris });
    lock([[side*.038,.103,.318],[side*.108,.121,.301],[side*.157,.114,.269],[side*.205,.09,.224]],.016,hair);
    lock([[side*.055,.11,.323],[side*.131,.128,.29],[side*.187,.101,.245]],.005,chestnut);
    lock([[0,-.126,.339],[side*.052,-.125,.327],[side*.091,-.154,.298],[side*.12,-.203,.247]],.026,hair);
    for (let i=0; i<5; i++) {
      const x=i*.009;
      lock([[side*x,-.121,.344],[side*(.045+x),-.135,.349-x*.62],
        [side*(.082+x),-.169+x*.47,.279-x*.4]],.005,i%3 ? hair : chestnut);
    }
    lock([[side*.019,-.086,.355],[side*.034,-.09,.35],[side*.055,-.084,.333]],.005,lid);
  }

  const mouth = mesh(head, new THREE.SphereGeometry(1, 24, 12), basic(0x361818), 0, -.166, .339);
  seam(head, [[-.079,-.154,.305],[0,-.165,.338],[.079,-.154,.305]], .005, basic(0x4c2320));
  const lip = seam(head, [[-.081,-.155,.302],[0,-.179,.343],[.081,-.155,.302]], .011, lowerLip);

  // Hood: open at the front, with a soft peak at the back.
  const hoodGap = 1.89;
  const hoodShell = mesh(
    head,
    new THREE.SphereGeometry(0.43, 32, 22, Math.PI / 2 + hoodGap / 2, Math.PI * 2 - hoodGap),
    hood,
    0,
    0.04,
    -0.09,
  );
  hoodShell.scale.set(1, 1.08, 1.02);
  // Pull the shell forward under the trim so the lining stays closed on turns.
  const shell = hoodShell.geometry.attributes.position;
  for (let i = 0; i < shell.count; i++) {
    const y = shell.getY(i), z = shell.getZ(i);
    const fold = .013 * Math.sin(shell.getX(i) * 42 + y * 6);
    shell.setZ(i, z + fold + .105 * THREE.MathUtils.smoothstep(z, -.11, .21));
  }
  hoodShell.geometry.computeVertexNormals();
  const hoodPeak = mesh(head, new THREE.ConeGeometry(0.2, 0.42, 14), hood, 0, 0.3, -0.36);
  hoodPeak.rotation.x = -1.9;
  for (const side of [-1,1]) {
    const edge = [[0,.394,.21],[side*.22,.33,.224],[side*.324,.15,.192],
      [side*.342,-.05,.217],[side*.29,-.31,.199],[side*.22,-.413,.19]];
    seam(head, edge, .062, hood);
    seam(head, edge.map(([x,y,z]) => [x*.91,y*.9,z-.022]), .049, lining);
    seam(head, edge.map(([x,y,z]) => [x,y,z+.062]), .009, edging);
  }
  mesh(head, new THREE.SphereGeometry(.064, 16, 10), hood, 0,.392,.209);
  const scarf = mesh(head, new THREE.SphereGeometry(1, 24, 12), lining, 0, -.354, .052);
  scarf.scale.set(.284,.132,.153);
  // ----- Animation -----
  let talking = false;
  let gesture: GuideGesture = "wave";
  let gestureStarted = performance.now() / 1000;
  batchKeep(head);
  scene.traverse(part => {
    if (part instanceof THREE.Mesh) disposables.push(part.geometry);
  });
  const look = { x: 0, y: 0 };
  const lookNow = { x: 0, y: 0 };
  let mouthOpen = 0;
  let nextBlink = 1.5;
  let blink = 0;
  let frame = 0;
  let last = performance.now() / 1000 - .04;
  const pose = { lz: 0.28, lx: 0, le: -0.2, rz: 0.28, rx: 0, re: -0.2, lift: 0 };

  const resize = () => {
    const width = canvas.clientWidth || 240;
    const height = canvas.clientHeight || 280;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.zoom = Math.min(1, camera.aspect / .82);
    camera.updateProjectionMatrix();
  };
  resize();

  const tick = () => {
    frame = requestAnimationFrame(tick);
    const time = performance.now() / 1000;
    if (time - last < 1 / 32) return;
    const dt = Math.min(0.05, time - last);
    last = time;
    const g = time - gestureStarted;

    // Target arm pose. Z lifts an arm outward, X swings it forward, E bends
    // the elbow.
    const target = { lz: 0.28, lx: -0.05, le: -0.3, rz: 0.28, rx: -0.05, re: -0.3, lift: 0 };
    if (gesture === "wave") {
      // A relaxed open-hand greeting.
      target.rz = 0.08;
      target.rx = -1.2;
      target.re = -1.85;
    } else if (gesture === "explain") {
      target.lz = 0.13 + Math.sin(time * 2.1) * 0.06;
      target.rz = 0.13 + Math.sin(time * 2.1 + 1.6) * 0.06;
      target.lx = target.rx = -0.7;
      target.le = -1.58 + Math.sin(time * 2.6) * 0.15;
      target.re = -1.58 + Math.sin(time * 2.6 + 1) * 0.15;
    } else if (gesture === "point") {
      // One arm out across the field, the other resting on his belt.
      target.rz = 0.06 + Math.sin(time * 2.4) * 0.03;
      target.rx = -.86;
      target.re = -1.93;
      target.lz = 0.55;
      target.le = -1.35;
    } else if (gesture === "present") {
      // An open hand lifted toward the top of the screen.
      target.rz = 0.15 + Math.sin(time * 1.8) * 0.03;
      target.rx = -1.04;
      target.re = -1.8;
      target.lz = 0.35;
      target.le = -0.6;
    } else {
      // A raised fist and a nod.
      target.rz = .12;
      target.rx = -1.3;
      target.re = -1.84 + Math.sin(g * 9) * 0.14;
      target.lz = 0.3;
      target.lift = Math.max(0, Math.sin(g * 5)) * 0.06;
    }
    const k = 1 - Math.exp(-dt * 9);
    (Object.keys(pose) as (keyof typeof pose)[]).forEach((key) => {
      pose[key] += (target[key] - pose[key]) * k;
    });
    arms[0].shoulder.rotation.set(pose.lx, 0, -pose.lz);
    arms[0].elbow.rotation.set(pose.le, 0, 0);
    arms[1].shoulder.rotation.set(pose.rx, 0, pose.rz);
    arms[1].elbow.rotation.set(pose.re, 0, 0);

    for (const {side,wrist,fingers} of arms) {
      const wave = side > 0 && gesture === "wave";
      const point = side > 0 && gesture === "point";
      const angle = wave ? Math.sin(time * 5.5) * .35 : point ? .24 : -.34 * side;
      wrist.rotation.z += (angle - wrist.rotation.z) * k;
      wrist.rotation.y += ((gesture === "explain" ? side*.72 : 0) - wrist.rotation.y) * k;
      fingers.forEach((digit,i) => {
        const closed = gesture === "cheer" || (point && i !== 3);
        const bend = closed ? 2.18 : gesture === "explain" ? .32 : .08;
        digit.rotation.x += (bend - digit.rotation.x) * k;
        digit.rotation.z = side*(i-1.5)*(closed ? .02 : .1);
      });
    }

    // Breathing and a slow shift of weight.
    const breath = Math.sin(time * 1.5);
    body.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1 + breath * 0.02);
    rowan.position.y = -0.18 + pose.lift;
    rowan.rotation.z = Math.sin(time * 0.7) * 0.015;
    body.rotation.y = Math.sin(time * 0.6) * 0.06 + lookNow.x * 0.18;

    // Head and eyes follow the cursor.
    lookNow.x += (look.x - lookNow.x) * (1 - Math.exp(-dt * 6));
    lookNow.y += (look.y - lookNow.y) * (1 - Math.exp(-dt * 6));
    head.rotation.y = lookNow.x * 0.5;
    head.rotation.x = -lookNow.y * 0.32 + (talking ? Math.sin(time * 5) * 0.03 : 0);
    head.rotation.z = -lookNow.x * 0.05;
    for (const eye of eyes) {
      eye.iris.position.x = lookNow.x * 0.009;
      eye.iris.position.y = lookNow.y * 0.006;
    }

    // Blink.
    nextBlink -= dt;
    if (nextBlink <= 0) {
      blink = 1;
      nextBlink = 2.5 + Math.random() * 3.5;
    }
    blink = Math.max(0, blink - dt * 7);
    const openness = 1 - Math.sin(Math.min(1, blink) * Math.PI) * 0.9;
    for (const eye of eyes) eye.group.scale.y = openness;

    // Mouth moves in uneven syllables while he talks.
    const want = talking
      ? 0.3 + 0.7 * Math.abs(Math.sin(time * 11) * Math.sin(time * 3.7 + 1))
      : 0;
    mouthOpen += (want - mouthOpen) * (1 - Math.exp(-dt * 20));
    mouth.scale.set(.073, .006 + mouthOpen * .024, .009);
    mouth.position.y = -.166 - mouthOpen * .012;
    lip.position.y = -mouthOpen * .035;
    face.morphTargetInfluences![0] = mouthOpen;

    // The cloak stirs a little.
    back.rotation.x = 0.1 + Math.sin(time * 1.2) * 0.03;

    renderer.render(scene, camera);
  };
  tick();

  return {
    setTalking: (value) => {
      talking = value;
    },
    setGesture: (value) => {
      if (value === gesture) return;
      gesture = value;
      gestureStarted = performance.now() / 1000;
    },
    setLook: (x, y) => {
      look.x = THREE.MathUtils.clamp(x, -1, 1);
      look.y = THREE.MathUtils.clamp(y, -1, 1);
    },
    resize,
    dispose: () => {
      cancelAnimationFrame(frame);
      disposables.forEach((item) => item.dispose());
      // No forceContextLoss here: React can remount on the same canvas, and a
      // killed context would leave him blank.
      renderer.dispose();
    },
  };
};
