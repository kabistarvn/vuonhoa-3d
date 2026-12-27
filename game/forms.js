// Small shapes and sums the contest grounds are made with.
import * as THREE from "three";
import { mergeGeometries } from "./flora.js";
import { worldUV } from "./gfx.js";
import { shared, paintColor, canvasTexture } from "./kit.js";

export const TAU = Math.PI * 2;
export const { lerp, clamp, smoothstep } = THREE.MathUtils;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export { mergeGeometries as merge, shared, paintColor, canvasTexture };

// A shape made once and used in every round.
export const keep = (key, make) => shared(`form-${key}`, () => { const g = make(); g.userData.kept = true; return g; });

// The same throws of the dice on every screen, from one shared number.
export function dice(seed) {
  let a = (seed >>> 0) || 1;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.span = (lo, hi) => lo + f() * (hi - lo);
  f.int = (n) => Math.floor(f() * n);
  f.of = (list) => list[Math.floor(f() * list.length)];
  f.mix = (list) => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  return f;
}

// ---------- solids in one colour, ready to be merged ----------
export const solid = (g, colour, x = 0, y = 0, z = 0) => paintColor(worldUV((g.index ? g.toNonIndexed() : g).translate(x, y, z), 1), colour);
export const box = (w, h, d, x, y, z, colour) => solid(new THREE.BoxGeometry(w, h, d), colour, x, y, z);
export const tube = (r0, r1, h, x, y, z, colour, n = 16) => solid(new THREE.CylinderGeometry(r1, r0, h, n), colour, x, y, z);
export const ball = (r, x, y, z, colour, sy = 1, n = 16) => solid(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(1, sy, 1), colour, x, y, z);
export const cone = (r, h, x, y, z, colour, n = 16) => solid(new THREE.ConeGeometry(r, h, n), colour, x, y, z);
export const hoop = (r, t, x, y, z, colour, n = 28) => solid(new THREE.TorusGeometry(r, t, 8, n).rotateX(Math.PI / 2), colour, x, y, z);

// A flower big enough to stand on, or to wear: petals round a domed heart.
export function bigFlower(r, petals, colour, heart = 0xffd23f, thick = 0.12, y = 0) {
  const parts = [], c = new THREE.Color(colour);
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU, reach = r * 0.6, w = Math.min(r * 0.52, (Math.PI * r * 0.68) / petals);
    const g = new THREE.SphereGeometry(1, 14, 9).scale(r * 0.42, thick * (i % 2 ? 0.95 : 1.05), w).translate(reach, y, 0).rotateY(a);
    parts.push(solid(g, c.clone().multiplyScalar(i % 2 ? 0.92 : 1.04)));
  }
  parts.push(solid(new THREE.SphereGeometry(r * 0.33, 18, 10).scale(1, (thick / (r * 0.33)) * 1.5, 1).translate(0, y + thick * 0.25, 0), heart));
  return mergeGeometries(parts);
}

export const paint = (env) => shared("form-paint", () => new THREE.MeshStandardMaterial({ map: env.tex.paint.map, normalMap: env.tex.paint.normalMap, vertexColors: true, roughness: 0.55 }));
export const timber = (env) => shared("form-wood", () => new THREE.MeshStandardMaterial({ map: env.tex.wood.map, normalMap: env.tex.wood.normalMap, vertexColors: true, roughness: 0.7 }));

export function mesh(geometry, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}
// Something drawn flat on the grass: `draw` gets a pen and the size of the sheet.
export function carpet(w, d, px, draw, { y = 0.02, x = 0, z = 0, lit = true, order = 0 } = {}) {
  const map = canvasTexture(Math.round(w * px), Math.round(d * px), (g) => draw(g, Math.round(w * px), Math.round(d * px), px));
  const M = lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new M({ map, color: lit ? 0xd6d2cc : 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - order, polygonOffsetUnits: -4 }));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.renderOrder = order - 3;
  m.userData.own = true;
  return m;
}
// A picnic cloth: scalloped edge, soft checks, and a wreath of printed flowers along the rim.
export function cloth(g, x, y, w, h, px, { fill, edge, check = "rgba(255,255,255,.3)", prints = ["#ff7fa8", "#ffc22e", "#7cc4ff", "#ffffff"], round = 1.2, step = 1.1 }) {
  const bow = px * 0.27, inner = [x + bow, y + bow, w - bow * 2, h - bow * 2], side = (n, f) => { for (let i = 0; i <= n; i++) f(i / n); };
  g.save();
  g.fillStyle = edge;
  const dot = (cx, cy) => { g.beginPath(); g.arc(cx, cy, bow, 0, 7); g.fill(); }, R = px * round;
  side(Math.round((w - R * 2) / (bow * 1.7)), (u) => { const cx = x + R + (w - R * 2) * u; dot(cx, y + bow); dot(cx, y + h - bow); });
  side(Math.round((h - R * 2) / (bow * 1.7)), (u) => { const cy = y + R + (h - R * 2) * u; dot(x + bow, cy); dot(x + w - bow, cy); });
  for (const [cx, cy, a] of [[x + R, y + R, 2], [x + w - R, y + R, 3], [x + w - R, y + h - R, 0], [x + R, y + h - R, 1]]) side(Math.ceil((R * 1.57) / (bow * 1.7)), (u) => dot(cx + Math.cos((a + u) * 1.5708) * (R - bow), cy + Math.sin((a + u) * 1.5708) * (R - bow)));
  g.beginPath(); g.roundRect(...inner, R - bow); g.fillStyle = fill; g.fill();
  g.clip();
  g.fillStyle = check;
  for (let i = 0; i * step * px < w; i += 2) g.fillRect(x + i * step * px, y, step * px, h);
  for (let j = 0; j * step * px < h; j += 2) g.fillRect(x, y + j * step * px, w, step * px);
  g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = px * 0.07; g.beginPath(); g.roundRect(x + bow * 2.1, y + bow * 2.1, w - bow * 4.2, h - bow * 4.2, R - bow); g.stroke();
  let n = 0;
  const bloom = (cx, cy) => { const r = px * (n % 3 ? 0.15 : 0.21), c = prints[n % prints.length]; g.globalAlpha = 0.8; g.fillStyle = c; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + n; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.74, 0, 7); g.fill(); } g.fillStyle = c === "#ffc22e" ? "#fff3c0" : "#ffd23f"; g.beginPath(); g.arc(cx, cy, r * 0.62, 0, 7); g.fill(); g.globalAlpha = 1; n++; };
  const rim = bow * 3.9;
  side(Math.round((w - rim * 2) / (px * 0.92)), (u) => { const cx = x + rim + (w - rim * 2) * u; bloom(cx, y + rim); bloom(cx, y + h - rim); });
  const rows = Math.round((h - rim * 2) / (px * 0.92));
  for (let i = 1; i < rows; i++) { const cy = y + rim + ((h - rim * 2) * i) / rows; bloom(x + rim, cy); bloom(x + w - rim, cy); }
  g.restore();
}
// Words or a number that always face the camera.
export function sign(text, { size = 0.9, fill = "#fff", edge = "#c2407a", w = 256, h = 128, font = 84 } = {}) {
  const map = canvasTexture(w, h, (g) => {
    g.font = `900 ${font}px system-ui, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.lineWidth = font * 0.2; g.strokeStyle = edge; g.strokeText(text, w / 2, h / 2, w - 24);
    g.fillStyle = fill; g.fillText(text, w / 2, h / 2, w - 24);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, fog: false, toneMapped: false }));
  s.scale.set(size * (w / h), size, 1);
  s.userData.own = true;
  return s;
}
// Lets go of what a round made for itself; shared shapes and skins stay.
export function drop(group) {
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (!o.isSprite && !o.geometry?.userData.kept) o.geometry?.dispose(); // one still in use elsewhere is simply sent to the card again
    if (!o.userData.own) return;
    o.material?.map?.dispose();
    o.material?.dispose();
  });
  group.clear();
}
