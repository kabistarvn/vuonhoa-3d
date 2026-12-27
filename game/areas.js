// The places: a garden (one's own, or a neighbour's), the flower square, the butterfly meadow
// and the arranging table.
import * as THREE from "three";
import { between, rand, petal, lotus, mergeGeometries } from "./flora.js";
import { stand } from "./models.js";
import { glow, patch } from "./gfx.js";
import { makeStage, canvasTexture, shared, paintColor, plankUV } from "./kit.js";
import { cut, wildHerd, tintAt } from "./plants.js";
import { beams, pollen } from "./air.js";
import { fountain } from "./fountain.js";
import { BUTTERFLIES } from "./rules.js";
import { LANDS } from "./catalog.js";

export const BEDS = [
  [-2.15, 2.0], [2.15, 2.0], [-2.15, -0.35], [2.15, -0.35],
  [-2.15, -2.7], [2.15, -2.7], [-2.15, -5.05], [2.15, -5.05],
].map(([x, z]) => ({ x, z, w: 2.5, d: 1.8 }));
const POND = { x: 3.55, z: 4.5, r: 0.85 };

const up = new THREE.Vector3(0, 1, 0);

// A wooden name board, readable from a few steps away.
export function board(stage, text, x, y, z, turn, width = 1.5) {
  const map = canvasTexture(512, 160, (g) => {
    const wood = g.createLinearGradient(0, 0, 0, 160);
    wood.addColorStop(0, "#b9793f");
    wood.addColorStop(1, "#8a5228");
    g.fillStyle = wood;
    g.beginPath();
    g.roundRect(6, 6, 500, 148, 40);
    g.fill();
    g.strokeStyle = "#ffe7b4";
    g.lineWidth = 7;
    g.beginPath();
    g.roundRect(20, 20, 472, 120, 28);
    g.stroke();
    g.fillStyle = "#fff6dc";
    g.font = "900 62px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(60,25,0,.6)";
    g.shadowOffsetY = 4;
    g.fillText(text, 256, 84, 440);
  });
  const shape = new THREE.PlaneGeometry(width, width * 0.3125);
  const paint = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.42 });
  for (const face of [turn, turn + Math.PI]) {
    const mesh = new THREE.Mesh(shape, paint);
    mesh.position.set(x + Math.sin(face) * 0.006, y, z + Math.cos(face) * 0.006);
    mesh.rotation.y = face;
    stage.scene.add(stage.still(mesh, true, false));
  }
}

// A rose arch one walks through to go elsewhere.
function gate(stage, { x, z, turn = 0, label, short, run, sign = true }) {
  stage.prop("arch", { x, z, height: 2.8, turn });
  (stage.tall ??= []).push([x, z, 1.15]); // the camera stays out of the roses
  const side = [Math.cos(turn) * 0.84, -Math.sin(turn) * 0.84];
  for (const s of [-1, 1]) stage.obstacles.push([x + side[0] * s, z + side[1] * s, 0.16]);
  if (sign) board(stage, label, x, 3.0, z, turn);
  stage.spots.push({ x, z, r: 1.35, icon: "gate", label: short, run, portal: true });
}

function mailbox(stage, x, z, run) {
  stage.plank(0.09, 0.8, 0.09, x, 0.4, z, "y");
  stage.white(0.34, 0.24, 0.46, x, 0.92, z, "z", 0, 0xff7f9a);
  stage.white(0.37, 0.05, 0.49, x, 1.06, z, "z", 0, 0xffd6e0);
  stage.white(0.03, 0.2, 0.03, x + 0.2, 1.08, z + 0.08, "y", 0, 0xffd23f);
  stage.white(0.03, 0.08, 0.13, x + 0.2, 1.15, z + 0.13, "z", 0, 0xffd23f);
  stage.obstacles.push([x, z, 0.22]);
  stage.spots.push({ x, z, r: 1.2, icon: "mail", label: "Hòm thư", run });
}

// ---------------------------------------------------------------- a garden
export function buildGarden(env, { guest = null, land = 0, go, open }) {
  const { end, half } = LANDS[land], more = land > 0; // the yard one has added in front
  const inYard = (x, z, out = 0) => more && z > 7.2 && z < end + out && Math.abs(x) < half + out;
  const stage = makeStage(env, { name: guest ? "visit" : "garden", area: { x0: -12, x1: 12, z0: -18, z1: Math.max(12, end + 4) }, flat: { x0: -7 - half + 4.36, x1: 7 + half - 4.36, z0: -14, z1: end + 5.7 } });
  if (more) { // the sun's shadow has to reach the new ground too
    const reach = 17 + (end - 7.3) / 2, middle = -2 + (end - 7.3) / 2;
    stage.sun.position.z += middle - stage.sun.target.position.z;
    stage.sun.target.position.z = middle;
    Object.assign(stage.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
  }
  stage.inside = (x, z) => (Math.abs(x) < 4.0 && z > -7.9 && z < (more ? 7.9 : 7.0) && (!guest || Math.hypot(x - POND.x, z - POND.z) > POND.r + 0.24))
    || (more && Math.abs(x) < half - 0.36 && z > 7.66 && z < end - 0.36);
  stage.exit = end - 0.7;
  stage.walls = BEDS.map((b) => [b.x, b.z, b.w / 2, b.d / 2]);
  stage.tall = guest ? [] : [[0, -8.9, 1.7]];
  stage.ground({ rects: [[0, (end + 0.7 - 8.4) / 2, 0.66, (end + 0.7 + 8.4) / 2], ...BEDS.map((b) => [b.x, b.z, b.w / 2 + 0.1, b.d / 2 + 0.1])] });

  for (let z = end + 0.2; z > -7.9; z -= 0.56) {
    const shift = between(-0.09, 0.09);
    stage.flag(-0.27 + shift, z + between(-0.05, 0.05), between(0.24, 0.29), 0.92);
    stage.flag(0.29 + shift, z - 0.22 + between(-0.05, 0.05), between(0.21, 0.27), 0.95);
  }
  for (const z of [0.83, -1.52, -3.88])
    for (const s of [-1, 1])
      for (let x = 0.95; x < 3.4; x += 0.5) stage.flag(s * x + between(-0.04, 0.04), z + between(-0.04, 0.04), between(0.16, 0.2), 0.85);

  for (const bed of BEDS) stage.frame(bed);
  if (more) for (const s of [-1, 1]) stage.fence([[s * 4.36, -10.6], [s * 4.36, 7.3], [s * half, 7.3], [s * half, end], [s * 0.95, end]]);
  if (more) stage.fence([[-4.36, -10.6], [4.36, -10.6]]);
  else stage.fence([[-4.36, 7.3], [-4.36, -10.6], [4.36, -10.6], [4.36, 7.3]], guest ? guest.tint : 0xffffff);

  // trees: a neighbour's garden has its own mix
  const pink = (i) => (guest ? (i + Math.round(guest.hue * 10)) % 3 === 0 : [0, 1, 5, 10, 17].includes(i));
  [[-6.0, -5.2, 1.15], [6.1, -7.6, 1.25], [-6.2, 1.2, 0.95], [6.4, -0.8, 1.0], [-3.6, -13.2, 1.4], [3.0, -13.8, 1.35],
    [-8.6, -10.5, 1.5], [8.8, -12, 1.6], [0, -16, 1.7], [-10, -3, 1.3], [10, 3, 1.1], [-7.5, 9, 1.0], [7.2, 10, 1.1],
    [-13, -15, 1.6], [14, -18, 1.8], [-6.5, -21, 1.6], [7, -23, 1.7], [-17, -6, 1.7], [17, -5, 1.6], [-15, 7, 1.5], [15, 11, 1.4]]
    .forEach(([x, z, s], i) => stage.tree(more && z > 5 ? Math.sign(x) * Math.max(Math.abs(x), half + 2.4) : x, z, pink(i), s));
  for (let z = more ? 6.6 : 8; z > -11; z -= 0.82)
    for (const s of [-1, 1]) stage.bush(s * between(4.85, 5.15), z + between(-0.2, 0.2), between(0.4, 0.58), rand() < 0.35);
  if (more) for (const s of [-1, 1]) {
    for (let z = 7.6; z < end; z += 0.86) stage.bush(s * (half + between(0.5, 0.8)), z, between(0.4, 0.58), rand() < 0.35);
    for (let x = 1.9; x < half; x += 0.9) stage.bush(s * x, end + between(0.55, 0.8), between(0.4, 0.55), rand() < 0.35);
    stage.tree(s * (half + 2.6), end - 1.5, s > 0, 1.2);
    stage.tree(s * 4.2, end + 4.4, s < 0, 1.35);
  }
  for (let x = -4.4; x <= 4.6; x += 0.85) stage.bush(x, between(-11.5, -11.1), between(0.45, 0.7), rand() < 0.3);
  for (let i = 0; i < 26; i++) {
    const x = (rand() < 0.5 ? -1 : 1) * between(6.5, 15), z = between(-20, 12), r = between(0.4, 0.85), full = rand() < 0.25;
    if (!inYard(x, z, 1.6)) stage.bush(x, z, r, full);
  }

  for (let z = 7; z > -10.3; z -= 0.56)
    for (const s of [-1, 1]) if (Math.hypot(s * 3.95 - POND.x, z - POND.z) > 1.2 && !(s < 0 && z > 3.3 && z < 5.6)) stage.clump(s * between(3.82, 4.12), z, 4, 0.16, 0.72);
  for (let x = -3.9; x <= 3.9; x += 0.55) stage.clump(x, -10.3, 4, 0.18, 0.8);
  for (let i = 0; i < 40; i++) {
    const x = (rand() < 0.5 ? -1 : 1) * between(5.4, 12), z = between(-18, 12);
    if (!inYard(x, z, 0.7)) stage.clump(x, z, 5, 0.45, 0.85);
  }
  if (guest) for (let i = 0; i < 9; i++) stage.clump((i % 2 ? -1 : 1) * between(1.2, 3.4), between(5.8, 9), 5, 0.3, 0.7);
  if (more) for (const s of [-1, 1]) {
    for (let z = 7.9; z < end - 0.3; z += 0.62) stage.clump(s * (half - 0.22), z, 3, 0.12, 0.62);
    for (let x = 1.4; x < half - 0.3; x += 0.62) stage.clump(s * x, end - 0.24, 3, 0.12, 0.62);
  }

  gate(stage, { x: 0, z: -6.75, label: "Quảng Trường", short: "Ra phố", run: () => go("square") });
  if (guest) {
    for (const x of [-3.5, -1.9]) stage.plank(0.1, 1.5, 0.1, x, 0.75, -7.55, "y");
    board(stage, `Vườn ${guest.name}`, -2.7, 1.55, -7.48, 0, 2.0);
    stage.prop("barrow", { x: 2.95, z: -7.35, height: 0.92, turn: Math.PI / 2 - 0.35 }, 0.6);
    stage.prop("bench", { x: -3.45, z: 4.4, width: 1.6, turn: Math.PI / 2 }, 0.75);
    if (guest.hue > 0.45) fountain(stage, env.tex, { x: POND.x - 0.1, z: POND.z, width: 1.75 });
    else stage.prop("vase", { x: 3.3, z: 4.4, height: 1.0 }, 0.45);
    stage.prop("signpost", { x: -1.55, z: -7.5, height: 1.5, turn: 0.2 }, 0.25);
    mailbox(stage, -1.3, 4.3, () => open("gift", guest.id));
  } else {
    stage.prop("stall", { x: 0, z: -8.9, height: 3.3 });
    stage.prop("barrow", { x: 2.95, z: -7.35, height: 0.92, turn: Math.PI / 2 - 0.35 }, 0.6);
    stage.prop("signpost", { x: 1.55, z: -7.5, height: 1.5, turn: -0.2 }, 0.25);
    stage.prop("vase", { x: -2.75, z: -7.45, height: 0.75 }, 0.35);
    for (const [dx, dz, lean, turn] of [[0, 0, 0, 0], [-0.08, 0.04, 0.28, 2.1], [0.09, 0.02, -0.26, 4.2]]) {
      const r = stage.prop("rose", { x: -2.75 + dx, y: 0.42, z: -7.45 + dz, height: 0.75, turn, shadow: false });
      if (r) {
        r.rotation.z = lean;
        r.updateMatrix();
      }
    }
    mailbox(stage, -1.3, 4.3, () => open("mail"));
  }

  stage.free = (x, z) => (!guest || Math.hypot(x - POND.x, z - POND.z) > 0.98) && !(Math.abs(x) < 2.3 && z < -8.0 && z > -9.9);
  for (let i = 0; i < 2900; i++) stage.tuft(between(-4.3, 4.3), between(-10.5, 10), 3, 0.05, 0.1);
  for (let i = 0; i < 900; i++) {
    const x = between(-9, 9), z = between(-14, 13);
    if (!inYard(x, z)) stage.tuft(x, z, 3, 0.09, 0.17);
  }
  for (let i = 0; i < (end - 7.3) * half * 26; i++) stage.tuft(between(-half + 0.1, half - 0.1), between(7.2, end), 3, 0.05, 0.1);
  for (const b of BEDS)
    for (let i = 0; i < 46; i++) {
      const side = i % 4, t = between(-0.5, 0.5), out = between(0.17, 0.3);
      stage.tuft(b.x + (side < 2 ? t * b.w : (side === 2 ? -1 : 1) * (b.w / 2 + out)), b.z + (side < 2 ? (side ? 1 : -1) * (b.d / 2 + out) : t * b.d), 5, 0.04, 0.14);
    }
  for (let z = 7.1; z > -10.5; z -= 0.16) for (const s of [-1, 1]) stage.tuft(s * between(4.18, 4.3), z, 4, 0.05, 0.2);

  stage.finish();
  beams(stage, [[-3.4, -5.6], [-2.6, -8.2], [-0.8, -9.6], [1.2, -6.4], [2.6, -9.2], [3.4, -3.4], [-3.2, -0.8], [3.2, 1.2]]);
  pollen(stage, { x0: -4, x1: 4, z0: -9, z1: 6 });
  stage.petals([[-6.0, -5.2], [6.1, -7.6], [3.0, -13.8], [-0.6, -6.7], [10, 3]]);
  stage.butterflies([[-2.2, 2], [2.2, -0.4], [-2.1, -2.7], [2.3, -5], [0, -6.6], [3.5, 4.4]].map(([x, z], i) => [x, z, BUTTERFLIES[i].colour]));
  stage.start = { x: 0, z: 3.6, a: 0 };
  stage.home = guest ? { x: 0.9, z: 3.2 } : null; // where the owner stands
  return stage;
}

// ---------------------------------------------------------------- the flower square
function lamp(parts, glass, x, z) {
  const paint = (g) => paintColor(g.toNonIndexed(), 0x2f5d4e);
  parts.push(
    paint(new THREE.CylinderGeometry(0.045, 0.065, 2.3, 10).translate(x, 1.15, z)),
    paint(new THREE.CylinderGeometry(0.14, 0.17, 0.16, 10).translate(x, 0.08, z)),
    paint(new THREE.ConeGeometry(0.2, 0.17, 8).translate(x, 2.66, z)),
    paint(new THREE.CylinderGeometry(0.11, 0.07, 0.05, 8).translate(x, 2.31, z)),
    paint(new THREE.SphereGeometry(0.04, 8, 6).translate(x, 2.78, z)),
  );
  glass.push(new THREE.CylinderGeometry(0.13, 0.095, 0.26, 8).translate(x, 2.45, z));
}

// Little flags on a sagging string.
export function bunting(stage, points, cast = true) {
  const colours = [0xff5a7d, 0xffc52e, 0x55c8ff, 0x7ed957, 0xb48cff, 0xff8a3d];
  const flags = [], cord = [];
  let n = 0;
  for (let k = 0; k + 1 < points.length; k++) {
    const a = new THREE.Vector3(...points[k]), b = new THREE.Vector3(...points[k + 1]);
    const at = (u) => new THREE.Vector3().lerpVectors(a, b, u).setY(a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * 0.35);
    const count = Math.floor(a.distanceTo(b) / 0.3);
    for (let i = 0; i < count; i++) {
      const p = at((i + 0.15) / count), q = at((i + 0.85) / count);
      const tip = p.clone().add(q).multiplyScalar(0.5);
      tip.y -= 0.23;
      const g = new THREE.BufferGeometry().setFromPoints([p, tip, q]);
      g.computeVertexNormals();
      flags.push(paintColor(g, colours[n++ % colours.length]));
    }
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8)));
    cord.push(new THREE.TubeGeometry(curve, 16, 0.008, 4).toNonIndexed());
  }
  const flagMat = glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }), 0.22);
  stage.scene.add(stage.still(new THREE.Mesh(mergeGeometries(flags), flagMat), cast, false));
  stage.scene.add(stage.still(new THREE.Mesh(mergeGeometries(cord), new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.9 })), false, false));
}

export function buildSquare(env, { go, open }) {
  const stage = makeStage(env, { name: "square", area: { x0: -13, x1: 13, z0: -13, z1: 13 }, flat: { x0: -12, x1: 12, z0: -12, z1: 12 } });
  stage.tall = [[0, -7.4, 1.9]];
  stage.inside = (x, z) => Math.hypot(x, z) < 8.6 || (Math.abs(x) < 0.75 && z > 0 && z < 9.6);
  stage.ground({
    rects: [[0, 7.2, 0.95, 3.2], [0, -6, 1.3, 1.8], [6, 0, 1.8, 0.95], [-6, 0, 1.8, 0.95], [6.9, 0, 1.4, 1.7], [-6.7, 0.4, 1.2, 2.2]],
    circles: [[0, 0, 5.15], [3.9, -4.3, 1.1], [-3.9, -4.3, 1.1], [4.6, -5.1, 1.1], [-4.6, -5.1, 1.1], [0, 9, 1.1], [4.3, 4.3, 1.15]],
  });

  // paving in rings round the fountain, then out along the four ways
  for (let r = 2.2; r < 5.0; r += 0.5) {
    const n = Math.floor((Math.PI * 2 * r) / 0.52);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r;
      stage.flag(Math.cos(a) * r + between(-0.03, 0.03), Math.sin(a) * r + between(-0.03, 0.03), between(0.21, 0.25), 0.95);
    }
  }
  for (let t = 5.3; t < 9.6; t += 0.52)
    for (const s of [-0.28, 0.28]) {
      stage.flag(s + between(-0.05, 0.05), t, between(0.22, 0.27));
      if (t < 7.4) {
        stage.flag(t, s + between(-0.05, 0.05), between(0.2, 0.25));
        stage.flag(-t, s + between(-0.05, 0.05), between(0.2, 0.25));
        stage.flag(s, -t, between(0.22, 0.27));
      }
    }
  for (const sx of [-1, 1])
    for (let t = 0; t < 4; t++) stage.flag(sx * (3.6 + t * 0.4) + between(-0.05, 0.05), -(3.95 + t * 0.45), between(0.22, 0.28));

  for (let t = 0; t < 3; t++) stage.flag(3.72 + t * 0.34, 3.72 + t * 0.34, between(0.23, 0.28));

  fountain(stage, env.tex, { x: 0, z: 0, width: 3.5 });
  stage.obstacles.push([0, 0, 1.75]);

  // flower shop to the north
  stage.prop("stall", { x: 0, z: -7.4, height: 3.6 });
  stage.walls.push([0, -7.5, 1.55, 0.85]);
  board(stage, "Tiệm Hoa", 0, 3.95, -7.2, 0, 2.2);
  stage.spots.push({ x: 0, z: -6.3, r: 1.5, icon: "shop", label: "Tiệm hoa", run: () => open("shop") });
  stage.prop("barrow", { x: 2.35, z: -6.9, height: 0.95, turn: -0.7 }, 0.6);
  stage.prop("vase", { x: -2.2, z: -6.7, height: 0.8 }, 0.35);

  // arranging table to the east
  {
    const x = 7.0;
    for (const dz of [-0.36, 0, 0.36]) stage.plank(1.0, 0.08, 0.36, x, 0.78, dz * 1.9, "x", Math.PI / 2);
    for (const sx of [-0.42, 0.42]) for (const sz of [-0.8, 0.8]) stage.plank(0.1, 0.76, 0.1, x + sx * 0.9, 0.38, sz * 0.95, "y");
    const cloth = canvasTexture(128, 128, (g) => {
      g.fillStyle = "#fff6ef";
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = "rgba(238,90,130,.38)";
      for (let i = 0; i < 128; i += 32) {
        g.fillRect(i, 0, 16, 128);
        g.fillRect(0, i, 128, 16);
      }
    });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 2.0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.9 }));
    top.position.set(x, 0.832, 0);
    stage.scene.add(stage.still(top, false, true));
    for (const [dz, h] of [[-0.62, 0.42], [0.1, 0.5], [0.7, 0.36]]) stage.prop("vase", { x: x + 0.05, y: 0.83, z: dz, height: h });
    for (const [dz, lean] of [[-0.66, 0.2], [-0.56, -0.22], [0.1, 0.1], [0.14, -0.2], [0.04, 0.3]]) {
      const r = stage.prop("rose", { x: x + 0.05, y: 1.1, z: dz, height: 0.55, turn: dz * 9, shadow: false });
      if (r) {
        r.rotation.z = lean;
        r.updateMatrix();
      }
    }
    stage.walls.push([x, 0, 0.55, 1.05]);
    board(stage, "Bàn Cắm Hoa", 7.6, 2.15, 0, -Math.PI / 2, 2.0);
    stage.plank(0.1, 2.1, 0.1, 7.6, 1.05, -0.9, "y");
    stage.plank(0.1, 2.1, 0.1, 7.6, 1.05, 0.9, "y");
    stage.spots.push({ x: 6.2, z: 0, r: 1.5, icon: "bouquet", label: "Cắm hoa", run: () => open("arrange") });
  }

  // notice board and race banner to the west
  stage.prop("signpost", { x: -7.0, z: -1.6, height: 1.9, turn: Math.PI / 2 }, 0.3);
  stage.plank(0.12, 1.5, 0.12, -7.3, 0.75, -0.75, "y");
  stage.plank(0.12, 1.5, 0.12, -7.3, 0.75, 0.55, "y");
  stage.plank(1.55, 0.9, 0.08, -7.32, 1.22, -0.1, "x", Math.PI / 2);
  for (const [dy, dz, c] of [[0.18, -0.42, 0xfff6dc], [0.12, 0.12, 0xffe3ec], [-0.22, -0.16, 0xe2f4ff], [-0.18, 0.38, 0xfff6dc]]) stage.white(0.02, 0.3, 0.36, -7.26, 1.22 + dy, -0.1 + dz, "z", 0, c);
  board(stage, "Nhiệm Vụ", -7.24, 1.95, -0.1, Math.PI / 2, 1.5);
  stage.walls.push([-7.3, -0.1, 0.2, 0.8]);
  stage.spots.push({ x: -6.4, z: -0.3, r: 1.4, icon: "quest", label: "Nhiệm vụ", run: () => open("quests") });
  stage.plank(0.11, 2.5, 0.11, -6.9, 1.25, 1.6, "y");
  stage.plank(0.11, 2.5, 0.11, -6.9, 1.25, 3.0, "y");
  board(stage, "ĐUA HỘI", -6.88, 2.2, 2.3, Math.PI / 2, 1.5);
  stage.white(0.03, 0.9, 1.25, -6.92, 1.45, 2.3, "z", 0, 0xff8fab);
  stage.obstacles.push([-6.9, 1.6, 0.15], [-6.9, 3.0, 0.15]);
  stage.spots.push({ x: -6.2, z: 2.3, r: 1.2, icon: "trophy", label: "Đua hội", run: () => open("race") });

  // the fair's ticket booth, south-west of the fountain
  {
    const x = -4.55, z = 4.35, turn = 2.35;
    stage.prop("stall", { x, z, height: 2.7, turn });
    stage.obstacles.push([x, z, 0.95]);
    board(stage, "HỘI CHỢ", x + Math.sin(turn) * 0.1, 3.0, z + Math.cos(turn) * 0.1, turn, 1.9);
    stage.fairAt = [x + Math.sin(turn) * 1.55, z + Math.cos(turn) * 1.55, 0, 2.2];
    stage.spots.push({ x: stage.fairAt[0], z: stage.fairAt[1], r: 1.35, icon: "fair", label: "Hội chợ", run: () => open("fair") });
  }

  // the way into the contests, south-east of the fountain: an arch of flowers under a golden crown
  {
    const x = 4.4, z = 4.4, turn = -Math.PI * 0.75;
    gate(stage, { x, z, turn, label: "Đấu Trường", short: "Vào thi đấu", icon: "arena", run: () => open("arena") });
    stage.arenaAt = [x - 0.9, z - 0.9, 0, 2.6];
  }

  // lamps, flags and planters
  const lampParts = [], glass = [], tops = [];
  for (const deg of [22, 68, 112, 158, 202, 248, 292, 338]) {
    const a = (deg * Math.PI) / 180, x = Math.sin(a) * 5.6, z = Math.cos(a) * 5.6;
    lamp(lampParts, glass, x, z);
    stage.obstacles.push([x, z, 0.18]);
    tops.push([x, 2.62, z]);
  }
  stage.casters.add(stage.still(new THREE.Mesh(mergeGeometries(lampParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.55 }))));
  stage.scene.add(stage.still(new THREE.Mesh(mergeGeometries(glass), new THREE.MeshStandardMaterial({ color: 0xfff1c9, emissive: 0xffbe55, emissiveIntensity: 1.5, roughness: 0.3 })), false, false));
  bunting(stage, [tops[0], tops[1], tops[2], tops[3]]);
  bunting(stage, [tops[4], tops[5], tops[6], tops[7]]);

  for (const [x, z] of [[3.3, 6.6], [-3.3, 6.6], [6.6, -3.1], [-6.6, -3.1], [6.2, 4.0], [-6.7, 4.7]]) {
    stage.frame({ x, z, w: 1.5, d: 0.9 });
    stage.walls.push([x, z, 0.8, 0.5]);
    const kind = ["tulip", "mum", "lav", "rose", "daisy", "sun"][Math.abs(Math.round(x + z * 2)) % 6];
    for (let i = 0; i < 4; i++) stage.clump(x - 0.45 + i * 0.3, z, 4, 0.14, 0.85, kind);
  }

  // ways out
  gate(stage, { x: 0, z: 9.0, turn: Math.PI, label: "Vườn Nhà", short: "Về vườn", run: () => go("garden") });
  gate(stage, { x: 4.75, z: -5.3, turn: -0.73, label: "Đồng Bướm", short: "Ra đồng", run: () => go("meadow") });
  gate(stage, { x: -4.75, z: -5.3, turn: 0.73, label: "Vườn Bạn", short: "Thăm bạn", run: () => open("friends") });

  // the green around
  const fenceArc = (from, to, r = 9.3) => stage.fence(Array.from({ length: 9 }, (_, i) => {
    const a = from + ((to - from) * i) / 8;
    return [Math.sin(a) * r, Math.cos(a) * r];
  }));
  fenceArc(0.13, Math.PI - 0.02);
  fenceArc(Math.PI + 0.02, Math.PI * 2 - 0.13);
  for (let i = 0; i < 74; i++) {
    const a = (i / 74) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.17) continue;
    const r = between(10, 10.7);
    stage.bush(Math.sin(a) * r, Math.cos(a) * r, between(0.45, 0.68), rand() < 0.35);
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.16, r = between(12, 15.5) + (i % 3) * 1.6;
    stage.tree(Math.sin(a) * r, Math.cos(a) * r, i % 4 === 1, between(1.15, 1.75));
  }
  for (let i = 0; i < 75; i++) {
    const a = rand() * Math.PI * 2, r = between(8.4, 9.0);
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.2) stage.clump(Math.sin(a) * r, Math.cos(a) * r, 5, 0.2, 0.75);
  }
  for (let i = 0; i < 40; i++) {
    const a = rand() * Math.PI * 2, r = between(11.5, 18);
    stage.clump(Math.sin(a) * r, Math.cos(a) * r, 5, 0.45, 0.85);
  }
  stage.free = (x, z) => !stage.walls.some(([cx, cz, hw, hd]) => Math.abs(x - cx) < hw + 0.1 && Math.abs(z - cz) < hd + 0.1);
  for (let i = 0; i < 2600; i++) stage.tuft(between(-10, 10), between(-10, 10), 3, 0.06, 0.11);
  for (let i = 0; i < 900; i++) {
    const a = rand() * Math.PI * 2, r = between(9.4, 14);
    stage.tuft(Math.sin(a) * r, Math.cos(a) * r, 3, 0.09, 0.18);
  }
  stage.finish();
  stage.petals([[9, -9], [-9, -9], [0, -0.3], [-11, 4], [11, 5]], 90);
  stage.butterflies([[3.3, 6.4], [-6.4, -3], [6.4, 3.8], [-1.8, 1.8]].map(([x, z], i) => [x, z, BUTTERFLIES[i + 1].colour]));
  stage.start = { x: 0, z: 3.8, a: 0 };
  return stage;
}

// ---------------------------------------------------------------- the butterfly meadow
// Ripples drawn once; the water slides them past in two directions.
export function ripples() {
  return shared("ripples", () => {
    const n = 256, c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d"), img = g.createImageData(n, n);
    const waves = [[3, 1, 0.3], [-2, 4, 1.7], [5, -3, 4.1], [7, 6, 2.2], [-6, -8, 0.9]];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        let dx = 0, dy = 0;
        for (const [kx, ky, ph] of waves) {
          const k = Math.hypot(kx, ky), cos = Math.cos(((kx * x + ky * y) / n) * Math.PI * 2 + ph) / k;
          dx += cos * kx / k;
          dy += cos * ky / k;
        }
        const i = (y * n + x) * 4;
        img.data.set([128 + dx * 70, 128 + dy * 70, 255, 255], i);
      }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.2, 2.2);
    return t;
  });
}

export function buildMeadow(env, { go }) {
  const stage = makeStage(env, { name: "meadow", area: { x0: -13, x1: 13, z0: -13, z1: 13 }, flat: { x0: -11, x1: 11, z0: -11, z1: 11 } });
  const pond = { x: 3.4, z: -2.6, r: 2.3 };
  stage.inside = (x, z) => (Math.hypot(x, z) < 9.6 && Math.hypot(x - pond.x, z - pond.z) > pond.r + 0.2) || (Math.abs(x) < 0.75 && z > 0 && z < 10.6);
  stage.tall = [[-4.8, -5.4, 2.0], [6.6, 4.6, 1.3], [-7.4, 2.8, 1.4]];
  const way = new THREE.CatmullRomCurve3([[0, 10.8], [0.2, 7.5], [-1.6, 4.6], [-0.6, 1.6], [0.9, -0.6], [-0.4, -3.4], [-2.6, -5.2]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const trail = way.getSpacedPoints(15);
  stage.ground({ circles: [...trail.map((p) => [p.x, p.z, 0.52]), [pond.x, pond.z, pond.r - 0.15]].slice(0, 16) });
  for (const p of way.getSpacedPoints(40)) stage.flag(p.x + between(-0.2, 0.2), p.z + between(-0.1, 0.1), between(0.16, 0.24));

  // pond
  const map = ripples();
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(pond.r, 56).rotateX(-Math.PI / 2),
    // the sun's mirror image is thousands of times too bright for the glow pass: held to a sparkle
    patch(new THREE.MeshStandardMaterial({ color: 0x2f7f86, roughness: 0.08, metalness: 0.45, envMapIntensity: 1.7, normalMap: map, normalScale: new THREE.Vector2(0.28, 0.28) }), "sparkle", (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight = min(outgoingLight, vec3(5.0));\n#include <opaque_fragment>");
    }),
  );
  water.position.set(pond.x, 0.035, pond.z);
  water.receiveShadow = true;
  stage.scene.add(water);
  stage.animators.push((t) => map.offset.set(t * 0.016, t * 0.011));
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + between(-0.04, 0.04), s = between(0.14, 0.3);
    const rock = new THREE.DodecahedronGeometry(s, 0).scale(1.2, between(0.45, 0.75), 1).rotateY(rand() * 6);
    rock.translate(pond.x + Math.cos(a) * (pond.r + 0.05), s * 0.18, pond.z + Math.sin(a) * (pond.r + 0.05));
    stage.stone(rock, between(0.7, 1.05));
  }
  const pads = [];
  for (let i = 0; i < 11; i++) {
    const a = rand() * 6.3, r = Math.sqrt(rand()) * (pond.r - 0.4), s = between(0.14, 0.27);
    const pad = new THREE.CircleGeometry(s, 18, 0.35, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2).rotateY(rand() * 6);
    pad.translate(pond.x + Math.cos(a) * r, 0.05, pond.z + Math.sin(a) * r);
    pads.push(paintColor(pad.toNonIndexed(), i % 2 ? 0x3f8f34 : 0x57a83c));
    if (i % 3 === 0) {
      const bloom = lotus();
      bloom.translate(pond.x + Math.cos(a) * r, 0.06, pond.z + Math.sin(a) * r);
      const m = new THREE.Mesh(bloom, glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 }), 0.2));
      stage.scene.add(stage.still(m, false, false));
    }
  }
  stage.scene.add(stage.still(new THREE.Mesh(mergeGeometries(pads), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })), false, true));

  stage.tree(-4.8, -5.4, true, 1.85);
  stage.obstacles.push([-4.8, -5.4, 0.55]);
  stage.tree(6.6, 4.6, false, 1.2);
  stage.obstacles.push([6.6, 4.6, 0.4]);
  stage.tree(-7.4, 2.8, false, 1.3);
  stage.obstacles.push([-7.4, 2.8, 0.45]);
  stage.prop("bench", { x: 0.6, z: -3.0, width: 1.7, turn: Math.PI / 2 }, 0.8);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2, r = between(12, 16) + (i % 3) * 1.8;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.24) stage.tree(Math.sin(a) * r, Math.cos(a) * r, i % 5 === 2, between(1.15, 1.8));
  }
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.14) stage.bush(Math.sin(a) * between(10.3, 11.4), Math.cos(a) * between(10.3, 11.4), between(0.45, 0.8), rand() < 0.3);
  }
  const clear = (x, z) => Math.hypot(x - pond.x, z - pond.z) > pond.r + 0.45 && stage.earth(x, z) > 0.15;
  for (let i = 0; i < 230; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 11;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (clear(x, z)) stage.clump(x, z, 6, 0.5, between(0.6, 0.85), ["daisy", "lav", "mum", "tulip", "daisy", "sun", "lav"][Math.floor(Math.abs(Math.sin(x * 0.45) + Math.cos(z * 0.5)) * 2.6) % 7]);
  }
  gate(stage, { x: 0, z: 10.0, turn: Math.PI, label: "Quảng Trường", short: "Ra phố", run: () => go("square") });

  stage.free = (x, z) => Math.hypot(x - pond.x, z - pond.z) > pond.r + 0.15;
  for (let i = 0; i < 3300; i++) stage.tuft(between(-11, 11), between(-11, 11), 3, 0.07, between(0.11, 0.17));
  for (let i = 0; i < 70; i++) {
    const a = rand() * 6.3;
    stage.tuft(pond.x + Math.cos(a) * (pond.r + 0.35), pond.z + Math.sin(a) * (pond.r + 0.35), 6, 0.1, 0.34);
  }
  stage.finish();
  beams(stage, [[-4.4, -4.4], [-2.8, -6.6], [-6.2, -3.6], [0.6, -7.4], [-1.4, -8.6], [5.2, -6.8], [6.4, 1.6], [-6.6, 2.4]]);
  pollen(stage, { x0: -8, x1: 8, z0: -8, z1: 8 }, 160);
  stage.petals([[-4.8, -5.4], [-4.8, -5.4], [-3.6, -4.4], [9, -9]], 80);

  const homes = [[-2.4, 3.6], [2.6, 3.2], [-5.4, -1.2], [1.6, -6.4], [6.2, 0.8], [-3, 6.6], [3.6, 6.8], [-1.2, -1.6], [-6.2, -4]];
  stage.flutter = stage.butterflies(homes.map(([x, z], i) => [x, z, BUTTERFLIES[i % 6].colour, BUTTERFLIES[i % 6].id]), 1.7);
  stage.patches = [[-3.4, 2.2], [2.2, 1.4], [-6, 0.4], [1.2, -7], [5.6, 2.4], [-2.2, 7.4], [6.4, -5.6], [-6.6, -2.6]].map(([x, z]) => ({ x, z, away: 0 }));
  stage.start = { x: 0, z: 4.9, a: 0 };
  return stage;
}

// ---------------------------------------------------------------- the arranging table
export function buildStudio(env) {
  const scene = new THREE.Scene();
  scene.background = env.sky.background;
  scene.backgroundBlurriness = 0.32;
  scene.backgroundIntensity = 1.5;
  scene.environment = env.sky.environment;
  scene.environmentIntensity = 0.95;
  const sun = new THREE.DirectionalLight(0xffdfae, 3.0);
  sun.position.set(-3, 5, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 1, far: 12 });
  sun.shadow.normalBias = 0.01;
  scene.add(sun, new THREE.HemisphereLight(0xfff6ea, 0x7a9a55, 0.5));

  for (let i = -3; i <= 3; i++) {
    const g = plankUV(new THREE.BoxGeometry(0.42, 0.08, 6.4), "z", env.tex.wood.tile);
    g.translate(i * 0.43, -0.04, 1.4); // on towards the camera, so a tall screen never sees past the edge
    const plank = new THREE.Mesh(paintColor(g, new THREE.Color().setScalar(between(0.85, 1.1))), new THREE.MeshStandardMaterial({ map: env.tex.wood.map, normalMap: env.tex.wood.normalMap, vertexColors: true, roughness: 0.55 }));
    plank.receiveShadow = true;
    scene.add(plank);
  }
  let vase = null;
  if (env.models.vase) {
    vase = stand(env.models.vase, { height: 0.5 });
    vase.material = env.models.vase.material.clone();
    scene.add(vase);
  }
  const petals = petal({ len: 0.07, width: 0.05, angle: 0.08, curl: 0.3, cup: 0.4, base: 0xff9cc4, tip: 0xffe1ee, su: 3, sv: 2 });
  const petalMat = glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }), 0.2);
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(petals, petalMat);
    m.position.set(between(-0.75, 0.75), 0.012, between(-0.1, 0.6));
    if (Math.hypot(m.position.x, m.position.z) < 0.3) m.position.z += 0.35;
    m.rotation.y = rand() * 6.3;
    scene.add(m);
  }
  // a bank of garden flowers behind the table, softened by distance
  const bank = [];
  for (const kind of ["daisy", "tulip", "lav", "mum", "rose"]) {
    const o = new THREE.Object3D(), flowers = wildHerd(scene, kind);
    flowers.set(Array.from({ length: 34 }, () => {
      o.position.set(between(-3.4, 3.4), between(-0.72, -0.45), between(-4.4, -2.6));
      o.rotation.set(between(-0.15, 0.15), between(0, 6.3), between(-0.15, 0.15));
      o.scale.setScalar(between(1.05, 1.5));
      o.updateMatrix();
      return [o.matrix.clone(), tintAt(kind, rand(), rand(), rand())];
    }));
    bank.push(flowers);
  }
  const stems = new THREE.Group();
  scene.add(stems);
  const SLOTS = [[0, 0, 0.05], [-0.42, -0.02, 0], [0.42, -0.02, 0], [-0.22, 0.02, 0.3], [0.24, 0.02, 0.3]]; // lean sideways, shift, lean forward
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 40);
  return {
    name: "studio", scene, camera, sun,
    set(list, wrap = 0) {
      stems.clear();
      vase?.material.color.set([0xffffff, 0xffb8cf, 0xb8dcff][wrap]);
      list.forEach((kind, i) => {
        const [side, x, fwd] = SLOTS[i];
        const m = cut(kind);
        m.scale.setScalar(kind.startsWith("sun") ? 1.05 : 1.3);
        m.position.set(x, 0.27 + (i === 0 ? 0.07 : 0), 0);
        m.rotation.set(fwd, i * 1.7, side, "ZXY");
        stems.add(m);
      });
    },
    frame(aspect, covered, side = 0) {
      camera.aspect = aspect;
      // the vase and flowers sit in the middle of the part of the screen the sheet leaves free
      const free = 1 - covered, tall = 1.35 / free;
      const dist = Math.max(tall / 2 / Math.tan(THREE.MathUtils.degToRad(17)), 0.75 / Math.tan(THREE.MathUtils.degToRad(17)) / aspect);
      const centre = new THREE.Vector3(0, 0.55, 0);
      camera.position.set(0, centre.y + dist * 0.17, dist * 0.985);
      camera.lookAt(centre);
      camera.setViewOffset(1000 * aspect, 1000, (side / 2) * 1000 * aspect, (covered / 2) * 1000, 1000 * aspect, 1000);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      for (const f of bank) f.sort(camera, true);
    },
  };
}
