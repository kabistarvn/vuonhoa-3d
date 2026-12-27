// The six garden flowers as whole plants: stems, leaves and blooms with the skins of rose.js.
// Every plant is two geometries (petals, green) in three levels of detail, drawn as instances.
import * as THREE from "three";
import { mergeGeometries, speciesById } from "./flora.js";
import { rnd, span, smooth, mix, reseed } from "./living.js";
import { baseOf, crossById } from "./catalog.js";
import { bloomGeometry as roseHead, leafGeometry, leaflet, skinsOnce, dewMaterial, glints } from "./rose.js";

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), WHITE = () => [1, 1, 1];
const memo = new Map();
const once = (key, make) => {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key);
};
const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));

// ---------- building blocks ----------
// A curved sheet: a petal, a strap leaf, a needle. `lean(u)` is its angle from upright along the
// way out; `bend` the radius it is cupped round; `belly` above 1 puts the widest part near the tip.
function sheet({ len, half, lean, bend = 9, r = 0, y = 0, az = 0, su = 6, sv = 4, shape = 0.5, belly = 1, ripple = 0, colour = WHITE, depth = () => 0, light = () => 1, leaf = false }) {
  const pos = [], uv = [], col = [], dep = [], thin = [], idx = [], spine = [], fine = 18;
  for (let i = 0; i <= fine; i++) {
    const l = lean(i / fine);
    if (i) { r += (Math.sin(l) * len) / fine; y += (Math.cos(l) * len) / fine; }
    spine.push([r, y, l]);
  }
  const ca = Math.cos(az), sa = Math.sin(az);
  for (let i = 0; i <= su; i++) {
    const u = 1 - Math.pow(1 - i / su, 1.45), k = u * fine, a = Math.min(fine - 1, Math.floor(k)), f = k - a;
    const sr = mix(spine[a][0], spine[a + 1][0], f), sy = mix(spine[a][1], spine[a + 1][1], f), l = mix(spine[a][2], spine[a + 1][2], f);
    const w = half * (Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, belly))), shape) + 0.22 * Math.pow(1 - u, 5));
    for (let j = 0; j <= sv; j++) {
      const v = (j / sv) * 2 - 1, s = (v * w) / bend, side = bend * Math.sin(s), off = bend * (1 - Math.cos(s)) + ripple * w * Math.sin(v * 3 + u * 8 + az * 5);
      const px = sr - Math.cos(l) * off, py = sy + Math.sin(l) * off;
      pos.push(px * ca - side * sa, py, px * sa + side * ca);
      uv.push(0.5 + v * (leaf ? 0.2 : 0.42), leaf ? 0.25 + u * 0.4 : 0.05 + u * 0.88);
      col.push(...colour(u, v));
      dep.push(depth(u, v));
      thin.push(light(u, v));
    }
  }
  for (let i = 0; i < su; i++)
    for (let j = 0; j < sv; j++) {
      const p = i * (sv + 1) + j, q = p + sv + 1;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  if (!leaf) g.setAttribute("aDepth", new THREE.Float32BufferAttribute(dep, 1));
  g.setAttribute("aThin", new THREE.Float32BufferAttribute(thin, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Gives any three.js shape what the petal or leaf skin needs. `colour(x, y, z)` per point.
function skinned(g, colour, { leaf = false, depth = 0.1, light = 0.15 } = {}) {
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), uv = g.attributes.uv;
  for (let i = 0; i < n; i++) {
    col.set(colour(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
    uv.setXY(i, 0.47 + 0.06 * (uv.getX(i) % 1), leaf ? 0.3 + 0.2 * (uv.getY(i) % 1) : 0.4 + 0.2 * (uv.getY(i) % 1));
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  if (!leaf) g.setAttribute("aDepth", new THREE.BufferAttribute(new Float32Array(n).fill(depth), 1));
  g.setAttribute("aThin", new THREE.BufferAttribute(new Float32Array(n).fill(light), 1));
  return g;
}
const coloured = (g, [r, gr, b]) => {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
};
const placed = (g, m) => g.clone().applyMatrix4(m);
const o = new THREE.Object3D(), q = new THREE.Quaternion();
const facing = (at, aim, spin, size) => {
  q.setFromUnitVectors(UP, aim);
  o.position.copy(at);
  o.quaternion.copy(q);
  o.rotateY(spin);
  o.scale.setScalar(size);
  o.updateMatrix();
  return o.matrix.clone();
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cane = (curve, r, lod, low = [0.75, 0.85, 1], high = [1.05, 1.08, 1]) => {
  const top = curve.getPoint(1).y || 1;
  return skinned(new THREE.TubeGeometry(curve, [2, 4, 9][lod], r, [3, 4, 6][lod]), (x, y) => blend(low, high, Math.min(1, Math.max(0, y / top))), { leaf: true, light: 0.25 });
};
const arc = (from, to, sway = 0.35) => new THREE.QuadraticBezierCurve3(from, V(mix(from.x, to.x, sway), mix(from.y, to.y, 0.6), mix(from.z, to.z, sway)), to);

// ---------- blooms: origin at the top of the stem, facing +y ----------
const HEADS = {
  rose: (open, lod, which) => coloured(roseHead([0.08, 0.5, 0.82, 0.98][which], lod, which + 1).clone(), [1, 1, 1]),

  tulip(open, lod, which) {
    reseed(300 + which);
    const parts = [], [su, sv] = [[3, 2], [5, 4], [11, 8]][lod], flare = mix(-0.62, [0.1, 0.3, -0.12, 0.2][which], open);
    for (let k = 0; k < 6; k++) {
      const inner = k % 2;
      parts.push(sheet({
        len: 0.118 * (inner ? 0.95 : 1) * span(0.97, 1.04), half: 0.05, bend: inner ? 0.041 : 0.046, r: inner ? 0.003 : 0.006, az: (k * TAU) / 6 + span(-0.07, 0.07), su, sv, shape: 0.52, belly: 1.05, ripple: 0.05,
        lean: (u) => mix(1.42, 0.06, smooth(u, 0, 0.36)) + flare * smooth(u, 0.42, 1),
        colour: (u, v) => blend(blend([1, 0.95, 0.55], [1, 1, 1], smooth(u, 0.02, 0.26)), [1.12, 1.1, 1.08], smooth(Math.abs(v), 0.55, 1) * smooth(u, 0.2, 0.7) * 0.7),
        depth: (u, v) => 0.5 * (1 - smooth(u, 0.05, 0.6)) + 0.26 * (1 - Math.abs(v)) + inner * 0.18,
        light: (u) => mix(0.5, 1, u) * (inner ? 0.75 : 1),
      }));
    }
    if (lod === 2 && open > 0.5) {
      parts.push(skinned(new THREE.CylinderGeometry(0.004, 0.004, 0.034, 6).translate(0, 0.022, 0), () => [1, 1, 0.5]));
      for (let k = 0; k < 6; k++) parts.push(skinned(new THREE.SphereGeometry(0.0045, 5, 4).scale(1, 2.6, 1).translate(Math.cos(k * 1.047) * 0.015, 0.034, Math.sin(k * 1.047) * 0.015), () => [0.2, 0.12, 0.16]));
    }
    return mergeGeometries(parts);
  },

  daisy(open, lod, which) {
    reseed(340 + which);
    const parts = [], n = [9, 15, 23][lod], layers = lod ? 2 : 1;
    for (let k = 0; k < layers; k++)
      for (let i = 0; i < n; i++) {
        const lift = span(-0.1, 0.12);
        parts.push(sheet({
          len: 0.054 * span(0.9, 1.08) * (k ? 0.88 : 1) * mix(0.5, 1, open), half: [0.0165, 0.0105, 0.0078][lod], bend: 0.012, r: 0.013, y: 0.003 + k * 0.003, az: ((i + k * 0.5) / n) * TAU + span(-0.05, 0.05), su: [2, 4, 6][lod], sv: 2, shape: 0.4, belly: 1.45,
          lean: (u) => mix(0.15, 1.36 - k * 0.2, open) + lift + mix(-0.5, 0.42, open) * u * u,
          colour: (u) => blend([0.92, 0.84, 0.78], [0.94, 0.93, 0.95], smooth(u, 0, 0.35)),
          depth: (u, v) => 0.24 * (1 - smooth(u, 0, 0.4)) + 0.1 * (1 - Math.abs(v)) + k * 0.03,
          light: () => 0.55,
        }));
      }
    const grain = (x, y, z) => { const k = 0.5 + 0.5 * Math.sin(x * 2100 + z * 700) * Math.sin(z * 1900 - x * 500), ring = Math.hypot(x, z) / 0.019; return blend([1, 0.5, 0.02], [1, 0.8, 0.1], k * 0.6 + ring * 0.4); };
    parts.push(skinned(new THREE.SphereGeometry(0.019, [6, 10, 18][lod], [3, 5, 9][lod], 0, TAU, 0, Math.PI / 2).scale(1, 0.62, 1).translate(0, 0.004, 0), grain, { depth: 0.2 }));
    if (lod === 2) for (let i = 0; i < 46; i++) {
      const r = 0.0178 * Math.sqrt((i + 0.5) / 46), a = i * 2.39996;
      parts.push(skinned(new THREE.SphereGeometry(0.0017, 4, 3).translate(Math.cos(a) * r, 0.0045 + 0.0118 * Math.sqrt(1 - Math.pow(r / 0.0195, 2)), Math.sin(a) * r), () => blend([1, 0.62, 0.04], [1, 0.88, 0.2], rnd()), { depth: 0 }));
    }
    return mergeGeometries(parts);
  },

  sun(open, lod, which) {
    reseed(380 + which);
    const parts = [], n = [13, 17, 21][lod], layers = lod ? 2 : 1;
    for (let k = 0; k < layers; k++)
      for (let i = 0; i < n; i++) {
        const lift = span(-0.16, 0.14), curl = span(-0.25, 0.35);
        parts.push(sheet({
          len: 0.096 * span(0.86, 1.1) * (k ? 0.86 : 1) * mix(0.55, 1, open), half: [0.026, 0.021, 0.018][lod], bend: 0.024, r: 0.056 * mix(0.45, 1, open), y: 0.002 + k * 0.004, az: ((i + k * 0.5) / n) * TAU + span(-0.07, 0.07), su: [3, 4, 8][lod], sv: lod ? 4 : 2, shape: 0.8, belly: 0.9, ripple: 0.12,
          lean: (u) => mix(-0.25, 1.28 - k * 0.24, open) + lift + curl * u * u,
          colour: (u) => blend([1, 0.4, 0.01], [1, 0.71, 0.03], smooth(u, 0.02, 0.5)),
          depth: (u, v) => 0.3 * (1 - smooth(u, 0, 0.5)) + 0.16 * (1 - Math.abs(v)) + (k ? 0 : 0.1),
          light: () => 0.85,
        }));
      }
    const R = 0.066 * mix(0.45, 1, open);
    const tone = (r) => (r < 0.34 ? blend([0.34, 0.3, 0.06], [0.16, 0.08, 0.02], r / 0.34) : blend([0.16, 0.08, 0.02], [0.62, 0.28, 0.03], (r - 0.34) / 0.66));
    parts.push(skinned(new THREE.SphereGeometry(R, [9, 14, 24][lod], [3, 4, 6][lod], 0, TAU, 0, Math.PI / 2).scale(1, 0.34, 1), (x, y, z) => tone(Math.hypot(x, z) / R), { depth: 0.15 }));
    const seeds = [0, 60, 190][lod];
    for (let i = 0; i < seeds; i++) {
      const u = Math.sqrt((i + 0.5) / seeds), r = R * 0.97 * u, a = i * 2.39996, size = R * (lod === 2 ? 0.075 : 0.13);
      parts.push(skinned(new THREE.ConeGeometry(size, size * 2.2, 4, 1, true).rotateX(0.35 * u).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * r, R * 0.34 * Math.sqrt(1 - u * u * 0.95) + size * 0.5, Math.sin(a) * r), (x, y) => tone(u).map((v) => v * mix(0.8, 1.7, rnd())), { depth: 0.05 }));
    }
    return mergeGeometries(parts);
  },

  // One small flower of the many that cover a "mâm xôi" chrysanthemum.
  mum(open, lod, which) {
    reseed(420 + which);
    if (lod === 0) {
      const g = new THREE.ConeGeometry(0.036, 0.012, 14, 1, true).rotateX(Math.PI).translate(0, 0.008, 0), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (i % 15 % 2) p.setXYZ(i, p.getX(i) * 0.55, p.getY(i), p.getZ(i) * 0.55); // pointed like petals
      return skinned(g, (x, y, z) => blend([0.9, 0.34, 0.01], [1, 0.8, 0.08], Math.min(1, Math.hypot(x, z) / 0.03)), { depth: 0.1, light: 0.6 });
    }
    const parts = [];
    for (let k = 0; k < (lod === 2 ? 3 : 2); k++) {
      const n = (lod === 2 ? 14 : 9) - k * 3;
      for (let i = 0; i < n; i++)
        parts.push(sheet({
          len: 0.034 * (1 - k * 0.2) * span(0.92, 1.08) * mix(0.5, 1, open), half: lod === 2 ? 0.0064 : 0.0078, bend: 0.009, r: 0.003, y: 0.001 + k * 0.003, az: (i / n) * TAU + k * 0.4, su: lod === 2 ? 4 : 2, sv: lod === 2 ? 2 : 1, shape: 0.45, belly: 1.45,
          lean: (u) => mix(0.1, 1.3 - k * 0.42, open) + 0.2 * u,
          colour: (u) => blend([0.95, 0.3, 0.01], [1, 0.8, 0.07], smooth(u, 0.05, 0.6)).map((c) => c * (k ? 1 : 0.88)),
          depth: (u, v) => 0.38 * (1 - u) + 0.12 * (1 - Math.abs(v)) + k * 0.04,
          light: () => 0.7,
        }));
    }
    parts.push(skinned(new THREE.SphereGeometry(0.0085, lod === 2 ? 8 : 5, lod === 2 ? 5 : 2, 0, TAU, 0, Math.PI / 2).translate(0, 0.004, 0), () => [0.95, 0.5, 0.02], { depth: 0.25 }));
    return mergeGeometries(parts);
  },

  // A spike of lavender: whorls of dark cups with small lilac lips.
  lav(open, lod, which) {
    reseed(460 + which);
    const parts = [], tall = 0.098, whorls = [4, 6, 7][lod], sides = [3, 5, 6][lod], rows = lod ? whorls * 2 + 1 : whorls + 1;
    const body = new THREE.CylinderGeometry(1, 1, tall, sides, rows - 1, true), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getY(i) / tall + 0.5, bulge = lod ? 0.6 + 0.4 * Math.cos(u * whorls * TAU) : 0.85, r = 0.0125 * bulge * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.16)), 0.6);
      p.setXYZ(i, p.getX(i) * r, u * tall - 0.006, p.getZ(i) * r);
    }
    body.computeVertexNormals();
    const low = [0.22, 0.13, 0.5], high = [0.52, 0.36, 0.95];
    parts.push(skinned(body, (x, y, z) => blend(blend(low, high, Math.min(1, Math.hypot(x, z) / 0.0125)), [0.42, 0.5, 0.4], (1 - open) * 0.7), { depth: 0, light: 0.4 }));
    if (lod === 2)
      for (let k = 0; k < whorls; k++)
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + k * 0.5, y = ((k + 0.35) / whorls) * tall * 0.95, r = 0.0098 * Math.pow(Math.sin(Math.PI * Math.min(1, (y / tall) * 0.8 + 0.16)), 0.6);
          const tone = blend([0.36, 0.2, 0.8], [0.66, 0.48, 1], rnd());
          parts.push(skinned(new THREE.SphereGeometry(1, 5, 3).scale(0.0034, 0.0066, 0.0034).rotateZ(-0.5).rotateY(-a).translate(Math.cos(a) * r, y + 0.002, Math.sin(a) * r), () => tone, { depth: 0, light: 0.5 }));
        }
    return mergeGeometries(parts);
  },
};
const head = (kind, open, lod, which = 0) => once(`head ${kind} ${open} ${lod} ${which}`, () => HEADS[kind](open, lod, which));

// ---------- leaves ----------
const roseLeaf = (lod) => once(`rose leaf ${lod}`, () => leafGeometry(...[[1, 1], [2, 2], [2, 5]][lod]));
const broadLeaf = (lod) => once(`broad leaf ${lod}`, () => {
  const g = leaflet(1, 0, 0, 0.18, 0, 0.42, ...[[1, 1], [2, 3], [4, 8]][lod]), n = g.attributes.position.count;
  g.setAttribute("aThin", new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
  const stalk = skinned(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 3, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.1), WHITE, { leaf: true });
  stalk.deleteAttribute("color");
  return mergeGeometries([g, stalk]);
});
// Hangs a leaf at a point, growing towards `dir`.
function hang(geometry, at, dir, size, tone) {
  o.position.copy(at);
  o.up.set(0, 1, 0);
  o.lookAt(at.x + dir.x, at.y + dir.y, at.z + dir.z);
  o.rotateZ(dir.roll ?? 0);
  o.scale.setScalar(size);
  o.updateMatrix();
  return coloured(placed(geometry, o.matrix), tone);
}

// ---------- whole plants ----------
// Each writes into `out`: blooms as [geometry, matrix] and green geometry. The layout uses the
// same random numbers at every level of detail, so nothing jumps when one comes closer.
const few = (lod) => [4, 2, 1][lod]; // draw one leaf in so many
const PLANTS = {
  rose(out, lod, stage, wild) {
    const stems = wild ? 1 : 4, budding = stage === "bud";
    const first = span(0, TAU), up = V(0, 1, 0);
    for (let i = 0; i < stems; i++) {
      const a = first + (i / stems) * TAU + span(-0.3, 0.3), reach = i === 0 ? span(0, 0.05) : span(0.11, 0.2), tall = i === 0 ? span(0.55, 0.62) : span(0.36, 0.52);
      const tip = V(Math.cos(a) * reach, tall, Math.sin(a) * reach), curve = arc(V(0, -0.02, 0), tip), which = budding || (i === 3) ? 0 : [3, 2, 3][i], size = [0.052, 0.08, 0.088, 0.096][which] * span(0.95, 1.12) * (wild ? 1.1 : 1);
      const aim = curve.getTangent(1).lerp(up, 0.3).add(V(span(-0.2, 0.2), 0, span(-0.2, 0.2))).normalize(), spin = span(0, TAU);
      out.green.push(cane(curve, 0.0042, lod, [0.95, 0.72, 0.75], [1.05, 1.05, 0.95]));
      out.blooms.push([head("rose", 1, lod, which), facing(tip.clone().addScaledVector(aim, size * 0.1), aim, spin, size)]);
      if (lod) {
        out.green.push(skinned(new THREE.SphereGeometry(size * 0.2, 6, 4).scale(1, 1.25, 1).translate(tip.x, tip.y - 0.002, tip.z), WHITE, { leaf: true }));
        for (let j = 0; j < 5; j++) {
          const sepal = sheet({ len: size * (which ? 0.75 : 0.95), half: size * 0.12, su: 3, sv: 2, r: size * 0.1, az: j * 1.2566, shape: 0.9, belly: 0.6, leaf: true, lean: (u) => (which ? 1.5 + 0.7 * u : 0.75 - 0.35 * u) });
          out.green.push(sepal.applyMatrix4(facing(tip, aim, 0, 1)));
        }
      }
      const count = Math.round(tall * (wild ? 12 : 17));
      for (let j = 0; j < count; j++) {
        const u = 0.12 + (j / count) * 0.8, la = a + j * 2.39996 + span(-0.4, 0.4), dir = V(Math.cos(la), span(0, 0.55), Math.sin(la)), big = mix(0.084, 0.052, u) * span(0.9, 1.25), k = mix(0.72, 1.25, u), warm = span(0.85, 1.1);
        dir.roll = span(-0.6, 0.6);
        if (j % few(lod) === 0) out.green.push(hang(roseLeaf(lod), curve.getPoint(u), dir, big * [1.7, 1.25, 1][lod], [k * warm, k, k * 0.88]));
      }
    }
    if (!wild) for (let j = 0; j < 12; j++) { // a skirt that hides the soil
      const a = j * 2.39996, dir = V(Math.cos(a), span(0.15, 0.7), Math.sin(a)), at = V(Math.cos(a) * 0.03, span(0.05, 0.24), Math.sin(a) * 0.03), big = span(0.075, 0.105), k = span(0.6, 0.85);
      if (j % few(lod) === 0) out.green.push(hang(roseLeaf(lod), at, dir, big * [1.7, 1.2, 1][lod], [k, k, k * 0.9]));
    }
  },

  tulip(out, lod, stage, wild) {
    const stems = wild ? 1 : 4, open = stage === "bud" ? 0 : 1;
    for (let i = 0; i < stems; i++) {
      const a = i * 2.1 + span(-0.3, 0.3), reach = i ? span(0.07, 0.15) : 0.02, tall = span(0.34, 0.46) * (open ? 1 : 0.86), tip = V(Math.cos(a) * reach, tall, Math.sin(a) * reach);
      const curve = arc(V(Math.cos(a) * 0.03, -0.02, Math.sin(a) * 0.03), tip, 0.5), aim = curve.getTangent(1).lerp(UP, 0.6).normalize(), size = span(0.95, 1.12) * (open ? 1 : 0.78) * (wild ? 1.15 : 1);
      out.green.push(cane(curve, 0.0052, lod, [0.8, 0.95, 1.15], [1.1, 1.2, 1.1]));
      out.blooms.push([head("tulip", open, lod, i % 4), facing(tip, aim, span(0, TAU), size)]);
      for (let j = 0; j < 3; j++) {
        const lean = span(0.12, 0.4), droop = span(0.5, 1.25), len = span(0.24, 0.35), half = span(0.022, 0.033), k = span(0.72, 1.02), az = a + (j - 1) * 2 + span(-0.4, 0.4);
        if (lod || j < 2) out.green.push(sheet({
          len, half, bend: 0.036, r: 0.008, az, su: [3, 5, 10][lod], sv: [1, 2, 4][lod], shape: 0.75, belly: 0.72, ripple: 0.12, leaf: true, lean: (u) => lean + droop * u * u,
          colour: (u, v) => [k * mix(0.62, 0.86, u), k * mix(0.8, 1.02, u), k * mix(1.2, 1.5, u)].map((c) => c * mix(0.88, 1.1, Math.abs(v))), light: (u) => mix(0.4, 1, u),
        }).translate(Math.cos(a) * 0.03, -0.01, Math.sin(a) * 0.03));
      }
    }
  },

  daisy(out, lod, stage, wild) {
    const stems = wild ? 2 : 8, open = stage === "bud" ? 0 : 1;
    for (let i = 0; i < stems; i++) {
      const a = i * 2.39996 + span(-0.2, 0.2), reach = Math.sqrt(i / 8) * 0.19 + span(0, 0.02), tall = span(0.24, 0.35) * (1 - reach * 0.7), tip = V(Math.cos(a) * reach, tall, Math.sin(a) * reach);
      const curve = arc(V(Math.cos(a) * 0.02, -0.01, Math.sin(a) * 0.02), tip, 0.3), aim = V(Math.cos(a) * reach * 2.4 + span(-0.2, 0.2), 1, Math.sin(a) * reach * 2.4 + span(-0.2, 0.2)).normalize(), size = span(0.95, 1.2) * (wild ? 1.35 : 1.08);
      out.green.push(cane(curve, 0.0026, lod));
      out.blooms.push([head("daisy", open, lod, i % 3), facing(tip, aim, span(0, TAU), size)]);
      if (lod) out.green.push(skinned(new THREE.SphereGeometry(0.014 * size, 7, 3, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.6, 1), WHITE, { leaf: true }).applyMatrix4(facing(tip, aim, 0, 1)));
    }
    for (let j = 0; j < (wild ? 6 : 26); j++) {
      const az = j * 2.39996, lean = span(0.45, 1.15), len = span(0.09, 0.15), k = span(0.7, 1.05), y = j % 3 ? 0 : span(0.04, 0.12), wide = span(0.011, 0.018);
      if (j % (lod ? 1 : 2) === 0) out.green.push(sheet({ len: len * (lod ? 1 : 1.2), half: wide * [1.7, 1.15, 1][lod], bend: 0.03, r: 0.012, y, az, su: [2, 3, 6][lod], sv: [1, 2, 2][lod], shape: 0.6, belly: 1.5, ripple: 0.2, leaf: true, lean: (u) => lean + 0.5 * u * u, colour: (u) => [k * mix(0.7, 1.05, u), k * mix(0.75, 1.08, u), k], light: (u) => mix(0.3, 1, u) }));
    }
  },

  sun(out, lod, stage, wild) {
    const open = stage === "bud" ? 0 : 1, tall = span(0.66, 0.74) * (wild ? 0.88 : 1), tip = V(0.02, tall, 0.05), curve = arc(V(0, -0.02, 0), tip, 0.1), aim = V(0.12, 0.52, 1).normalize(), size = span(0.98, 1.08);
    out.green.push(cane(curve, 0.0095, lod));
    const neck = tip.clone().addScaledVector(aim, 0.03);
    out.green.push(cane(new THREE.QuadraticBezierCurve3(curve.getPoint(0.97), tip.clone().add(V(0, 0.022, 0)), neck), 0.0085, lod));
    out.blooms.push([head("sun", open, lod, 0), facing(neck, aim, span(0, TAU), size)]);
    out.green.push(skinned(new THREE.SphereGeometry(0.062 * size * mix(0.6, 1, open), [7, 10, 16][lod], [2, 3, 5][lod], 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.42, 1), WHITE, { leaf: true }).applyMatrix4(facing(neck, aim, 0, 1)));
    for (let j = 0; j < (lod ? 13 : 7); j++)
      out.green.push(sheet({ len: 0.075 * size, half: 0.017, bend: 0.05, r: 0.044 * size * mix(0.5, 1, open), y: -0.008, az: (j / (lod ? 13 : 7)) * TAU, su: lod ? 3 : 2, sv: lod ? 2 : 1, shape: 0.85, belly: 0.7, leaf: true, lean: (u) => mix(0.05, 1.35, open) - mix(0.4, 0.1, open) * u }).applyMatrix4(facing(neck, aim, 0, 1)));
    for (let j = 0; j < (wild ? 4 : 8); j++) {
      const u = 0.16 + j * 0.095, a = j * 2.39996 + 0.6, dir = V(Math.cos(a), span(0.1, 0.5), Math.sin(a)), big = mix(0.2, 0.12, u) * span(0.9, 1.15), k = mix(0.7, 1.08, u);
      dir.roll = span(-0.25, 0.25);
      out.green.push(hang(broadLeaf(lod), curve.getPoint(Math.min(0.92, u)), dir, big, [k, k, k * 0.95]));
    }
  },

  lav(out, lod, stage, wild) {
    const all = wild ? 5 : 26, open = stage === "bud" ? 0 : 1;
    for (let i = 0; i < all; i++) {
      const a = i * 2.39996, reach = Math.sqrt((i + 0.5) / all) * (wild ? 0.09 : 0.2), tall = (0.335 - reach * 0.42) * span(0.86, 1.12) * mix(0.8, 1, open), tip = V(Math.cos(a) * reach, tall, Math.sin(a) * reach);
      const curve = arc(V(Math.cos(a) * reach * 0.2, 0, Math.sin(a) * reach * 0.2), tip, 0.45), aim = curve.getTangent(1).lerp(UP, 0.35).normalize(), spin = span(0, TAU), size = span(0.9, 1.15) * mix(0.75, 1, open);
      if (!lod && !wild && i % 2) continue;
      out.green.push(cane(curve, 0.0018, Math.min(lod, 1), [0.85, 1, 1.5], [0.9, 1.05, 1.6]));
      out.blooms.push([head("lav", open, lod, i % 2), facing(tip, aim, spin, size * (lod || wild ? 1 : 1.35))]);
    }
    for (let j = 0; j < (wild ? 8 : 60); j++) {
      const az = j * 2.39996, lean = span(0.15, 1.05), len = span(0.1, 0.19), k = span(0.72, 1.06), r = span(0, 0.05);
      if (j % few(lod) === 0) out.green.push(sheet({ len, half: 0.0036 * [2.4, 1.5, 1.1][lod], bend: 0.05, r, az, su: [2, 2, 3][lod], sv: 1, shape: 0.6, leaf: true, lean: (u) => lean + 0.35 * u, colour: (u) => [k * 0.9, k * mix(0.8, 1.06, u), k * 1.6], light: (u) => mix(0.3, 0.9, u) }));
    }
  },

  mum(out, lod, stage, wild) {
    const all = wild ? 9 : 78, open = stage === "bud" ? 0 : 1, R = wild ? 0.085 : 0.19, H = wild ? 0.09 : 0.17, base = wild ? 0.17 : 0.11;
    for (let i = 0; i < all; i++) {
      const y = 1 - ((i + 0.5) / all) * (wild ? 1.12 : 1.42), a = i * 2.39996, flat = Math.sqrt(Math.max(0, 1 - y * y)), n = V(Math.cos(a) * flat, y, Math.sin(a) * flat), out1 = span(0.94, 1.05);
      const at = V(n.x * R * out1, base + n.y * H * out1, n.z * R * out1), aim = n.clone().add(V(span(-0.25, 0.25), 0.35, span(-0.25, 0.25))).normalize(), spin = span(0, TAU), size = span(0.92, 1.18);
      if (!lod && !wild && i % 3 === 2) continue;
      out.blooms.push([head("mum", open, lod, i % 2), facing(at, aim, spin, size * [1.35, 1.16, 1][lod] * (wild ? 1.15 : 1))]);
    }
    // the dark heart of the bush, and leaves showing between the flowers
    out.green.push(skinned(new THREE.SphereGeometry(1, [6, 8, 12][lod], [4, 5, 8][lod]).scale(R * 0.74, H * 0.76, R * 0.74).translate(0, base, 0), (x, y) => { const k = mix(0.2, 0.5, smooth(y, base - H, base + H)); return [k, k, k * 0.9]; }, { leaf: true, light: 0 }));
    if (wild) out.green.push(cane(arc(V(0, -0.02, 0), V(0, base - H * 0.5, 0)), 0.006, lod));
    for (let j = 0; j < (wild ? 5 : 70); j++) {
      const y = 0.8 - ((j + 0.5) / (wild ? 5 : 70)) * 1.6, a = j * 2.39996 + 1, flat = Math.sqrt(1 - y * y), n = V(Math.cos(a) * flat, y, Math.sin(a) * flat), dir = n.clone().add(V(0, span(0.1, 0.8), 0)), big = span(0.062, 0.088) * (wild ? 0.75 : 1), k = span(0.72, 1.1);
      dir.roll = span(-0.5, 0.5);
      if (j % few(lod) === 0) out.green.push(hang(broadLeaf(Math.min(lod, 1)), V(n.x * R * 0.66, base + n.y * H * 0.68, n.z * R * 0.66), dir, big * [1.5, 1.15, 1][lod], [k, k, k * 0.9]));
    }
  },
};
const SEEDS = { rose: 4242, tulip: 88, daisy: 512, sun: 61, lav: 930, mum: 77 };

// stage: "bud" | "bloom" | "wild" (a light single plant for meadows)
export function plant(kind, stage = "bloom", lod = 1) {
  if (crossById[kind]) return once(`plant ${kind} ${stage} ${lod}`, () => {
    const p = plant(baseOf(kind), stage, lod);
    return { flesh: recolour(p.flesh, kind), green: p.green };
  });
  return once(`plant ${kind} ${stage} ${lod}`, () => {
    // heads first: building one uses the same random numbers
    const out = { blooms: [], green: [] }, wild = stage === "wild";
    PLANTS_warm(kind, stage, lod);
    reseed(SEEDS[kind]);
    PLANTS[kind](out, lod, stage, wild);
    return { flesh: mergeGeometries(out.blooms.map(([g, m]) => placed(g, m))), green: mergeGeometries(out.green) };
  });
}
function PLANTS_warm(kind, stage, lod) {
  const open = stage === "bud" && kind !== "rose" ? 0 : 1, n = { rose: 4, tulip: 4, daisy: 3, sun: 1, lav: 2, mum: 2 }[kind];
  for (let i = 0; i < n; i++) head(kind, open, lod, i);
  if (kind === "rose") roseLeaf(lod);
  if (kind === "sun" || kind === "mum") broadLeaf(Math.min(lod, kind === "mum" ? 1 : 2));
}

// A young plant: a few leaves just out of the soil.
export function sprout(kind, lod) {
  kind = baseOf(kind);
  return once(`sprout ${kind} ${lod}`, () => {
    reseed(SEEDS[kind] + 5);
    const parts = [];
    for (let j = 0; j < 7; j++) {
      const lean = span(0.3, 0.95), k = span(0.95, 1.3), strap = kind === "tulip", thinLeaf = kind === "lav";
      parts.push(sheet({ len: span(0.07, 0.13) * (strap ? 1.3 : 1), half: strap ? 0.016 : thinLeaf ? 0.005 : 0.022, bend: 0.03, r: 0.006, y: j > 3 ? 0.03 : 0, az: j * 2.39996, su: [2, 4, 7][lod], sv: [1, 2, 4][lod], shape: 0.6, belly: strap || thinLeaf ? 0.8 : 1.35, leaf: true, lean: (u) => lean + 0.55 * u * u, colour: (u) => [k * mix(0.8, 1.15, u), k, k * 0.8], light: (u) => mix(0.4, 1, u) }));
    }
    parts.push(cane(arc(V(0, -0.02, 0), V(0, 0.06, 0)), 0.004, lod));
    return { flesh: null, green: mergeGeometries(parts) };
  });
}

// One cut flower on its stem, for a hand, a vase or a picture on a button.
const CUT = {
  rose: [[3, 1.75, 0]], tulip: [[0, 1.75, 0]], daisy: [[0, 1.75, 0], [1, 1.35, 1], [2, 1.3, 2]], sun: [[0, 1.12, 0]],
  lav: [[0, 1.7, 0], [1, 1.55, 1], [0, 1.5, 2], [1, 1.45, 3], [0, 1.4, 4]], mum: [[0, 1.75, 0], [1, 1.7, 1], [0, 1.65, 2], [1, 1.6, 3], [0, 1.6, 4], [1, 1.5, 5]],
};
export function cut(name, tint = tintsOf(name)[0], lod = 2) {
  const key = `cut ${name} ${tint} ${lod}`, kind = baseOf(name);
  const parts = once(key, () => {
    const h = speciesById[kind].h, flesh = [], green = [];
    for (const [which] of CUT[kind]) head(kind, 1, lod, which);
    reseed(SEEDS[kind] + 9);
    for (const [which, size, i] of CUT[kind]) {
      const a = i * 1.35, reach = i ? (kind === "lav" ? 0.045 : 0.075) : 0, tip = V(Math.cos(a) * reach, h - (i ? span(0.03, 0.09) : 0), Math.sin(a) * reach);
      const curve = arc(V(0, i ? h * 0.35 : 0, 0), tip, 0.2), aim = kind === "sun" ? V(0, 0.8, 0.6) : V(Math.cos(a) * reach * 5, 1, Math.sin(a) * reach * 5).normalize();
      green.push(cane(curve, kind === "sun" ? 0.011 : kind === "lav" ? 0.003 : 0.0065, 2));
      const m = facing(tip, aim, a, kind === "rose" ? 0.098 * size : size);
      flesh.push(coloured_(placed(head(kind, 1, lod, which), m), tint));
    }
    if (kind === "tulip") for (const az of [0.6, 3.4]) green.push(sheet({ len: 0.26, half: 0.03, bend: 0.036, r: 0.006, y: h * 0.12, az, su: 8, sv: 4, shape: 0.75, belly: 0.72, leaf: true, lean: (u) => 0.25 + 0.7 * u * u, colour: () => [0.8, 1, 1.4] }));
    else if (kind === "lav") for (let j = 0; j < 8; j++) green.push(sheet({ len: 0.13, half: 0.005, bend: 0.05, y: h * 0.2 + j * 0.01, az: j * 2.4, su: 3, sv: 1, leaf: true, lean: () => 0.6, colour: () => [0.9, 1, 1.6] }));
    else for (let j = 0; j < 3; j++) {
      const a = 0.5 + j * 2.2, dir = V(Math.cos(a), 0.45, Math.sin(a));
      green.push(hang(kind === "rose" ? roseLeaf(2) : broadLeaf(2), V(0, h * (0.3 + j * 0.15), 0), dir, kind === "rose" ? 0.09 : kind === "sun" ? 0.17 : 0.1, [1, 1, 0.9]));
    }
    const all = mergeGeometries(flesh);
    return { flesh: name === kind ? all : recolour(all, name), green: mergeGeometries(green) };
  });
  const { green } = skinsOnce(), flesh = fleshOf(name), group = new THREE.Group();
  for (const [g, m] of [[parts.flesh, flesh], [parts.green, green]]) {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
function coloured_(g, tint) { // multiplies what is there
  const c = g.attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * tint[0], c.getY(i) * tint[1], c.getZ(i) * tint[2]);
  return g;
}

// ---------- colours ----------
const TINTS = {
  rose: [[0.88, 0.1, 0.24], [0.72, 0.02, 0.06], [0.95, 0.28, 0.4], [0.98, 0.44, 0.46], [1.0, 0.5, 0.3]],
  tulip: [[1.0, 0.24, 0.45], [0.86, 0.03, 0.09], [1.0, 0.66, 0.05], [0.5, 0.08, 0.5], [1.0, 0.72, 0.74], [1.0, 0.3, 0.08]],
  daisy: [[1, 1, 1], [1, 0.98, 1], [1, 0.8, 0.9]],
  sun: [[1, 1, 1], [1, 0.92, 0.9], [1, 1.06, 1.2]],
  lav: [[1, 1, 1], [1.12, 0.95, 1.05], [0.88, 0.95, 1.05]],
  mum: [[1, 1, 1], [1, 0.72, 0.8], [1, 1.12, 1.4]],
};
export const tintsOf = (kind) => TINTS[kind] ?? [[1, 1, 1]];
const fleshOf = (kind) => (crossById[kind]?.shine ? skinsOnce().shining : skinsOnce().flesh);
// A cross has the shape of its species and petals of its own colour. How much light passes tells
// petals from the middle of the flower; the species' own shading tells the foot from the tip.
function recolour(g, kind) {
  const { low, high, rim, heart, rainbow = 0 } = crossById[kind], base = baseOf(kind), out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) out.setAttribute(name, g.attributes[name]);
  out.setIndex(g.index);
  const { color, aThin, aDepth, normal, position } = g.attributes, c = new Float32Array(color.count * 3), hue = new THREE.Color();
  for (let i = 0; i < color.count; i++) {
    const r = color.getX(i), gr = color.getY(i), b = color.getZ(i);
    if (base !== "rose" && base !== "tulip" && base !== "lav" && aThin.getX(i) < 0.3) { // the middle
      const k = Math.max(r, gr, b);
      c.set(heart ? heart.map((v) => v * (0.55 + 0.45 * k)) : [r, gr, b], i * 3);
      continue;
    }
    const u = base === "rose" ? 1 - smooth(aDepth.getX(i), 0.05, 0.7) : base === "tulip" ? smooth(b, 0.55, 1) : base === "sun" ? smooth(gr, 0.4, 0.7) : base === "mum" ? smooth(gr, 0.3, 0.75) : base === "lav" ? smooth(b, 0.45, 0.98) : smooth(b, 0.76, 0.94);
    let tone = blend(low, high, u);
    if (rainbow) {
      hue.setHSL((Math.atan2(normal.getZ(i), normal.getX(i)) / TAU + 1 + normal.getY(i) * 0.25 + position.getY(i) * 1.2) % 1, 0.95, 0.52);
      tone = blend(tone, [hue.r * 1.05, hue.g * 1.05, hue.b * 1.05], rainbow);
    }
    if (rim && base === "tulip") tone = blend(tone, rim, smooth(r, 1.01, 1.08));
    const k = base === "daisy" || base === "tulip" ? 1 : 0.92 + 0.08 * u;
    c.set(tone.map((v) => v * k), i * 3);
  }
  out.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return out;
}
// Colour of a plant standing at u, v (0..1) in a bed: drifts across it instead of being scattered.
export function tintAt(kind, u, v, wobble, out = new THREE.Color()) {
  if (crossById[kind]) return out.setScalar(0.9 + 0.12 * ((wobble * 13.7) % 1));
  const list = kind === "rose" ? [[0.72, 0.02, 0.06], [0.88, 0.1, 0.24], [0.95, 0.28, 0.4], [0.98, 0.44, 0.46], [1.0, 0.5, 0.3]] : TINTS[kind];
  const k = kind === "tulip" ? Math.floor(wobble * 97) % 3 + (v > 0.5 ? 3 : 0) : kind === "mum" || kind === "daisy" ? (wobble < 0.72 ? 0 : wobble < 0.88 ? 1 : 2) : Math.round(u * (list.length - 1) + (wobble - 0.5) * 1.3);
  const [r, g, b] = list[Math.min(list.length - 1, Math.max(0, k))], light = 0.93 + 0.12 * ((wobble * 13.7) % 1);
  return out.setRGB(Math.min(1.15, r * light), g * light, b * light);
}

// ---------- many plants at once ----------
// Draws a list of things as instances, each at the level of detail its distance asks for.
// With `cull`, those outside the view are left out.
export const reach = { value: 1 }; // stretched or shrunk with picture quality
export function herd(scene, levels, { cull = false, cast = false } = {}) {
  let items = [], flat = null, tint = null, was = null, room = 0;
  const sets = levels.map(({ far, parts }) => ({ far, parts, meshes: [] }));
  const at = new THREE.Vector3(), look = new THREE.Vector3();
  const me = {
    share: 1,
    set(list) { // [Matrix4, Color]
      items = list;
      flat = new Float32Array(list.length * 16);
      tint = new Float32Array(list.length * 3);
      was = new Int8Array(list.length).fill(-2);
      list.forEach(([m, c], i) => { flat.set(m.elements, i * 16); tint.set([c.r, c.g, c.b], i * 3); });
      if (list.length > room) {
        room = list.length;
        for (const s of sets) {
          for (const m of s.meshes) { m.removeFromParent(); m.dispose(); }
          s.meshes = s.parts.filter(([g]) => g).map(([g, material]) => {
            const m = new THREE.InstancedMesh(g, material, room);
            m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3);
            m.castShadow = cast;
            m.receiveShadow = true;
            m.frustumCulled = false;
            m.matrixAutoUpdate = false;
            m.count = 0;
            m.visible = false;
            scene.add(m);
            return m;
          });
        }
      }
    },
    sort(camera, force = false) {
      if (!flat) return;
      at.copy(camera.position);
      camera.getWorldDirection(look);
      const wide = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.hypot(1, camera.aspect)) + 0.42, edge = wide > 1.5 ? -1 : Math.cos(wide);
      let changed = force;
      const n = items.length, drawn = Math.round(n * me.share), last = sets.length - 1;
      for (let i = 0; i < n; i++) {
        const dx = flat[i * 16 + 12] - at.x, dy = flat[i * 16 + 13] - at.y, dz = flat[i * 16 + 14] - at.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        let k = 0;
        while (k < last && d > sets[k].far * reach.value) k++;
        if (i >= drawn || (cull && d > 1.2 && (dx * look.x + dy * look.y + dz * look.z) / d < edge) || d > sets[last].far * reach.value) k = -1;
        if (k !== was[i]) { was[i] = k; changed = true; }
      }
      if (!changed) return;
      sets.forEach((s, k) => {
        const first = s.meshes[0];
        if (!first) return;
        const to = first.instanceMatrix.array, toTint = first.instanceColor.array;
        let c = 0;
        for (let i = 0; i < n; i++) if (was[i] === k) {
          for (let j = 0; j < 16; j++) to[c * 16 + j] = flat[i * 16 + j];
          for (let j = 0; j < 3; j++) toTint[c * 3 + j] = tint[i * 3 + j];
          c++;
        }
        for (const m of s.meshes) {
          if (m !== first) { m.instanceMatrix = first.instanceMatrix; m.instanceColor = s.parts.length > 1 && m.material === skinsOnce().green ? plain(room) : first.instanceColor; }
          m.count = c;
          m.visible = c > 0;
        }
        first.instanceMatrix.needsUpdate = first.instanceColor.needsUpdate = true;
      });
    },
    get size() { return items.length; },
  };
  return me;
}
// Leaves do not take the flower's colour.
const plain = (n) => { const size = Math.ceil(n / 64) * 64; return once(`plain ${size}`, () => new THREE.InstancedBufferAttribute(new Float32Array(size * 3).fill(1), 3)); };

export const NEAR = 1.25, MIDDLE = 4.2;
const skins = (p, kind) => [[p.flesh, fleshOf(kind)], [p.green, skinsOnce().green]];
export const plantHerd = (scene, kind, stage) =>
  herd(scene, [
    { far: NEAR, parts: skins(stage === "sprout" ? sprout(kind, 2) : plant(kind, stage, 2), kind) },
    { far: MIDDLE, parts: skins(stage === "sprout" ? sprout(kind, 1) : plant(kind, stage, 1), kind) },
    { far: 1e9, parts: skins(stage === "sprout" ? sprout(kind, 0) : plant(kind, stage, 0), kind) },
  ], { cast: true });
export const wildHerd = (scene, kind) =>
  herd(scene, [
    { far: 5.4, parts: skins(plant(kind, "wild", 1), kind) },
    { far: 1e9, parts: skins(plant(kind, "wild", 0), kind) },
  ], { cull: true });

// ---------- dew and sparkle on blooming plants ----------
// Where drops sit on one plant, worked out once from its finest petals.
const dropsOn = (name, kind = baseOf(name)) => once(`drops ${kind}`, () => {
  const { flesh } = plant(kind, "bloom", 2), p = flesh.attributes.position, nn = flesh.attributes.normal, dp = flesh.attributes.aDepth, n = V(0, 0, 0), list = [], stars = [];
  reseed(SEEDS[kind] + 31);
  const want = { rose: 46, tulip: 26, daisy: 20, sun: 22, lav: 10, mum: 24 }[kind];
  for (let tries = 0; tries < want * 16 && list.length < want; tries++) {
    const i = Math.floor(rnd() * p.count);
    if (dp.getX(i) > 0.42) continue;
    n.fromBufferAttribute(nn, i);
    if (n.y < 0) n.negate();
    if (n.y < 0.25) continue;
    const s = 0.0016 + 0.0036 * Math.pow(rnd(), 2.2);
    o.position.fromBufferAttribute(p, i).addScaledVector(n, s * 0.35);
    o.quaternion.setFromUnitVectors(UP, n);
    o.scale.set(s, s * 0.72, s);
    o.updateMatrix();
    list.push(o.matrix.clone());
    if (stars.length < 5 && n.y > 0.5) stars.push(o.position.clone().addScaledVector(n, 0.006));
  }
  return { list, stars };
});
export function dewOver(scene) {
  const { flesh } = skinsOnce(), most = 900;
  const mesh = new THREE.InstancedMesh(once("drop", () => new THREE.IcosahedronGeometry(1, 1)), once("dew", dewMaterial), most);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.count = 0;
  scene.add(mesh);
  let plants = [], wink = null;
  const m = new THREE.Matrix4(), at = new THREE.Vector3();
  return {
    flesh,
    set(list) { // [Matrix4, kind] of every plant in bloom
      plants = list;
      wink?.removeFromParent();
      wink?.geometry.dispose();
      wink = null;
      const points = list.flatMap(([mat, kind]) => dropsOn(kind).stars.map((s) => at.copy(s).applyMatrix4(mat).toArray()));
      if (points.length) {
        reseed(99);
        wink = glints(points, 0.07);
        wink.renderOrder = 3;
        scene.add(wink);
      }
    },
    sort(camera) {
      let n = 0;
      for (const [mat, kind] of plants) {
        if (at.setFromMatrixPosition(mat).distanceTo(camera.position) > 2) continue; // too small to see farther off
        for (const d of dropsOn(kind).list) if (n < most) mesh.setMatrixAt(n++, m.multiplyMatrices(mat, d));
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
