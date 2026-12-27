// The contest ground: one lawn with stands, flags and flower borders that every contest is played
// on. Each contest lays its own floor in the middle and takes it away again.
import * as THREE from "three";
import { between, rand, lotus } from "./flora.js";
import { makeStage } from "./kit.js";
import { board, bunting, ripples } from "./areas.js";
import { time, patch, glow } from "./gfx.js";
import { makeDecor } from "./decor.js";
import { TAU, V, merge, shared, solid, ball, tube, box, cone, paint, timber, mesh, paintColor, canvasTexture, drop, sign, clamp } from "./forms.js";
import { plankUV } from "./kit.js";

export const HALF = { x: 6.3, z: 8.6 }; // the free middle

export function buildGround(env) {
  const stage = makeStage(env, { name: "arena", area: { x0: -17, x1: 17, z0: -19, z1: 19 }, flat: { x0: -18, x1: 18, z0: -21, z1: 21 } });
  stage.sun.target.position.set(0, 0, 0);
  stage.sun.position.set(0.62, 0.72, -0.5).normalize().multiplyScalar(34);
  Object.assign(stage.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 2, far: 70 });
  stage.ground({ rects: [[0, 0, 7.15, 0.0], [0, 11.6, 1.2, 2.2]] });

  // ---------- the border ----------
  const X = 7.35, Z = 9.9;
  stage.fence([[-X, -Z], [X, -Z]], 0xffffff);
  stage.fence([[-X, Z], [-1.4, Z]], 0xfff1c9);
  stage.fence([[1.4, Z], [X, Z]], 0xfff1c9);
  stage.fence([[-X, -Z], [-X, Z]], 0xffd1de);
  stage.fence([[X, -Z], [X, Z]], 0xcfe6ff);
  const row = ["tulip", "daisy", "mum", "lav", "rose"];
  for (let z = -Z + 0.6; z < Z; z += 0.62) for (const s of [-1, 1]) {
    const kind = row[Math.floor(((z + Z) / (2 * Z)) * 9.99) % 5];
    stage.clump(s * (X + 0.45), z, 3, 0.16, 0.85, kind);
    if (rand() < 0.75) stage.clump(s * (X - 0.4), z, 2, 0.12, 0.6, kind);
    stage.bush(s * (X + 1.7 + between(-0.1, 0.25)), z * 1.02, between(0.42, 0.6), rand() < 0.45);
    if (rand() < 0.4) stage.clump(s * (X + 1.0), z, 3, 0.2, 0.95, row[(row.indexOf(kind) + 2) % 5]);
  }
  for (let x = -X + 0.5; x < X; x += 0.6) {
    const kind = row[Math.floor(((x + X) / (2 * X)) * 6.99) % 5];
    stage.clump(x, -Z - 0.42, 3, 0.16, 0.9, kind);
    stage.clump(x, -Z + 0.35, 2, 0.12, 0.6, kind);
    if (Math.abs(x) > 1.7) stage.clump(x, Z + 0.45, 3, 0.16, 0.8, kind);
  }
  for (let i = 0; i < 46; i++) { // a ring of trees behind it all
    const a = (i / 46) * TAU + between(-0.05, 0.05), k = between(1.0, 1.32), x = Math.cos(a) * 14.6 * k, z = Math.sin(a) * 17.6 * k;
    if (z > 15 && Math.abs(x) < 8) continue; // the camera looks in from there
    stage.tree(x, z, i % 3 === 0, between(1.1, 1.7));
  }
  for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU, x = Math.cos(a) * 12.4, z = Math.sin(a) * 15; if (z < 13.5) stage.bush(x, z, between(0.6, 0.95), i % 2 === 0); }

  // ---------- the stand at the back and what stands about ----------
  for (let i = 0; i < 3; i++) {
    stage.plank(11.6, 0.1, 0.72, 0, 0.42 + i * 0.44, -11.5 - i * 0.78, "x");
    stage.white(11.6, 0.34, 0.08, 0, 0.2 + i * 0.44, -11.14 - i * 0.78, "x", 0, [0xffd1de, 0xfff1c9, 0xcfe6ff][i]);
    for (const x of [-5.6, -1.9, 1.9, 5.6]) stage.plank(0.12, 0.42 + i * 0.44, 0.12, x, (0.42 + i * 0.44) / 2, -11.5 - i * 0.78, "y");
  }
  for (const s of [-1, 1]) {
    stage.plank(0.2, 5.2, 0.2, s * 6.5, 2.6, -11.0, "y");
    stage.plank(0.16, 3.4, 0.16, s * X, 1.7, -Z, "y");
    stage.plank(0.16, 3.4, 0.16, s * X, 1.7, Z, "y");
  }
  const before = stage.scene.children.length;
  board(stage, "ĐẤU TRƯỜNG HOA", 0, 4.6, -13.6, 0, 5.4);
  const plate = stage.scene.children.slice(before);
  for (const s of [-1, 1]) stage.plank(0.16, 4.8, 0.16, s * 2.4, 2.4, -13.7, "y");
  bunting(stage, [[-6.5, 5.1, -11], [0, 4.0, -11.2], [6.5, 5.1, -11]], false);
  for (const s of [-1, 1]) bunting(stage, [[s * X, 3.3, -Z], [s * X, 3.3, -3.4], [s * X, 3.3, 3.4], [s * X, 3.3, Z]], false);
  for (const s of [-1, 1]) for (const z of [-3.4, 3.4]) stage.plank(0.13, 3.35, 0.13, s * X, 1.67, z, "y");
  stage.prop("stall", { x: -9.9, z: -9.4, height: 3.2, turn: 0.9 });
  stage.prop("stall", { x: 9.9, z: -9.4, height: 3.2, turn: -0.9 });
  stage.prop("barrow", { x: 9.4, z: 1.5, height: 1.0, turn: 2.2 });
  stage.prop("bench", { x: -9.6, z: 2.2, width: 1.7, turn: 1.4 });
  stage.free = (x, z) => Math.abs(x) > HALF.x + 0.4 || Math.abs(z) > HALF.z + 0.6;
  for (let i = 0; i < 2600; i++) stage.tuft(between(-13, 13), between(-14, 13), 3, 0.09, between(0.1, 0.18));
  stage.finish();
  stage.petals([[-6, -8], [6, -8], [-6.6, 0], [6.6, 0], [-4, 6], [4, 6]], 70);
  stage.butterflies([[-6.9, -6, "#ffb12e"], [6.9, -3, "#59c9ff"], [-6.8, 4, "#ff7fb6"], [6.7, 7, "#b98bff"]], 1.5);

  // two balloons over the stand
  const decor = makeDecor(env), balloons = [[-9.5, -13.5, 2.4], [9.8, -14.2, 2.7]].map(([x, z, s]) => {
    const g = decor.piece("balloon");
    g.scale.setScalar(s);
    g.position.set(x, 1.2, z);
    stage.scene.add(g);
    return g;
  });
  stage.animators.push((t) => balloons.forEach((b, i) => { b.position.y = 1.4 + Math.sin(t * 0.5 + i * 2) * 0.5; b.rotation.y = Math.sin(t * 0.21 + i) * 0.3; }));

  // ---------- the onlookers: little round animals that hop when something happens ----------
  const crowd = (() => {
    const critter = (ears) => merge([
      ball(0.27, 0, 0.24, 0, 0xffffff, 0.92, 14), ball(0.235, 0, 0.6, 0.02, 0xffffff, 0.95, 14), ...ears,
      ...[-1, 1].flatMap((s) => [ball(0.032, s * 0.09, 0.63, 0.225, 0x2a1a14, 1.2, 6), ball(0.045, s * 0.15, 0.55, 0.2, 0xff8fa8, 0.7, 6), ball(0.07, s * 0.22, 0.32, 0.12, 0xffffff, 1, 7)]),
      ball(0.028, 0, 0.575, 0.25, 0xe0607a, 0.8, 6),
    ]);
    const kinds = [
      critter([-1, 1].flatMap((s) => [ball(0.065, s * 0.1, 0.92, 0, 0xffffff, 2.5, 8), ball(0.036, s * 0.1, 0.92, 0.04, 0xffb3c6, 3, 6)])), // rabbits
      critter([-1, 1].map((s) => ball(0.085, s * 0.17, 0.8, 0, 0xffffff, 1, 8))), // bears
      critter([-1, 1].map((s) => cone(0.085, 0.2, s * 0.15, 0.85, 0, 0xffffff, 8))), // cats
    ];
    const seats = [];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 11; k++) seats.push([-5.1 + k * 1.02 + between(-0.12, 0.12), 0.47 + i * 0.44, -11.5 - i * 0.78]);
    for (const s of [-1, 1]) for (let z = -7; z < 8; z += 1.9) seats.push([s * (X + 1.05), 0.0, z + between(-0.3, 0.3), -s * Math.PI / 2]);
    const o = new THREE.Object3D(), coats = [0xffe3c2, 0xffc9d6, 0xd6e6ff, 0xfff3b8, 0xd8f0c0, 0xe6d4ff, 0xe0b48a, 0xffffff];
    const sets = kinds.map((g, n) => {
      const list = seats.filter((_, i) => i % 3 === n), m = new THREE.InstancedMesh(g, paint(env), list.length);
      m.frustumCulled = false;
      m.receiveShadow = true;
      list.forEach((_, i) => m.setColorAt(i, new THREE.Color(coats[(i * 5 + n * 3) % 8])));
      stage.scene.add(m);
      return { m, list };
    });
    let joy = 0;
    stage.animators.push((t) => {
      joy = Math.max(0.12, joy - 0.012);
      for (const { m, list } of sets) {
        list.forEach(([x, y, z, a = 0], i) => {
          const hop = Math.max(0, Math.sin(t * (5 + (i % 4) * 0.7) + i * 1.9)) * 0.3 * Math.min(1, joy);
          o.position.set(x, y + hop, z);
          o.rotation.set(0, a + Math.sin(t * 0.9 + i) * 0.25, Math.sin(t * 4 + i * 2) * 0.1 * Math.min(1, joy));
          o.scale.set(1 - hop * 0.3, 1 + hop * 0.4, 1 - hop * 0.3);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }
    });
    return { cheer: (k = 1.6) => { joy = Math.max(joy, k); } };
  })();

  // ---------- the steps the winners stand on ----------
  const podium = new THREE.Group();
  {
    const parts = [], tops = [];
    for (const [x, hgt, colour, edge] of [[0, 1.15, 0xffc52e, 0xe09a10], [-1.75, 0.8, 0xdfe7f0, 0x9aa9ba], [1.75, 0.55, 0xf0a56a, 0xb86a32]]) {
      parts.push(tube(0.86, 0.78, hgt, x, hgt / 2, 0, 0xfffaf0, 36), solid(new THREE.TorusGeometry(0.8, 0.07, 10, 36).rotateX(Math.PI / 2), colour, x, hgt, 0), solid(new THREE.CylinderGeometry(0.76, 0.76, 0.05, 36), colour, x, hgt + 0.02, 0), solid(new THREE.TorusGeometry(0.87, 0.06, 10, 36).rotateX(Math.PI / 2), edge, x, 0.05, 0));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; parts.push(ball(0.1, x + Math.cos(a) * 0.93, 0.1, Math.sin(a) * 0.93, i % 2 ? 0xff8fb0 : 0xfff2a8, 0.8, 8)); }
      tops.push([x, hgt]);
    }
    podium.add(mesh(merge(parts), paint(env)));
    [["1", 0], ["2", -1.75], ["3", 1.75]].forEach(([n, x], i) => { const s = sign(n, { size: 0.55, w: 96, h: 96, font: 74, edge: ["#c97a08", "#6b7d92", "#9a5220"][i] }); s.position.set(x, tops[i][1] * 0.5 + 0.02, 0.98); podium.add(s); });
    podium.position.set(0, 0, -2.4);
    podium.visible = false;
    podium.userData.tops = tops;
    stage.scene.add(podium);
  }

  const floor = new THREE.Group();
  stage.scene.add(floor);
  return { stage, floor, podium, crowd, decor, plate, clear: () => drop(floor) };
}

// ---------- water with a stone rim, lying on the grass ----------
// `rx`, `rz`: how far it reaches. It stands a hand's breadth above the lawn.
export function pool(env, rx, rz) {
  const g = new THREE.Group(), oval = (k, seg = 72) => {
    const s = new THREE.Shape();
    for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, c = Math.cos(a), n = Math.sin(a), e = 0.72; s[i ? "lineTo" : "moveTo"](Math.sign(c) * Math.abs(c) ** e * rx * k, Math.sign(n) * Math.abs(n) ** e * rz * k); }
    return s;
  };
  const skin = shared("arena-water", () => {
    const m = new THREE.MeshStandardMaterial({ color: 0x1d8fa6, roughness: 0.2, metalness: 0.12, normalMap: ripples(), normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 0.95 });
    return patch(m, "arena-water", (s) => {
      s.uniforms.uTime = time;
      s.uniforms.uHalf = { value: new THREE.Vector2(1, 1) };
      m.userData.half = s.uniforms.uHalf;
      s.uniforms.uHalf.value.copy(m.userData.size ?? new THREE.Vector2(6, 8));
      s.vertexShader = "varying vec3 vW;\n" + s.vertexShader.replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      s.fragmentShader = "varying vec3 vW;\nuniform float uTime;\nuniform vec2 uHalf;\n" + s.fragmentShader
        .replace("#include <normal_fragment_maps>", `
          vec2 q = vW.xz * 0.16;
          vec3 mapN = texture2D(normalMap, q + uTime * vec2(0.021, 0.013)).xyz + texture2D(normalMap, q * 1.7 - uTime * vec2(0.017, 0.024)).xyz - 1.0;
          mapN.xy *= normalScale;
          normal = normalize(tbn * normalize(mapN));`)
        .replace("#include <color_fragment>", `#include <color_fragment>
          float edge = pow(pow(abs(vW.x) / uHalf.x, 2.8) + pow(abs(vW.z) / uHalf.y, 2.8), 0.36);
          diffuseColor.rgb = mix(diffuseColor.rgb * 0.75, vec3(0.2, 0.72, 0.66), smoothstep(0.45, 1.0, edge));
          float band = texture2D(normalMap, vW.xz * 0.21 + uTime * 0.03).x + texture2D(normalMap, vW.zx * 0.17 - uTime * 0.026).y;
          diffuseColor.rgb += vec3(0.5, 0.75, 0.7) * smoothstep(0.012, 0.0, abs(band - 1.02)) * 0.35;`);
    });
  });
  skin.userData.size = new THREE.Vector2(rx, rz);
  skin.userData.half?.value.set(rx, rz);
  const water = new THREE.Mesh(new THREE.ShapeGeometry(oval(1)).rotateX(-Math.PI / 2).translate(0, 0.1, 0), skin);
  water.receiveShadow = true;
  g.add(water);
  const stones = [], pts = oval(1.035, 400).getPoints(), step = 0.52;
  let run = 0;
  for (let i = 1, k = 0; i < pts.length; i++) {
    run += pts[i].distanceTo(pts[i - 1]);
    if (run < step) continue;
    run = 0;
    const s = 0.27 + 0.05 * Math.sin(k * 2.7), tone = 0.95 + 0.16 * Math.sin(k * 1.7);
    stones.push(paintColor(new THREE.DodecahedronGeometry(s, 1).scale(1.2, 0.62, 0.95).rotateY(k * 1.9).translate(pts[i].x, 0.09, -pts[i].y), new THREE.Color().setRGB(1.35 * tone, 1.22 * tone, 1.02 * tone)));
    k++;
  }
  const stoneSkin = shared("arena-stone", () => new THREE.MeshStandardMaterial({ map: env.tex.stone.map, normalMap: env.tex.stone.normalMap, vertexColors: true, roughness: 0.8 }));
  g.add(mesh(merge(stones), stoneSkin));
  return g;
}

// A lily leaf of radius 1 with its cut and upturned rim, and an open flower for some.
export const leafPad = () => shared("arena-leaf", () => {
  const rings = 7, seg = 40, cutAt = 0.34, pos = [], col = [], uv = [], idx = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
    const r = i / rings, a = cutAt / 2 + (j / seg) * (TAU - cutAt), w = 1 + 0.025 * Math.sin(a * 9) * r;
    pos.push(Math.cos(a) * r * w, 0.13 * smoothRim(r) + 0.012 * Math.cos(a * 18) * r, Math.sin(a) * r * w);
    const vein = Math.max(0, 1 - Math.abs(((a / TAU) * 14) % 1 - 0.5) * 9) * r, k = 0.82 + 0.3 * r + vein * 0.35;
    col.push(0.2 * k + (r > 0.94 ? 0.22 : 0), 0.52 * k + (r > 0.94 ? 0.1 : 0), 0.13 * k);
    uv.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const p = i * (seg + 1) + j, q = p + seg + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
});
const smoothRim = (r) => { const u = clamp((r - 0.82) / 0.18, 0, 1); return u * u; };
export const leafSkin = () => shared("arena-leaf-skin", () => glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.42, envMapIntensity: 0.8 }), 0.16));
export const lotusSkin = () => shared("arena-lotus-skin", () => glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55 }), 0.25));
export const bigLotus = () => shared("arena-lotus", () => lotus().clone().scale(5, 5, 5));
export { box, plankUV, timber, canvasTexture, V };
