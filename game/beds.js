// The soil, the plants growing in it, the signs over it and the ring round the bed in reach.
// One of these serves one's own garden, another serves whichever neighbour is being visited.
import * as THREE from "three";
import { seedGeometry, rand, between } from "./flora.js";
import { worldUV } from "./gfx.js";
import { plantHerd, herd, dewOver, tintAt } from "./plants.js";
import { shared, canvasTexture } from "./kit.js";
import { ICONS } from "./icons.js";
import { BEDS } from "./areas.js";
import { baseOf } from "./catalog.js";

export const PER_BED = 15;
const STAGES = ["empty", "seed", "sprout", "bud", "bloom"];

export function soilGeometry(bed, tile) {
  const w = bed.w - 0.08, d = bed.d - 0.08;
  const g = new THREE.PlaneGeometry(w, d, 60, 44).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const edge = Math.min(1, Math.min(w / 2 - Math.abs(x), d / 2 - Math.abs(z)) / 0.3);
    p.setY(i, 0.17 + 0.04 * edge + 0.014 * Math.sin((z / d) * Math.PI * 6 + 1.6) * edge + (rand() - 0.5) * 0.014);
  }
  g.translate(bed.x, 0, bed.z);
  g.computeVertexNormals();
  return worldUV(g, tile);
}

// A round white sign with an icon, pointing down.
const signTexture = (name) =>
  shared(`sign-${name}`, () => {
    let pen;
    const t = canvasTexture(128, 128, (g) => {
      pen = g;
      g.shadowColor = "rgba(40,25,10,.45)";
      g.shadowBlur = 8;
      g.shadowOffsetY = 4;
      g.fillStyle = "#fffaf0";
      g.beginPath(); g.arc(64, 58, 48, 0, 7); g.fill();
      g.beginPath(); g.moveTo(48, 100); g.lineTo(64, 122); g.lineTo(80, 100); g.fill();
    });
    const img = new Image();
    img.onload = () => {
      pen.shadowColor = "transparent";
      pen.drawImage(img, 26, 20, 76, 76);
      t.needsUpdate = true;
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(ICONS[name].replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '));
    return t;
  });

export function makeBeds(env, stage) {
  const { tex, renderer } = env;
  const soil = BEDS.map((b) => {
    const m = new THREE.Mesh(soilGeometry(b, tex.soil.tile), new THREE.MeshStandardMaterial({ map: tex.soil.map, normalMap: tex.soil.normalMap, roughness: 0.95 }));
    m.receiveShadow = true;
    stage.scene.add(m);
    return m;
  });
  const herds = new Map(); // "tulip bloom" -> herd
  const herdFor = (kind, name) => {
    const key = name === "seed" ? name : `${kind} ${name}`;
    if (!herds.has(key)) {
      const made = name === "seed"
        ? herd(stage.scene, [{ far: 1e9, parts: [[shared("seed", seedGeometry), shared("seed-skin", () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }))]] }], { cast: true })
        : plantHerd(stage.scene, kind, name);
      herds.set(key, made);
      stage.herds.push(made);
    }
    return herds.get(key);
  };
  const dew = dewOver(stage.scene);
  stage.herds.push(dew);
  // Where each plant stands in its bed; fixed so nothing jumps between stages.
  const spots = BEDS.map((b) =>
    Array.from({ length: PER_BED }, (_, i) => ({
      x: b.x - 0.92 + (i % 5) * 0.46 + between(-0.07, 0.07),
      z: b.z - 0.52 + Math.floor(i / 5) * 0.52 + between(-0.07, 0.07),
      turn: rand() * 6.3, size: between(0.94, 1.12), lean: between(-0.06, 0.06), u: (i % 5) / 4, v: Math.floor(i / 5) / 2, wobble: rand(),
    })),
  );
  const pop = BEDS.map(() => 1); // growth animation, 0..1
  const dummy = new THREE.Object3D();
  let beds = null;
  function layout() {
    const lists = new Map([...herds.values()].map((h) => [h, []])), blooming = [];
    const growing = pop.some((p) => p < 1);
    beds.forEach((bed, b) => {
      if (!bed.stage) return;
      const name = STAGES[bed.stage], mesh = herdFor(bed.kind, name), k = 0.55 + 0.45 * pop[b];
      if (!lists.has(mesh)) lists.set(mesh, []);
      for (const s of spots[b]) {
        // sunflowers face the path; the others stand any way they like
        const turn = baseOf(bed.kind) === "sun" && bed.stage > 2 ? Math.sign(-BEDS[b].x) * 0.62 + (s.turn / 6.3 - 0.5) * 0.7 : s.turn;
        dummy.position.set(s.x, 0.19, s.z);
        dummy.rotation.set(s.lean, turn, s.lean * 0.7);
        dummy.scale.setScalar(s.size * k);
        dummy.updateMatrix();
        const m = dummy.matrix.clone();
        lists.get(mesh).push([m, bed.stage > 2 ? tintAt(bed.kind, s.u, s.v, s.wobble) : new THREE.Color(1, 1, 1)]);
        if (bed.stage === 4) blooming.push([m, bed.kind]);
      }
    });
    lists.forEach((list, h) => h.set(list));
    if (!growing) dew.set(blooming);
    stage.unsorted = true;
    renderer.shadowMap.needsUpdate = true;
  }

  const bedSigns = BEDS.map((b) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture("water"), depthWrite: false, toneMapped: false, fog: false }));
    s.position.set(b.x, 1.3, b.z);
    s.visible = false;
    stage.overlay.add(s);
    return s;
  });
  signTexture("pick");
  signTexture("sow");
  signTexture("steal");

  // a soft ring of light round the bed in reach
  const ring = (() => {
    const t = shared("ring", () =>
      canvasTexture(384, 288, (g) => {
        g.strokeStyle = "#fff6b0";
        g.shadowColor = "#ffd93b";
        g.shadowBlur = 16;
        g.lineWidth = 9;
        g.beginPath();
        g.roundRect(24, 24, 336, 240, 34);
        g.stroke();
        g.stroke();
      }),
    );
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    m.position.y = 0.075;
    m.visible = false;
    m.renderOrder = 2;
    stage.scene.add(m);
    return m;
  })();

  const boxes = BEDS.map((b) => new THREE.Box3(new THREE.Vector3(b.x - b.w / 2, 0, b.z - b.d / 2), new THREE.Vector3(b.x + b.w / 2, 0.6, b.z + b.d / 2)));

  return {
    spots, boxes,
    // `want(bed)` names the sign a bed should show, or null.
    show(list, want) {
      beds = list;
      beds.forEach((bed, b) => {
        soil[b].material.color.setRGB(1.75, 1.48, 1.22).multiplyScalar(bed.wet ? 0.45 : 1);
        soil[b].material.roughness = bed.wet ? 0.42 : 0.95;
        const w = want(bed);
        bedSigns[b].visible = w !== null;
        if (w) bedSigns[b].material.map = signTexture(w);
      });
      layout();
    },
    pop(b) { pop[b] = 0; },
    mark(b) {
      ring.visible = b >= 0;
      if (b >= 0) ring.position.set(BEDS[b].x, ring.position.y, BEDS[b].z);
    },
    animate(t, dt, camera) {
      let popping = false;
      for (let b = 0; b < pop.length; b++)
        if (pop[b] < 1) { pop[b] = Math.min(1, pop[b] + dt * 2.5); popping = true; }
      if (popping && beds) layout();
      bedSigns.forEach((s, i) => {
        s.position.y = 1.18 + Math.sin(t * 2.4 + i) * 0.06;
        const far = camera.position.distanceTo(s.position);
        s.scale.setScalar(0.4 * Math.min(1, far / 3.8) * THREE.MathUtils.smoothstep(far, 1.6, 2.4) + 1e-4); // not huge up close, gone when right before the eye
      });
      ring.material.opacity = 0.75 + 0.25 * Math.sin(t * 5);
    },
  };
}
