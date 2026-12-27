// The list of flowers, the game's random numbers and a few small shapes. The plants themselves
// are in plants.js.
import * as THREE from "three";
import { mergeGeometries } from "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/utils/BufferGeometryUtils.js";

export { mergeGeometries };

export const SPECIES = [
  { id: "tulip", name: "Tulip", h: 0.42 },
  { id: "rose", name: "Hồng", h: 0.46 },
  { id: "daisy", name: "Cúc", h: 0.36 },
  { id: "sun", name: "Hướng dương", h: 0.6 },
  { id: "lav", name: "Oải hương", h: 0.36 },
  { id: "mum", name: "Mâm xôi", h: 0.4 },
];
export const speciesById = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

let seed = 11;
export const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const between = (a, b) => a + rand() * (b - a);

// One petal or leaf: a tapered, cupped strip with a darker midrib and a lighter rim.
export function petal({ len, width, angle, curl = 0, cup = 0.3, base, tip, az = 0, su = 6, sv = 4, point = 0.65, vein = 0.16 }) {
  const spine = [[0, 0]];
  for (let i = 1; i <= su; i++) {
    const th = angle + curl * (i / su);
    const [x, y] = spine[i - 1];
    spine.push([x + (Math.cos(th) * len) / su, y + (Math.sin(th) * len) / su]);
  }
  const pos = [], colors = [], idx = [];
  const a = new THREE.Color(base), b = new THREE.Color(tip), c = new THREE.Color();
  for (let i = 0; i <= su; i++) {
    const u = i / su;
    const w = width * Math.pow(Math.sin(Math.PI * (u * 0.9 + 0.07)), point);
    for (let j = 0; j <= sv; j++) {
      const v = (j / sv) * 2 - 1;
      pos.push(spine[i][0], spine[i][1] + cup * v * v * w, (v * w) / 2);
      c.copy(a).lerp(b, Math.pow(u, 1.3));
      const shade = 1 - vein * Math.max(0, 1 - Math.abs(v) * 3) + 0.12 * v * v * u - 0.28 * Math.max(0, 0.35 - u);
      colors.push(c.r * shade, c.g * shade, c.b * shade);
    }
  }
  for (let i = 0; i < su; i++)
    for (let j = 0; j < sv; j++) {
      const p = i * (sv + 1) + j, q = p + sv + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.rotateY(az);
  return g.toNonIndexed();
}

// An open water lily, about 20 cm across.
export const lotus = () =>
  mergeGeometries([0, 1].flatMap((k) => Array.from({ length: 7 }, (_, j) => petal({ len: 0.11 - k * 0.03, width: 0.055, angle: 0.55 + k * 0.5, curl: 0.3, cup: 0.5, base: 0xffd1e4, tip: 0xff5fa0, az: j * 0.898 + k * 0.45, su: 3, sv: 2 }))));

// A solid shape coloured from bottom (color) to top (color2), with a little grain.
export function tinted(geo, color, color2 = color, grain = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const a = new THREE.Color(color), b = new THREE.Color(color2), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.copy(a).lerp(b, (p.getY(i) - min.y) / (max.y - min.y || 1));
    const n = 1 + grain * (Math.sin(p.getX(i) * 913 + p.getZ(i) * 677 + p.getY(i) * 431) * 0.5);
    col.set([c.r * n, c.g * n, c.b * n], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.deleteAttribute("uv");
  return g;
}

// A seed on its little mound of soil.
export const seedGeometry = () =>
  mergeGeometries([
    tinted(new THREE.IcosahedronGeometry(0.11, 2).scale(1, 0.4, 1), 0x2a1407, 0x5c321a, 0.6).translate(0, 0.005, 0),
    tinted(new THREE.IcosahedronGeometry(0.026, 1).scale(1.4, 0.8, 1), 0xc9a15e, 0xf2d99a).translate(0.01, 0.052, 0),
  ]);
