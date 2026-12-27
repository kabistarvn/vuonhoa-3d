// Broad-leaved trees that grow the way real ones do: twigs reach for free light inside the crown,
// branches thicken with what they carry, and small leaves sit on the twigs with sky between them.
import * as THREE from "three";
import { mergeGeometries } from "./flora.js";
import { thin, breeze, drawing, leafPath, rnd, span, smooth, mix, reseed } from "./living.js";
import { herd } from "./plants.js";

// ---------- growing the skeleton ----------
function grow({ seed, height, crown, lobes, points = 950, step = 0.16 }) {
  reseed(seed);
  const blobs = [[0, 0, 0, 1]];
  for (let i = 0; i < lobes; i++) {
    const a = i * 2.39996 + span(-0.3, 0.3), up = span(-0.45, 0.62);
    blobs.push([Math.cos(a) * 0.72, up, Math.sin(a) * 0.72, span(0.42, 0.62)]);
  }
  const mid = height * 0.63, tall = height * 0.36;
  const food = [];
  while (food.length < points) {
    const [bx, by, bz, br] = blobs[Math.floor(rnd() * blobs.length)];
    const v = new THREE.Vector3(span(-1, 1), span(-1, 1), span(-1, 1));
    if (v.lengthSq() > 1 || v.lengthSq() < 0.12) continue;
    v.multiplyScalar(br).add(new THREE.Vector3(bx, by, bz));
    if (v.y < -0.72) continue;
    food.push({ at: new THREE.Vector3(v.x * crown, mid + v.y * tall, v.z * crown), near: -1, d: Infinity });
  }
  const nodes = [{ at: new THREE.Vector3(0, -0.12, 0), up: -1 }];
  const add = (at, up) => {
    nodes.push({ at, up });
    const i = nodes.length - 1;
    for (const f of food) {
      const d = f.at.distanceTo(at);
      if (d < f.d) { f.d = d; f.near = i; }
    }
    return i;
  };
  const bendX = span(-0.12, 0.12), bendZ = span(-0.12, 0.12);
  let top = 0;
  for (let y = 0.05; y < height * 0.3; y += step) top = add(new THREE.Vector3(Math.sin(y * 1.5) * bendX, y, Math.sin(y * 1.1) * bendZ), top);
  for (let round = 0; round < 170 && food.length; round++) {
    const pull = new Map();
    for (const f of food) {
      if (f.d > crown * 1.1 && round > 6) continue;
      const v = pull.get(f.near) ?? pull.set(f.near, new THREE.Vector3()).get(f.near);
      v.add(f.at.clone().sub(nodes[f.near].at).normalize());
    }
    if (!pull.size) break;
    for (const [i, v] of pull) {
      const from = nodes[i], before = from.up >= 0 ? from.at.clone().sub(nodes[from.up].at).normalize() : new THREE.Vector3(0, 1, 0);
      v.normalize().addScaledVector(before, 0.35).add(new THREE.Vector3(span(-0.16, 0.16), span(-0.1, 0.16), span(-0.16, 0.16))).normalize();
      const at = from.at.clone().addScaledVector(v, step);
      if (!from.kids?.some((k) => nodes[k].at.distanceTo(at) < step * 0.35)) (from.kids ??= []).push(add(at, i));
    }
    for (let i = food.length - 1; i >= 0; i--) if (food[i].d < step * 1.9) food.splice(i, 1);
  }
  // what a branch carries decides how thick it is
  for (const n of nodes) { n.kids = []; n.load = 0; }
  nodes.forEach((n, i) => n.up >= 0 && nodes[n.up].kids.push(i));
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    n.r = n.kids.length ? Math.pow(n.load, 1 / 2.35) : 0.0068;
    if (n.up >= 0) nodes[n.up].load += Math.pow(n.r, 2.35);
  }
  // take the kinks out
  for (let pass = 0; pass < 2; pass++)
    for (const n of nodes) if (n.up > 0 && n.kids.length) {
      const k = nodes[n.kids.reduce((a, b) => (nodes[a].r > nodes[b].r ? a : b))];
      n.at.lerp(nodes[n.up].at.clone().add(k.at).multiplyScalar(0.5), 0.4);
    }
  return { nodes, mid, tall, crown };
}

function woodGeometry({ nodes }, thinnest) {
  const parts = [];
  const tube = (line) => {
    const r0 = line[0].r, sides = r0 > 0.09 ? 12 : r0 > 0.04 ? 8 : r0 > 0.018 ? 5 : 3;
    const pos = [], uv = [], idx = [], dir = new THREE.Vector3(), a = new THREE.Vector3(1, 0, 0), b = new THREE.Vector3();
    let run = 0;
    line.forEach((n, i) => {
      dir.copy(line[Math.min(i + 1, line.length - 1)].at).sub(line[Math.max(i - 1, 0)].at).normalize();
      b.crossVectors(dir, a).normalize();
      a.crossVectors(b, dir).normalize();
      if (i) run += n.at.distanceTo(line[i - 1].at);
      const foot = n.at.y < 0.7 && line[0].at.y < 0 ? 1 + 0.85 * Math.pow(1 - n.at.y / 0.7, 2.4) : 1;
      for (let j = 0; j <= sides; j++) {
        const t = (j / sides) * 6.28318, ridge = foot > 1 ? 1 + 0.16 * (foot - 1) * Math.cos(t * 5 + 1) : 1, r = n.r * foot * ridge;
        pos.push(n.at.x + (a.x * Math.cos(t) + b.x * Math.sin(t)) * r, n.at.y + (a.y * Math.cos(t) + b.y * Math.sin(t)) * r, n.at.z + (a.z * Math.cos(t) + b.z * Math.sin(t)) * r);
        uv.push(run * 0.8, (j / sides) * Math.max(1, Math.round(r0 * 9)));
      }
    });
    for (let i = 0; i + 1 < line.length; i++)
      for (let j = 0; j < sides; j++) {
        const p = i * (sides + 1) + j, q = p + sides + 1;
        idx.push(p, p + 1, q, p + 1, q + 1, q);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g);
  };
  const follow = (start, from) => {
    const line = from ? [{ at: from.at, r: Math.min(from.r, start.r * 1.25) }] : [];
    for (let n = start; n; ) {
      line.push(n);
      if (!n.kids.length) break;
      const next = n.kids.reduce((a, b) => (nodes[a].r > nodes[b].r ? a : b));
      for (const k of n.kids) if (k !== next && nodes[k].r >= thinnest) follow(nodes[k], n);
      n = nodes[next].r >= thinnest * 0.8 ? nodes[next] : null;
    }
    if (line.length > 1) tube(line);
  };
  follow(nodes[0], null);
  return mergeGeometries(parts);
}

// ---------- foliage: small bent cards, four different sprigs on one picture ----------
function leafCards({ nodes, mid, tall, crown }, { size, per, thinnest }) {
  const pos = [], nor = [], uv = [], col = [], thinA = [], idx = [];
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), at = new THREE.Vector3(), out = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  const core = new THREE.Vector3(0, mid - tall * 0.25, 0);
  let farthest = 0;
  for (const k of nodes) farthest = Math.max(farthest, k.at.distanceTo(core));
  nodes.forEach((node) => {
    if (node.up < 0 || node.r > thinnest || node.at.y < mid - tall * 0.95) return;
    const count = node.kids.length ? (rnd() < per - Math.floor(per) ? Math.ceil(per) : Math.floor(per)) : Math.ceil(per) + 1;
    for (let c = 0; c < count; c++) {
      out.copy(node.at).sub(core);
      const far = out.length() / farthest;
      out.normalize();
      // the sprig points on along its twig, sagging a little under its own weight
      y.copy(node.at).sub(nodes[node.up].at).normalize().addScaledVector(out, 0.5).add(new THREE.Vector3(span(-0.9, 0.9), span(-0.65, 0.45), span(-0.9, 0.9))).normalize();
      z.copy(out).multiplyScalar(0.5).add(new THREE.Vector3(span(-0.6, 0.6), span(0.15, 1.1), span(-0.6, 0.6)));
      x.crossVectors(y, z).normalize();
      z.crossVectors(x, y).normalize();
      const s = size * span(0.75, 1.25), tile = Math.floor(rnd() * 4), tu = (tile % 2) * 0.5, tv = Math.floor(tile / 2) * 0.5, base = pos.length / 3;
      const light = mix(0.5, 1.08, smooth(far, 0.35, 0.95)) * mix(0.82, 1.1, smooth(node.at.y, mid - tall, mid + tall)) * span(0.86, 1.14), warm = span(0.88, 1.16);
      at.copy(node.at);
      for (let i = 0; i <= 2; i++)
        for (let j = 0; j <= 2; j++) {
          const u = i / 2, v = j - 1;
          p.copy(at).addScaledVector(y, (u - 0.04) * s).addScaledVector(x, v * s * 0.5).addScaledVector(z, (-0.2 * u * u - 0.16 * v * v) * s);
          pos.push(p.x, p.y, p.z);
          // shade the crown as one soft volume, with a little of each card's own tilt
          n.copy(out).multiplyScalar(0.9).addScaledVector(z, 0.55).addScaledVector(x, v * 0.25).normalize();
          nor.push(n.x, n.y, n.z);
          uv.push(tu + (v * 0.5 + 0.5) * 0.49 + 0.005, tv + u * 0.49 + 0.005);
          col.push(light * warm, light, light * mix(0.8, 1, warm - 0.4));
          thinA.push(mix(0.35, 1.05, smooth(far, 0.4, 1)));
        }
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          const a = base + i * 3 + j;
          idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
        }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aThin", new THREE.Float32BufferAttribute(thinA, 1));
  g.setIndex(idx);
  return g;
}

// ---------- the picture of four sprigs ----------
const S = 1024;
function sprigs(alpha) {
  reseed(777);
  return drawing(S, S, (g) => {
    g.fillStyle = alpha ? "#000" : "#3f7a24";
    g.fillRect(0, 0, S, S);
    const oneLeaf = (x, y, len, a, hue, light, fold) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      const wide = len * 0.27 * fold;
      if (alpha) {
        g.fillStyle = "#fff";
        leafPath(g, len, wide);
        g.fill();
        g.restore();
        return;
      }
      leafPath(g, len * 1.02, wide * 1.12);
      g.fillStyle = `hsl(${hue + 12}, 60%, ${light * 0.62}%)`;
      g.fill();
      leafPath(g, len, wide);
      g.save();
      g.clip();
      const across = g.createLinearGradient(0, -wide, 0, wide);
      light += 5; hue -= 5;
      across.addColorStop(0, `hsl(${hue - 10}, 62%, ${light + 11}%)`);
      across.addColorStop(0.48, `hsl(${hue - 2}, 60%, ${light + 3}%)`);
      across.addColorStop(0.53, `hsl(${hue + 8}, 62%, ${light - 6}%)`);
      across.addColorStop(1, `hsl(${hue + 2}, 60%, ${light + 1}%)`);
      g.fillStyle = across;
      g.fillRect(-2, -wide * 1.4, len + 4, wide * 2.8);
      g.lineWidth = Math.max(1, len * 0.009);
      for (const s of [-1, 1])
        for (let i = 1; i < 7; i++) {
          const px = len * (i * 0.125);
          g.strokeStyle = `hsla(${hue - 16}, 55%, ${light + 21}%, .55)`;
          g.beginPath(); g.moveTo(px, 0); g.quadraticCurveTo(px + wide * 0.5, s * wide * 0.45, px + wide * 0.95, s * wide * 1.05); g.stroke();
        }
      g.restore();
      g.strokeStyle = `hsl(${hue - 18}, 52%, ${light + 25}%)`;
      g.lineWidth = Math.max(1.4, len * 0.02);
      g.beginPath(); g.moveTo(-len * 0.12, 0); g.lineTo(len * 0.93, 0); g.stroke();
      g.restore();
    };
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * 512, oy = 512 - Math.floor(k / 2) * 512;
      g.save();
      g.beginPath(); g.rect(ox + 3, oy + 3, 506, 506); g.clip();
      g.translate(ox + 256, oy + 506);
      const stems = [[0, 0, -Math.PI / 2 + span(-0.06, 0.06), 400, 12], [0, -70, -Math.PI / 2 - span(0.55, 0.8), 250, 7], [0, -115, -Math.PI / 2 + span(0.55, 0.8), 240, 7], [0, -220, -Math.PI / 2 + (k % 2 ? 1 : -1) * span(0.5, 0.7), 165, 5]];
      const leaves = [];
      for (const [sx, sy, sa, slen, n] of stems) {
        let x = sx, y = sy, a = sa;
        const steps = n, bend = span(-0.05, 0.05);
        for (let i = 0; i < steps; i++) {
          const nx = x + (Math.cos(a) * slen) / steps, ny = y + (Math.sin(a) * slen) / steps;
          g.strokeStyle = alpha ? "#fff" : "#5b4a26";
          g.lineWidth = mix(6.5, 2.4, i / steps);
          g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
          x = nx; y = ny; a += bend;
          if (i > 0) leaves.push([x, y, span(66, 96), a + (i % 2 ? 1 : -1) * span(0.55, 1.05), span(82, 104), span(25, 36), span(0.72, 1.1)]);
        }
        leaves.push([x, y, span(74, 96), a + span(-0.2, 0.2), span(80, 96), span(30, 38), 1]);
      }
      for (const l of leaves.sort((p, q) => p[5] - q[5])) oneLeaf(...l);
      g.restore();
    }
  }, { srgb: !alpha });
}

// The same sprigs in spring: five-petalled blossom crowding the twigs, a few young leaves.
function blossom(alpha) {
  reseed(778);
  return drawing(S, S, (g) => {
    g.fillStyle = alpha ? "#000" : "#e9a3b8";
    g.fillRect(0, 0, S, S);
    const flower = (x, y, r, turn, tone) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.scale(1, span(0.72, 1));
      for (let k = 0; k < 5; k++) {
        g.save();
        g.rotate(k * 1.2566);
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(-r * 0.62, -r * 0.3, -r * 0.5, -r * 1.05, -r * 0.08, -r * 0.94);
        g.quadraticCurveTo(0, -r * 0.84, r * 0.08, -r * 0.94);
        g.bezierCurveTo(r * 0.5, -r * 1.05, r * 0.62, -r * 0.3, 0, 0);
        if (alpha) g.fillStyle = "#fff";
        else {
          const c = g.createRadialGradient(0, 0, r * 0.06, 0, 0, r);
          c.addColorStop(0, `hsl(346, 72%, ${tone - 22}%)`);
          c.addColorStop(0.35, `hsl(352, 90%, ${tone - 5}%)`);
          c.addColorStop(1, `hsl(356, 95%, ${tone + 6}%)`);
          g.fillStyle = c;
        }
        g.fill();
        if (!alpha) { g.strokeStyle = "rgba(196,70,116,.35)"; g.lineWidth = 1.6; g.stroke(); }
        g.restore();
      }
      if (!alpha) for (let k = 0; k < 9; k++) {
        const a = k * 0.698, d = r * span(0.2, 0.4);
        g.strokeStyle = "rgba(255,236,226,.8)"; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); g.stroke();
        g.fillStyle = "#f2b63c"; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 2.6, 0, 7); g.fill();
      }
      g.restore();
    };
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2) * 512, oy = 512 - Math.floor(k / 2) * 512;
      g.save();
      g.beginPath(); g.rect(ox + 3, oy + 3, 506, 506); g.clip();
      g.translate(ox + 256, oy + 506);
      const blooms = [];
      for (const [sx, sy, sa, slen, n] of [[0, 0, -Math.PI / 2 + span(-0.06, 0.06), 410, 11], [0, -60, -Math.PI / 2 - span(0.6, 0.85), 260, 7], [0, -120, -Math.PI / 2 + span(0.6, 0.85), 250, 7], [0, -230, -Math.PI / 2 + (k % 2 ? 1 : -1) * span(0.5, 0.7), 170, 5]]) {
        let x = sx, y = sy, a = sa;
        const bend = span(-0.05, 0.05);
        for (let i = 0; i < n; i++) {
          const nx = x + (Math.cos(a) * slen) / n, ny = y + (Math.sin(a) * slen) / n;
          g.strokeStyle = alpha ? "#fff" : "#5a3a30";
          g.lineWidth = mix(7, 2.6, i / n);
          g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
          x = nx; y = ny; a += bend;
          for (let j = 0; j < (i ? 6 : 2); j++) { const d = Math.sqrt(rnd()) * 72, b = rnd() * 6.3; blooms.push([x + Math.cos(b) * d, y + Math.sin(b) * d, span(15, 25), span(0, 6.3), span(82, 93)]); }
          if (rnd() < 0.3) { // a young leaf
            g.save();
            g.translate(x, y);
            g.rotate(a + (i % 2 ? 1 : -1) * 0.8);
            g.fillStyle = alpha ? "#fff" : "#9aa84a";
            leafPath(g, span(44, 62), 12);
            g.fill();
            g.restore();
          }
        }
      }
      for (const b of blooms.sort((p, q) => p[4] - q[4])) flower(...b);
      g.restore();
    }
  }, { srgb: !alpha });
}

const skins = {};
export function foliage(pink = false) {
  if (skins[pink]) return skins[pink];
  const draw = pink ? blossom : sprigs;
  const m = new THREE.MeshLambertMaterial({ map: draw(false), alphaMap: draw(true), vertexColors: true, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide });
  if (pink) { m.emissive.set(0xff9a94); m.emissiveMap = m.map; m.emissiveIntensity = 0.2; } // blossom stays light in its own shade
  thin(m, pink ? { through: [1.15, 0.84, 0.8], amount: 1.25, soft: 0.22, twoSided: true } : { through: [1.75, 1.6, 0.35], amount: 1.7, soft: 0.09, twoSided: true });
  // leaves far away keep their share of the crown instead of thinning out to nothing
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace("#include <alphamap_fragment>", `#include <alphamap_fragment>
      { vec2 dx = dFdx(vAlphaMapUv) * ${S}.0, dy = dFdy(vAlphaMapUv) * ${S}.0;
        diffuseColor.a *= 1.0 + 0.32 * max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); }`);
  };
  breeze(m, 0.035, 4, 0.011);
  return (skins[pink] = m);
}

// One tree as two geometries, to be drawn any number of times.
export function treeShape({ seed = 7, height = 5.2, crown = 1.95, lobes = 6, points = 950, size = 0.46, per = 1.6, step = 0.16, thinnest = 0.012 } = {}) {
  const shape = grow({ seed, height, crown, lobes, points, step });
  reseed(seed + 1000);
  return { wood: woodGeometry(shape, thinnest), leaves: leafCards(shape, { size, per, thinnest: 0.022 }) };
}

// Full trees stand where one can walk up to them, light ones farther out; shrubs are small and low.
const SHAPES = {
  full: [{ seed: 11 }, { seed: 41, height: 4.9, crown: 2.05 }],
  light: [{ seed: 23, points: 420, step: 0.22, size: 0.74, per: 1.1, thinnest: 0.03, lobes: 5 }, { seed: 58, height: 5.8, crown: 1.7, points: 420, step: 0.22, size: 0.74, per: 1.1, thinnest: 0.03, lobes: 7 }],
  shrub: [{ seed: 5, height: 1.5, crown: 0.85, lobes: 4, points: 170, step: 0.17, size: 0.52, per: 1.5, thinnest: 0.016 }, { seed: 77, height: 1.7, crown: 0.8, lobes: 5, points: 170, step: 0.17, size: 0.52, per: 1.5, thinnest: 0.016 }],
};
const grown = new Map();
const shapeOf = (kind, k) => {
  const key = `${kind}${k}`;
  if (!grown.has(key)) grown.set(key, treeShape(SHAPES[kind][k]));
  return grown.get(key);
};

let bark = null;
const barkOnce = (tex) => bark ??= new THREE.MeshStandardMaterial({ map: tex.bark.map, normalMap: tex.bark.normalMap, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.95, emissive: 0x6b4a30, emissiveMap: tex.bark.map, emissiveIntensity: 0.55 });
// A single tree that can be moved about.
export function oneTree(tex, pink, k) {
  const shape = shapeOf("full", k), g = new THREE.Group();
  g.add(new THREE.Mesh(shape.wood, barkOnce(tex)), new THREE.Mesh(shape.leaves, foliage(pink)));
  return g;
}
// places: { kind, k, pink, x, y, z, s, turn }
export function plantTrees(stage, tex, places) {
  barkOnce(tex);
  const o = new THREE.Object3D(), groups = new Map(), c = new THREE.Color();
  for (const p of places) {
    const key = `${p.kind}${p.k}${p.pink}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  for (const list of groups.values()) {
    const { kind, k, pink } = list[0], shape = shapeOf(kind, k), near = kind === "full";
    const items = list.map(({ x, y, z, s, turn }) => {
      o.position.set(x, y, z);
      o.rotation.set(0, turn, 0);
      o.scale.setScalar(s);
      o.updateMatrix();
      return [o.matrix.clone(), c.clone().setRGB(1, 1, 1)];
    });
    if (near) { // these throw shadows, so they are always all there
      for (const [geometry, material] of [[shape.wood, bark], [shape.leaves, foliage(pink)]]) {
        const mesh = new THREE.InstancedMesh(geometry, material, items.length);
        items.forEach(([m], i) => mesh.setMatrixAt(i, m));
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        (material === bark ? stage.casters : stage.scene).add(mesh);
      }
    } else {
      const grove = herd(stage.scene, [{ far: 1e9, parts: [[shape.wood, bark], [shape.leaves, foliage(pink)]] }], { cull: true });
      grove.set(items);
      stage.herds.push(grove);
    }
  }
}
