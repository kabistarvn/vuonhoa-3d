// The lawn: clumps of slender blades that bend over. Far clumps have fewer, broader blades.
import * as THREE from "three";
import { mergeGeometries } from "./flora.js";
import { thin, breeze, reseed, span } from "./living.js";
import { herd } from "./plants.js";

function clump(blades, rows, broad) {
  reseed(303);
  const parts = [];
  for (let b = 0; b < blades; b++) {
    const a = b * 2.39996, h = span(0.55, 1), lean = span(0.12, 0.5), w = span(0.02, 0.034) * broad, pos = [], nor = [], col = [], light = [], idx = [];
    rows.forEach((u, i) => {
      const out = 0.05 + lean * u * u, y = h * (u - 0.16 * lean * u * u), half = w * (1 - Math.pow(u, 1.8) * 0.97);
      for (const s of [-1, 1]) {
        pos.push(Math.cos(a) * out - Math.sin(a) * half * s, y, Math.sin(a) * out + Math.cos(a) * half * s);
        nor.push(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35);
        const k = 0.24 + 0.86 * u;
        col.push(k * (0.62 + 0.4 * u), k, k * 0.5);
        light.push(u);
      }
      if (i) { const n = i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("aThin", new THREE.Float32BufferAttribute(light, 1));
    g.setIndex(idx);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

let made = null;
// spots: [x, z, height of the grass, height of the ground]
export function lawn(scene, spots) {
  if (!made) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0x9fcf4e });
    thin(mat, { through: [1.3, 1.25, 0.35], amount: 1.2, soft: 0.08, twoSided: true });
    breeze(mat, 0.09, 1);
    made = { near: clump(7, [0, 0.55, 1], 1), far: clump(5, [0, 1], 1.7), mat };
  }
  const grass = herd(scene, [{ far: 4.5, parts: [[made.near, made.mat]] }, { far: 26, parts: [[made.far, made.mat]] }], { cull: true });
  reseed(404);
  const o = new THREE.Object3D();
  grass.set(spots.map(([x, z, h, y]) => {
    const patchy = 0.5 + 0.5 * Math.sin(x * 1.3 + Math.sin(z * 0.9) * 2) * Math.cos(z * 1.1);
    o.position.set(x, y - 0.006, z);
    o.rotation.set(span(-0.15, 0.15), span(0, 6.3), span(-0.15, 0.15));
    o.scale.set(span(0.13, 0.19), h * (0.8 + 0.5 * patchy), span(0.13, 0.19));
    o.updateMatrix();
    return [o.matrix.clone(), new THREE.Color(span(0.8, 1.15) + 0.15 * patchy, span(0.86, 1.08), span(0.7, 1))];
  }));
  return grass;
}
