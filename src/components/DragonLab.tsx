import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { playDragonStrike, preloadDragon } from "../dragonStrike";
import { spawnMonumentImpact } from "../monumentImpact";
import { addHomeHouse, addStationVariant } from "./KingdomModels";
import "./dragon-lab.css";

type DragonIdea = {
  id: string;
  title: string;
  blurb: string;
  ready: boolean;
};

const IDEAS: DragonIdea[] = [
  {
    id: "winged",
    title: "Winged western",
    blurb: "Fiery Clash-style dragon — jagged faceted hide, ivory horns, bat wings, cream belly, dive strike. Live in match.",
    ready: true,
  },
  {
    id: "previous",
    title: "Previous dragon",
    blurb: "The old long Chinese parade dragon. Still available to compare.",
    ready: true,
  },
  {
    id: "pack",
    title: "Dragon pack",
    blurb: "Three smaller dragons peel from your keep and hit her outpost together.",
    ready: false,
  },
];

const makeMaterial = (color: number) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0.08,
    flatShading: true,
  });

/**
 * Bare-site only. Preview the current dragon attack on a real monument mesh
 * with impact rubble and fire particles — not a float-by.
 */
export const DragonLab = ({ onClose }: { onClose: () => void }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const playRef = useRef<() => void>(() => {});
  const [tab, setTab] = useState("winged");
  const [busy, setBusy] = useState(false);
  const idea = IDEAS.find((entry) => entry.id === tab) ?? IDEAS[0];
  const tabRef = useRef(tab);
  tabRef.current = tab;

  useEffect(() => {
    preloadDragon();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x3a1a28);
    scene.fog = new THREE.Fog(0x3a1a28, 28, 58);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x5e7d48, flatShading: true }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const light = new THREE.DirectionalLight(0xffe6c0, 1.15);
    light.position.set(10, 18, 8);
    light.castShadow = true;
    scene.add(light);
    scene.add(new THREE.AmbientLight(0x6a4a58, 0.55));

    const outpost = new THREE.Group();
    outpost.position.set(4, 0, 0);
    scene.add(outpost);
    addStationVariant(outpost, makeMaterial, 1);

    const home = new THREE.Group();
    home.position.set(-5, 0, -2);
    scene.add(home);
    addHomeHouse(home, makeMaterial, 0x627492);

    const camera = new THREE.OrthographicCamera(-11, 11, 7.5, -7.5, 0.1, 80);
    camera.position.set(16, 14, 16);
    camera.lookAt(0, 1.2, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    let flight: { update: (dt: number) => boolean } | null = null;
    let impact: { update: (time: number, dt: number) => boolean } | null = null;
    let frame = 0;
    let last = performance.now() * 0.001;
    let playing = false;

    const setPlaying = (next: boolean) => {
      playing = next;
      setBusy(next);
    };

    playRef.current = () => {
      if (playing) return;
      setPlaying(true);
      const from = new THREE.Vector3(-10, 0, 6);
      const to = outpost.position.clone();
      const kind = tabRef.current === "previous" ? "chinese" : "winged";
      void playDragonStrike(
        scene,
        from,
        to,
        () => {
          const at = to.clone();
          at.y += 1.4;
          impact = spawnMonumentImpact(scene, at, {
            building: outpost,
            intensity: 1.35,
            stone: 0x6a5a4a,
            dust: 0xc4a070,
          });
        },
        kind,
      ).then((next) => {
        flight = next;
        if (!next) setPlaying(false);
      });
    };

    const animate = () => {
      frame = requestAnimationFrame(animate);
      const time = performance.now() * 0.001;
      const dt = Math.min(0.05, Math.max(0, time - last));
      last = time;
      if (flight && !flight.update(dt)) {
        flight = null;
        setPlaying(false);
      }
      if (impact && !impact.update(time, dt)) impact = null;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <section className="dragon-lab" aria-label="Dragon preview" onClick={onClose}>
      <div className="dragon-lab-card" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="dragon-lab-close" onClick={onClose} aria-label="Close">
          ×
        </button>
        <header>
          <span>🐉</span>
          <div>
            <h2>DRAGON LAB</h2>
            <p>Bare site only · pick an idea · play the attack on an outpost</p>
          </div>
        </header>
        <div className="dragon-lab-tabs" role="tablist">
          {IDEAS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={tab === entry.id}
              className={tab === entry.id ? "on" : ""}
              onClick={() => setTab(entry.id)}
            >
              {entry.title}
              {!entry.ready && <i>soon</i>}
            </button>
          ))}
        </div>
        <p className="dragon-lab-blurb">{idea.blurb}</p>
        <div ref={hostRef} className="dragon-lab-stage" aria-hidden="true" />
        <div className="dragon-lab-actions">
          <button
            type="button"
            className="primary"
            disabled={!idea.ready || busy}
            onClick={() => playRef.current()}
          >
            {busy ? "ATTACKING…" : idea.ready ? "PLAY ATTACK ON OUTPOST" : "NOT BUILT YET"}
          </button>
        </div>
      </div>
    </section>
  );
};
