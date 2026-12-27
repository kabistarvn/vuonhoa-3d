// What several contests share: splashes, and things thrown from one player at another.
import * as THREE from "three";
import { clamp, keep, shared, TAU } from "./forms.js";
import { cut } from "./plants.js";

const drops = 110, o = new THREE.Object3D();

// Rings on the water or the grass and drops that fly up and fall.
export function splashes(A) {
  const ringSkin = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const rings = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(keep("splash-ring", () => new THREE.RingGeometry(0.8, 1, 36).rotateX(-Math.PI / 2)), ringSkin()); m.visible = false; m.userData.own = true; m.t = 9; A.floor.add(m); return m; });
  const spray = new THREE.InstancedMesh(keep("splash-drop", () => new THREE.SphereGeometry(0.075, 7, 5)), shared("splash-drops", () => new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.9, envMapIntensity: 1.4 })), drops);
  spray.frustumCulled = false;
  const colour = new THREE.Color();
  for (let i = 0; i < drops; i++) spray.setColorAt(i, colour.set(0xffffff));
  A.floor.add(spray);
  const bits = Array.from({ length: drops }, () => ({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));
  let nextRing = 0, nextDrop = 0;
  return {
    at(x, y, z, { tint = 0xbfefff, size = 1, n = 14 } = {}) {
      const r = rings[nextRing++ % rings.length];
      r.position.set(x, y + 0.03, z);
      r.material.color.set(tint);
      r.t = 0;
      r.size = size;
      colour.set(tint);
      for (let i = 0; i < n; i++) {
        const k = nextDrop++ % drops, b = bits[k], a = Math.random() * TAU, v = (0.8 + Math.random() * 1.6) * Math.sqrt(size);
        Object.assign(b, { t: 0, x, y: y + 0.1, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (2.2 + Math.random() * 2.6) * Math.sqrt(size), low: y });
        spray.setColorAt(k, colour);
      }
      spray.instanceColor.needsUpdate = true;
    },
    update(dt) {
      for (const r of rings) {
        r.t += dt;
        r.visible = r.t < 0.7;
        if (!r.visible) continue;
        r.scale.setScalar((0.25 + r.t * 1.7) * r.size);
        r.material.opacity = 0.95 * (1 - r.t / 0.7);
      }
      bits.forEach((b, i) => {
        b.t += dt;
        const on = b.t < 1 && b.y >= b.low - 0.05;
        if (on) { b.vy -= 12 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
        o.position.set(b.x, b.y, b.z);
        o.scale.setScalar(on ? 1 - b.t * 0.6 : 0);
        o.updateMatrix();
        spray.setMatrixAt(i, o.matrix);
      });
      spray.instanceMatrix.needsUpdate = true;
    },
  };
}

// Balls in flight. The one who throws writes it down in p.d.s: [number, from x, from z, to x, to z,
// when] or, for a ball that follows somebody, their seat in place of the target. Every page flies it;
// the page of the one it lands on decides whether it hit.
export function balls(A, { splash, shape, skin, reach = 0.95, hit, land, follow = false, high = 2.4, size = 1, tint = 0xbfefff, mark = true }) {
  const air = [], pool = [], marks = [];
  const take = (list, make) => { let m = list.find((q) => !q.visible); if (!m) { m = make(); A.floor.add(m); list.push(m); } m.visible = true; return m; };
  const span = (b) => (follow ? 0.75 : clamp(0.42 + Math.hypot(b.tx - b.x, b.tz - b.z) * 0.055, 0.45, 1.15));
  const two = (v) => Math.round(v * 100) / 100;
  function start(p, s) {
    const b = { p, n: s[0], x: A.num(s[1], -30, 30), z: A.num(s[2], -30, 30), tx: A.num(s[3], -30, 30), tz: A.num(s[4], -30, 30), t: A.num(s[5], 0, 999) };
    b.to = follow ? A.players.find((q) => q.seat === b.tx) : null;
    if (follow && !b.to) return;
    b.long = span(b);
    if (A.t > b.t + b.long + 0.5) return;
    b.m = take(pool, () => { const m = new THREE.Mesh(shape, skin); m.castShadow = true; return m; });
    if (mark && !follow) {
      b.mark = take(marks, () => { const m = new THREE.Mesh(keep("splash-ring", () => new THREE.RingGeometry(0.8, 1, 36).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })); m.userData.own = true; return m; });
      b.mark.position.set(b.tx, 0.06, b.tz);
      b.mark.material.color.set(p.colour);
    }
    air.push(b);
  }
  return {
    air,
    throw(p, tx, tz) {
      p.mind.thrown = (p.mind.thrown ?? Math.max(0, ...(p.d.s ?? []).map((s) => A.whole(s[0], 0, 1e6)))) + 1;
      p.d.s = [...(p.d.s ?? []), [p.mind.thrown, two(p.x), two(p.z), two(tx), two(tz), two(A.t)]].slice(-3);
      if (p === A.me) A.sound("whoosh");
    },
    update(dt) {
      for (const p of A.players) for (const s of Array.isArray(p.d.s) ? p.d.s.slice(0, 3) : [])
        if (Array.isArray(s) && A.whole(s[0], 0, 1e6) > (p.mind.flown ?? 0)) { p.mind.flown = A.whole(s[0], 0, 1e6); start(p, s); }
      for (let i = air.length - 1; i >= 0; i--) {
        const b = air[i], u = clamp((A.t - b.t) / b.long, 0, 1), tx = b.to ? b.to.x : b.tx, tz = b.to ? b.to.z : b.tz;
        b.m.position.set(b.x + (tx - b.x) * u, 1.1 + Math.sin(u * Math.PI) * high * (b.long / 0.9) - u * 0.75, b.z + (tz - b.z) * u);
        b.m.rotation.set(u * 5, u * 7, 0);
        b.m.scale.setScalar(size * (1 + Math.sin(A.t * 20) * 0.06));
        if (b.mark) b.mark.scale.setScalar(reach * (1.25 - 0.25 * u));
        if (u < 1) continue;
        air.splice(i, 1);
        b.m.visible = false;
        if (b.mark) b.mark.visible = false;
        splash.at(tx, 0.03, tz, { tint, size: reach, n: 16 });
        if (Math.hypot(tx - (A.me?.x ?? 99), tz - (A.me?.z ?? 99)) < 4) A.sound("pop");
        land?.(b, tx, tz);
        for (const q of A.players) if (q.local && !q.out && (b.to ? b.to === q : Math.hypot(q.x - tx, q.z - tz) < reach && q.y < 1)) hit?.(q, b.p, b);
      }
    },
  };
}

// A balloon full of water, tied at the top.
export const balloonShape = () => keep("water-balloon", () => new THREE.LatheGeometry([[0.001, -0.2], [0.1, -0.185], [0.185, -0.11], [0.215, 0], [0.18, 0.11], [0.09, 0.19], [0.03, 0.225], [0.05, 0.265], [0.001, 0.27]].map(([x, y]) => new THREE.Vector2(x, y)), 20));
export const balloonSkin = (colour = 0x36b4ff) => shared(`water-balloon-${colour}`, () => new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.2, transparent: true, opacity: 0.86, envMapIntensity: 1.5 }));

// Many cut flowers at once, drawn kind by kind. Each: { kind, x, y, z, rx, ry, rz, s }.
export function flock(list, cast = true) {
  const g = new THREE.Group(), by = new Map();
  for (const f of list) (by.get(f.kind) ?? by.set(f.kind, []).get(f.kind)).push(f);
  for (const [kind, all] of by) for (const part of cut(kind, undefined, 1).children) {
    const m = new THREE.InstancedMesh(part.geometry, part.material, all.length);
    all.forEach((f, i) => { o.position.set(f.x, f.y ?? 0, f.z); o.rotation.set(f.rx ?? 0, f.ry ?? 0, f.rz ?? 0); o.scale.setScalar(f.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = cast;
    m.receiveShadow = true;
    m.frustumCulled = false;
    g.add(m);
  }
  return g;
}

// Everybody gives everybody one to three flowers, one after the other. A mark stands in p.d.m, by seat.
export function voting(A, { from, each, word }) {
  const order = A.players.map((p) => p.seat), marks = (p) => order.map((s) => { const q = A.players.find((x) => x.seat === s); return q === p ? 0 : A.whole(q?.d.m?.[p.seat], 0, 3); }).filter(Boolean);
  let shown = -2, given = -1;
  const v = {
    get at() { return A.running && A.t >= from ? Math.floor((A.t - from) / each) : -1; },
    get on() { return v.at >= 0 && v.at < order.length ? A.players[v.at] : null; },
    past: (p) => A.t >= from + (A.players.indexOf(p) + 1) * each,
    mean: (p) => { const l = marks(p); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; },
    give(p, seat, n) { p.d.m = A.players.map((_, i) => A.whole(p.d.m?.[i], 0, 3)); p.d.m[seat] = n; },
    // the buttons, for whoever is looked at now
    tray() {
      const p = v.on;
      if (!p) return null;
      if (p === A.me) return [A.h("p", { class: "note" }, "Mọi người đang chấm của bạn…")];
      const mine = A.whole(A.me?.d.m?.[p.seat], 0, 3);
      return [A.h("p", { class: "note" }, `Bạn chấm ${word} của ${A.name(p)}:`), A.h("div", { class: "grid" }, ...[1, 2, 3].map((n) => A.h("button", { class: `tile mark ${mine === n ? "on" : ""}`, onclick: () => { v.give(A.me, p.seat, n); A.sound("pop"); A.tray(v.tray()); } }, "🌸".repeat(n), A.h("small", {}, ["Được", "Đẹp", "Tuyệt!"][n - 1]))))];
    },
    tick(change) {
      if (v.at !== shown) { shown = v.at; given = -1; change(v.on, shown); if (A.me && shown >= 0) A.tray(v.tray()); }
      const p = v.on;
      if (p) { const n = marks(p).length; if (n !== given) { if (given >= 0 && n > given) { A.fx.burst(v.spot?.x ?? p.x, 1.6, v.spot?.z ?? p.z, 10, 0.5); if (p === A.me) A.sound("coin"); } given = n; } }
    },
  };
  return v;
}
