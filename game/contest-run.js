// Contests of running and jumping: sinking lily leaves, musical flowers, the climb, the barrow race
// and the relay.
import * as THREE from "three";
import { dice, clamp, lerp, smoothstep, TAU, V, merge, keep, shared, solid, ball, box, tube, cone, hoop, bigFlower, paint, timber, mesh, carpet, sign, paintColor, cloth } from "./forms.js";
import { pool, leafPad, leafSkin, lotusSkin, bigLotus, plankUV } from "./grounds.js";
import { splashes, balls } from "./contest-kit.js";
import { cut } from "./plants.js";
import { glow } from "./gfx.js";

const o = new THREE.Object3D(), tone = new THREE.Color();
const r1 = (v) => Math.round(v * 10) / 10;
const hearts = (n) => "❤️".repeat(Math.max(0, n));
const planks = (w, h, d, x, y, z, along = "x", k = 1) => paintColor(plankUV(new THREE.BoxGeometry(w, h, d), along, 1.4).translate(x, y, z), new THREE.Color().setScalar(k));

// ---------------------------------------------------------------- 1. leaves that sink
function lily(A) {
  const RX = 6.35, RZ = 8.5, R = 1.02, TOP = 0.17, NEVER = -99;
  A.floor.add(pool(A.env, RX, RZ));
  const splash = splashes(A), pads = [];
  for (let r = -3; r <= 3; r++) for (let c = -2; c <= (r % 2 ? 1 : 2); c++) pads.push({ x: (c + (r % 2 ? 0.5 : 0)) * 2.36, z: r * 2.32, turn: A.dice() * TAU, touch: NEVER });
  // from the rim inwards the leaves go for good; two are left at the end
  const order = pads.map((p, i) => i).sort((a, b) => Math.hypot(pads[b].x, pads[b].z * 0.75) - Math.hypot(pads[a].x, pads[a].z * 0.75) + (A.dice() - 0.5) * 4);
  order.forEach((i, k) => { pads[i].end = k < pads.length - 2 ? 20 + (k / (pads.length - 2)) * 44 : 999; });
  const skin = new THREE.InstancedMesh(leafPad(), leafSkin(), pads.length);
  skin.castShadow = skin.receiveShadow = true;
  skin.frustumCulled = false;
  A.floor.add(skin);
  const lotuses = new THREE.InstancedMesh(bigLotus(), lotusSkin(), 14);
  lotuses.castShadow = true;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.2, c = Math.cos(a), n = Math.sin(a), e = 0.72;
    o.position.set(Math.sign(c) * Math.abs(c) ** e * (RX - 0.42), 0.12, Math.sign(n) * Math.abs(n) ** e * (RZ - 0.42));
    o.rotation.set(0, i * 1.7, 0);
    o.scale.setScalar(0.62 + (i % 3) * 0.12);
    o.updateMatrix();
    lotuses.setMatrixAt(i, o.matrix);
  }
  A.floor.add(lotuses);

  // How a leaf is now: 0 firm .. 1 about to go, and whether one can stand on it.
  function state(p, t = A.t) {
    const shake = Math.max(0.85, 2.0 - p.touch * 0.016), down = p.touch + shake, back = down + 3.6;
    if (t > p.end) { const u = (t - p.end) / 1.5; return { up: u < 1, k: clamp(u, 0, 1), y: u < 1 ? 0 : -clamp((u - 1) * 2.2, 0, 1.3) }; }
    if (t < p.touch || t > back + 0.4) return { up: true, k: 0, y: 0 };
    if (t < down) return { up: true, k: (t - p.touch) / shake, y: 0 };
    if (t < back) return { up: false, k: 1, y: -clamp((t - down) * 3.2, 0, 1.3) };
    return { up: true, k: 0, y: -1.3 * (1 - (t - back) / 0.4) };
  }
  const under = (x, z, wide = 0.1) => pads.findIndex((p) => Math.hypot(p.x - x, p.z - z) < R + wide && state(p).up);
  const floorOf = (x, z) => (under(x, z) >= 0 ? TOP : -3);
  const touch = (i) => { const p = pads[i]; if (A.running && A.t > 0.8 && A.t < p.end && (p.touch === NEVER || A.t > p.touch + Math.max(0.85, 2.0 - p.touch * 0.016) + 4)) p.touch = A.t; };
  const lives = (p) => p.d.l ?? 2;

  return {
    view: { w: 13.4, d: 17.9, tilt: 56 },
    last: "Hết giờ!",
    seat(p, i) {
      const start = pads.filter((q) => q.end > 40).sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z)), at = start[Math.floor((i / A.players.length) * start.length)];
      Object.assign(p, { x: at.x, z: at.z, y: TOP, a: Math.atan2(at.x, at.z) });
    },
    step(p, inp, dt) {
      if (p.out) return;
      if (p.mind.wet > 0) {
        if ((p.mind.wet -= dt) > 0) return;
        const best = [...pads].map((q) => ({ q, s: (state(q).up && state(q).k === 0 ? 5 : 0) + Math.min(8, q.end - A.t) - Math.hypot(q.x, q.z) * 0.1 - A.players.filter((o2) => o2 !== p && !o2.out && Math.hypot(o2.x - q.x, o2.z - q.z) < 1.2).length * 3 })).sort((a, b) => b.s - a.s)[0].q;
        Object.assign(p, { x: best.x, z: best.z, y: 2.6, vx: 0, vy: 0, vz: 0, ground: false, hidden: false });
      }
      A.run(p, inp, dt, { speed: 4.3, jump: 6.4, floor: floorOf, edge: { x: RX - 0.2, z: RZ - 0.2 } });
      if (p.y > 0) A.push(p);
      if (p.ground) { const i = under(p.x, p.z); if (i >= 0) touch(i); }
      if (p.y < -0.3) {
        splash.at(p.x, 0.12, p.z, { size: 1.5, n: 22 });
        p.d.l = lives(p) - 1;
        p.vy = 0;
        if (p === A.me) { A.sound("bad"); A.pop(p.d.l > 0 ? "Tõm! Còn 1 mạng" : "Ướt hết rồi!", { x: p.x, y: 0, z: p.z }, "blue"); }
        if (p.d.l <= 0) { p.out = true; p.d.t = r1(A.t); p.y = 0; }
        else { p.mind.wet = 0.8; p.hidden = true; }
      }
    },
    think(p) {
      const m = p.mind;
      m.skill ??= 0.55 + Math.random() * 0.45;
      const here = under(p.x, p.z), now = here >= 0 ? state(pads[here]).k : 1;
      if (m.to === undefined || !state(pads[m.to]).up || (m.to === here && now > 0.3 + (1 - m.skill) * 0.55) || (m.next ?? 0) < A.t) {
        m.next = A.t + 1.4 + Math.random() * 1.6;
        const near = pads.map((q, i) => ({ q, i, d: Math.hypot(q.x - p.x, q.z - p.z) })).filter(({ q, i, d }) => i !== here && d < 2.95 && state(q).up);
        near.forEach((n) => { n.s = (1 - state(n.q).k) * 3 * m.skill + Math.min(6, n.q.end - A.t) * 0.6 * m.skill - A.players.filter((x) => x !== p && !x.out && Math.hypot(x.x - n.q.x, x.z - n.q.z) < 1).length + Math.random() * 1.6; });
        near.sort((a, b) => b.s - a.s);
        if (near.length) m.to = near[0].i;
      }
      if (m.to === undefined) return A.still;
      const go = A.toward(p, pads[m.to].x, pads[m.to].z, 0.35);
      return { x: go.x, z: go.z, act: p.ground && go.d > 0.5 && under(p.x + go.x * 0.42, p.z + go.z * 0.42, 0) < 0 };
    },
    tick(dt) {
      if (A.host) for (const p of A.players) if (!p.local && !p.out && !p.hidden && p.y > 0 && p.y < TOP + 0.25) { const i = under(p.x, p.z); if (i >= 0) touch(i); }
      pads.forEach((p, i) => {
        const s = state(p), wob = s.k * 0.09;
        if (s.k > 0.98 && !p.gone && !s.up) { p.gone = true; splash.at(p.x, 0.12, p.z, { size: 0.9, n: 6 }); }
        if (s.up) p.gone = false;
        o.position.set(p.x, 0.115 + s.y + Math.sin(A.t * 1.7 + i) * 0.012, p.z);
        o.rotation.set(Math.sin(A.t * 24 + i) * wob, p.turn, Math.cos(A.t * 21 + i * 2) * wob);
        o.scale.setScalar(R * (1 - s.k * 0.06));
        o.updateMatrix();
        skin.setMatrixAt(i, o.matrix);
        skin.setColorAt(i, tone.setRGB(1 + s.k * 2.6, 1 + s.k * 0.1, 1 - s.k * 0.4));
      });
      skin.instanceMatrix.needsUpdate = true;
      skin.instanceColor.needsUpdate = true;
      for (const p of A.players) if (!p.local && p.out && !p.mind.fell) { p.mind.fell = true; splash.at(p.x, 0.12, p.z, { size: 1.5, n: 20 }); A.cheer(1); }
      splash.update(dt);
    },
    world: () => ({ k: pads.map((p) => Math.round(p.touch * 10)) }),
    take(w) { if (Array.isArray(w.k)) pads.forEach((p, i) => { const v = A.num(w.k[i], -990, 9999, -990) / 10; if (v > p.touch || A.t - p.touch > 1) p.touch = v; }); },
    score: (p) => (p.out ? A.num(p.d.t, 0, 999) : 1000 + lives(p) * 100),
    text: (p) => (p.out ? `💦 ${Math.round(A.num(p.d.t, 0, 999))}s` : hearts(lives(p))),
    over: () => A.players.filter((p) => !p.out).length <= 1,
    floorAt: (p) => (p.y > TOP - 0.05 && under(p.x, p.z) < 0 ? 0.1 : p.y > 0 ? TOP : 0.1),
  };
}

// ---------------------------------------------------------------- 2. when the music stops
function chairs(A) {
  const splash = splashes(A);
  A.floor.add(carpet(13.4, 17.6, 44, (g, w, h2, px) => {
    cloth(g, 2, 2, w - 4, h2 - 4, px, { fill: "#ffc3d6", edge: "#f0699a", check: "rgba(255,255,255,.16)", round: 2.2 });
    for (let i = 7; i > 0; i--) { g.fillStyle = ["#ffb0ca", "#ffd98a", "#a9dcff", "#c3ea9c"][i % 4]; g.beginPath(); g.ellipse(w / 2, h2 / 2, i * px * 0.76, i * px * 1.0, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = px * 0.06; g.stroke(); }
  }));
  // a gramophone whose horn is a flower
  const box1 = [planks(1.25, 0.5, 1.25, 0, 0.4, 0, "x", 1.05), planks(1.45, 0.12, 1.45, 0, 0.1, 0, "x", 0.8), planks(1.4, 0.08, 1.4, 0, 0.69, 0, "x", 1.15)];
  const gold = [tube(0.52, 0.52, 0.05, 0, 0.76, 0, 0x33242c, 30), tube(0.15, 0.15, 0.06, 0, 0.77, 0, 0xff6f91, 20), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => ball(0.1, a * 0.62, 0.06, b * 0.62, 0xffc52e, 1, 10)))];
  const horn = new THREE.Group();
  const bell = new THREE.LatheGeometry([[0.05, 0], [0.075, 0.35], [0.13, 0.7], [0.3, 1.0], [0.62, 1.2], [0.92, 1.24], [0.98, 1.2]].map(([x, y]) => new THREE.Vector2(x, y)), 40).toNonIndexed();
  const at = bell.attributes.position, tint = [];
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i), z = at.getZ(i), a = Math.atan2(z, x), k = smoothstep(y, 0.7, 1.24); at.setXYZ(i, x * (1 + k * 0.12 * Math.cos(a * 5)), y + k * 0.09 * Math.cos(a * 5), z * (1 + k * 0.12 * Math.cos(a * 5))); tone.setRGB(lerp(1, 0.75, k), lerp(0.86, 0.13, k), lerp(0.5, 0.5, k)); tint.push(tone.r, tone.g, tone.b); }
  bell.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3));
  bell.computeVertexNormals();
  horn.add(mesh(bell, shared("horn-skin", () => glow(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.4 }), 0.12))));
  horn.position.set(0, 0.85, 0.35);
  horn.rotation.x = 0.62;
  A.floor.add(mesh(merge(box1), timber(A.env)), mesh(merge(gold), paint(A.env)), horn);

  const spotShape = keep("chair-flower", () => bigFlower(0.86, 8, 0xffffff, 0xffd23f, 0.1, 0.08)), tints = [0xff7fa8, 0xffc52e, 0x59b8ff, 0xb48cff, 0xff8a4a, 0x7ed957, 0xff9dd0];
  const seats = Array.from({ length: 7 }, (_, i) => { const m = mesh(spotShape, shared(`chair-${i}`, () => { const c = paint(A.env).clone(); c.color.set(tints[i]).multiplyScalar(1.05); return c; })); m.scale.setScalar(0); A.floor.add(m); return m; });
  let R = 0, phase = "m", since = 0, spots = [], own = [], order = [], big = 0;
  const alive = () => A.players.filter((p) => !order.includes(p.seat));
  const music = (r) => 3 + dice(A.seed + r * 31)() * 3.4;
  const places = (r, n) => { // apart from each other, away from the horn
    const d = dice(A.seed + r * 977 + 5), list = [];
    for (let t = 0; t < 900 && list.length < n; t++) { const x = d.span(-5, 5), z = d.span(-7, 7); if (Math.hypot(x, z) > 2.4 && list.every((s) => Math.hypot(s.x - x, s.z - z) > 2.2 - t * 0.0015)) list.push({ x, z }); }
    return list;
  };
  const seatsFor = (left) => (left >= 7 ? left - 2 : left - 1);
  function enter(next, at2) {
    const was = phase;
    phase = next;
    since = at2;
    if (next === "c") {
      spots = places(R, seatsFor(alive().length));
      own = own.length === spots.length && was === "c" ? own : spots.map(() => -1);
      A.music(false);
      A.sound("rare");
      A.big("Nhạc dừng!", true);
    }
    if (next === "m") { A.music(true); own = []; }
  }
  return {
    view: { w: 13.4, d: 17.6, tilt: 56 },
    seat(p, i, n) { const a = (i / n) * TAU; Object.assign(p, { x: Math.cos(a) * 3.4, z: Math.sin(a) * 4.4, a: -a }); },
    step(p, inp, dt) {
      if (p.out) return;
      const c = own.indexOf(p.seat);
      if (c >= 0 && spots[c]) { // sitting: nobody can take it away
        const k = 1 - Math.exp(-14 * dt);
        p.x += (spots[c].x - p.x) * k; p.z += (spots[c].z - p.z) * k; p.y += (0.16 - p.y) * k;
        p.stun = p.rush = 0;
        return;
      }
      if (p.y > 0 && p.ground) p.ground = false;
      A.run(p, inp, dt, { speed: 4.5, dash: 2.2, floor: () => 0 });
      A.bumped(p, 6);
      A.push(p);
      const d = Math.hypot(p.x, p.z);
      if (d < 1.25 && d > 0.01) { p.x *= 1.25 / d; p.z *= 1.25 / d; }
    },
    think(p) {
      const m = p.mind;
      if (phase !== "c") { m.react = 0.18 + Math.random() * 0.62; m.to = -1; const a = Math.atan2(p.z / 1.3, p.x) + 0.6, far = 3.3 + (p.seat % 3) * 0.7; const g = A.toward(p, Math.cos(a) * far, Math.sin(a) * far * 1.3, 0.1); return { x: g.x * 0.62, z: g.z * 0.62, act: false }; }
      if (A.t - since < m.react) return A.still;
      if (m.to < 0 || own[m.to] >= 0) m.to = spots.map((s, i) => ({ i, d: Math.hypot(s.x - p.x, s.z - p.z) + Math.random() * 1.6 })).filter(({ i }) => own[i] < 0).sort((a, b) => a.d - b.d)[0]?.i ?? -1;
      if (m.to < 0) return A.still;
      const g = A.toward(p, spots[m.to].x, spots[m.to].z, 0.1);
      return { x: g.x, z: g.z, act: g.d > 1.6 && p.cool <= 0 && Math.random() < 0.03 };
    },
    tick(dt) {
      if (A.host && A.running) {
        if (phase === "m" && A.t - since > music(R)) enter("c", A.t);
        if (phase === "c") {
          const free = alive().filter((p) => !own.includes(p.seat));
          for (const p of free) { const c = spots.findIndex((s, i) => own[i] < 0 && Math.hypot(s.x - p.x, s.z - p.z) < 0.68); if (c >= 0) own[c] = p.seat; }
          if (!own.includes(-1) || A.t - since > 6) {
            const lost = alive().filter((p) => !own.includes(p.seat)).sort((a, b) => a.seat - b.seat);
            order = [...order, ...lost.map((p) => p.seat)];
            enter("x", A.t);
          }
        }
        if (phase === "x" && A.t - since > 1.5 && alive().length > 1) { R += 1; enter("m", A.t); }
      }
      for (const p of A.players) if (order.includes(p.seat) && !p.mind.left) {
        p.mind.left = true;
        A.fx.burst(p.x, 0.6, p.z, 16, 0.5);
        splash.at(p.x, 0.03, p.z, { tint: 0xffd9e6, size: 1.2, n: 12 });
        if (p === A.me) { A.pop("Hết chỗ rồi!", p, "red"); A.sound("bad"); }
        if (p.local) p.out = true;
      }
      big += ((phase === "c" || phase === "x" ? 1 : 0) - big) * Math.min(1, dt * 14);
      seats.forEach((m, i) => { const s = spots[i]; m.visible = !!s && big > 0.02; if (!s) return; const mine = own[i] >= 0; m.position.set(s.x, 0, s.z); m.rotation.y = A.t * (mine ? 0 : 1.4) + i; m.scale.setScalar(big * (mine ? 1.12 : 1 + Math.sin(A.t * 9) * 0.06)); });
      horn.scale.setScalar(phase === "m" ? 1 + Math.sin(A.t * 12.5) * 0.06 : 1);
      horn.rotation.z = phase === "m" ? Math.sin(A.t * 6.2) * 0.1 : 0;
      splash.update(dt);
    },
    world: () => ({ r: R, h: phase, t: Math.round(since * 10), o: order, c: own }),
    take(w) {
      const list = (l, lo) => (Array.isArray(l) ? l.slice(0, 8).map((v) => A.whole(v, lo, 7, lo)) : []);
      R = A.whole(w.r, 0, 20); order = list(w.o, 0);
      const next = ["m", "c", "x"].includes(w.h) ? w.h : "m";
      if (next !== phase) enter(next, A.num(w.t, 0, 9999) / 10);
      if (next === "x" && spots.length === 0) spots = places(R, Array.isArray(w.c) ? w.c.length : 0);
      if (next !== "m") own = list(w.c, -1);
    },
    begin() { since = A.t; },
    score: (p) => (order.includes(p.seat) ? order.indexOf(p.seat) : 100),
    text: (p) => (order.includes(p.seat) ? "Ra" : own.includes(p.seat) ? "✅" : "🌸"),
    over: () => alive().length <= 1,
  };
}

// ---------------------------------------------------------------- 3. up the trellis
function climb(A) {
  const TOP = 17.3, BELLS = 3, UP = 8.5, FALL = 17, W = 5.6;
  const splash = splashes(A), rows = [], d = A.dice;
  for (let k = 0; k < 10; k++) {
    const n = k === 0 ? 4 : 2 + (d() < 0.45 ? 1 : 0), start = d.span(-W, -W + (2 * W) / n);
    for (let i = 0; i < n; i++) {
      const kind = k > 0 && d() < 0.17 ? "spring" : k > 1 && d() < 0.3 ? "move" : "still";
      rows.push({ x0: clamp(start + (i * 2 * W) / n + d.span(-0.5, 0.5), -W + 0.4, W - 0.4), y: 1.35 + k * 1.72 + d.span(-0.12, 0.12), kind, ph: d.span(0, 6), hit: -9, tint: d.int(5) });
    }
  }
  const xOf = (f, t = A.t) => (f.kind === "move" ? clamp(f.x0, -W + 1.4, W - 1.4) + Math.sin(t * 1.15 + f.ph) * 1.35 : f.x0);
  // the frame: slats, posts, and a rail with bells on top
  const wood = [], bits = [], back = -0.95;
  for (let i = -5; i <= 5; i++) wood.push(planks(0.09, TOP + 0.9, 0.06, i * 1.16, (TOP + 0.9) / 2, back, "y", 0.92));
  for (let i = 0; i < 13; i++) wood.push(planks(12.4, 0.09, 0.06, 0, 0.7 + i * 1.42, back + 0.06, "x", 0.98));
  for (const s of [-1, 1]) wood.push(planks(0.34, TOP + 2.2, 0.34, s * 6.25, (TOP + 2.2) / 2, back, "y", 1.1));
  wood.push(planks(13.6, 0.36, 0.5, 0, TOP + 1.95, back + 0.1, "x", 1.12));
  for (const s of [-1, 1]) bits.push(ball(0.36, s * 6.25, TOP + 2.45, back, 0xffc52e, 1, 18));
  A.floor.add(mesh(merge(wood), timber(A.env)));
  const bells = [];
  for (let i = -2; i <= 2; i++) { const b = mesh(keep("climb-bell", () => merge([solid(new THREE.LatheGeometry([[0.001, 0.02], [0.13, 0], [0.18, -0.12], [0.23, -0.34], [0.33, -0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 24), 0xffc52e), ball(0.09, 0, -0.45, 0, 0xe08a10, 1, 10), hoop(0.33, 0.035, 0, -0.46, 0, 0xffe07a)])), shared("bell-skin", () => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.22, metalness: 0.55, envMapIntensity: 1.3 }))); b.position.set(i * 2.2, TOP + 1.72, 0.1); b.scale.setScalar(1.35); A.floor.add(b); bells.push(b); }
  // from up here one sees fields of tulips, row after row, all the way to the hills
  {
    const HUES = [0xff5a7d, 0xffc93a, 0xffffff, 0xb07bff, 0xff8a4a, 0xff9dc2, 0xe83e5f], n = 32 * 90, g = keep("climb-field", () => merge([new THREE.SphereGeometry(1, 5, 3).scale(0.52, 0.32, 0.32).toNonIndexed()].map((q) => paintColor(q, 0xffffff)))), m = new THREE.InstancedMesh(g, shared("climb-field", () => new THREE.MeshLambertMaterial({ vertexColors: true })), n);
    m.frustumCulled = false;
    let i = 0;
    for (let r = 0; r < 32; r++) { const z = -24 - r * 0.95, tint = tone.set(HUES[Math.floor(r / 3) % HUES.length]).clone(); for (let k = 0; k < 90; k++) { const x = (k - 44.5) * (0.95 + r * 0.02); o.position.set(x + Math.sin(k * 7 + r) * 0.12, A.ground.stage.height(x, z) + 0.16 + r * r * 0.0125, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1 + r * 0.022); if (r % 3 === 2) o.scale.set(0.001, 0.001, 0.001); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i++, tone.copy(tint).multiplyScalar(0.8 + 0.25 * Math.abs(Math.sin(k * 3.7 + r * 1.3)))); } }
    A.floor.add(m);
  }
  // leaves and roses climbing it
  const leaves = [];
  for (let i = 0; i < 420; i++) { const x = d.span(-6.2, 6.2), y = d() ** 0.85 * (TOP + 1.6), s = d.span(0.16, 0.36); leaves.push(solid(new THREE.SphereGeometry(s, 6, 4).scale(1, 0.75, 0.3).rotateZ(d() * 6), tone.setRGB(d.span(0.12, 0.3), d.span(0.42, 0.66), d.span(0.08, 0.16)).clone(), x, y, back + 0.12 + d() * 0.1)); }
  bits.push(...leaves);
  A.floor.add(mesh(merge(bits), paint(A.env)));
  for (let i = 0; i < 46; i++) { const c = cut(["rose", "rose.blue", "daisy", "mum", "rose"][i % 5], undefined, 1); c.scale.setScalar(d.span(1.2, 1.9)); c.position.set(d.span(-6.1, 6.1), d() * (TOP + 1), back + 0.12); c.rotation.set(1.15, d() * 0.8, d.span(-0.5, 0.5)); c.traverse((m) => { m.castShadow = false; }); A.floor.add(c); }

  const colours = [0xff7fa8, 0xffb52e, 0x6bb8ff, 0xb08cff, 0xff8f6a];
  const sets = ["still", "move", "spring"].map((kind) => {
    const list = rows.filter((f) => f.kind === kind), g = keep(`climb-${kind}`, () => (kind === "spring" ? merge([bigFlower(0.98, 13, 0xffc21a, 0x7a4a22, 0.12), hoop(0.45, 0.07, 0, 0.12, 0, 0xffe48a)]) : bigFlower(0.98, 7, 0xffffff, 0xffd23f, 0.13)));
    const m = new THREE.InstancedMesh(g, paint(A.env), Math.max(1, list.length));
    m.count = list.length;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    list.forEach((f, i) => m.setColorAt(i, tone.set(kind === "spring" ? 0xffffff : kind === "move" ? 0xd9f0ff : colours[f.tint])));
    A.floor.add(m);
    return { m, list };
  });
  const bees = [4.9, 9.9, 14.4].map((y, i) => { const b = mesh(keep("climb-bee", () => merge([ball(0.3, 0, 0, 0, 0xffc52e, 0.85, 14), hoop(0.27, 0.06, 0, 0, 0, 0x33241a).rotateZ(Math.PI / 2), ball(0.12, 0.27, 0.06, 0.12, 0xffffff, 1.2, 8), ball(0.06, 0.32, 0.07, 0.2, 0x22160e, 1, 6), ...[-1, 1].map((s) => solid(new THREE.SphereGeometry(0.2, 10, 6).scale(0.6, 0.1, 1), 0xeaf8ff, -0.04, 0.3, s * 0.22))])), paint(A.env)); b.scale.setScalar(1.25); A.floor.add(b); return { b, y, ph: i * 2.2, v: 0.55 + i * 0.12 }; });
  const beeX = (b) => Math.sin(A.t * b.v + b.ph) * 5.2;
  const puffs = new Map(); // a dandelion for each on the way down
  const puffShape = keep("climb-puff", () => { const parts = [tube(0.018, 0.018, 1.1, 0, 0.55, 0, 0x8fbf5a, 6)]; for (let i = 0; i < 46; i++) { const h = 1 - (2 * (i + 0.5)) / 46, a = i * 2.4, r = Math.sqrt(1 - h * h); parts.push(ball(0.075, Math.cos(a) * r * 0.42, 1.45 + h * 0.42, Math.sin(a) * r * 0.42, 0xffffff, 1, 5)); } return merge(parts); });

  return {
    view: { wall: { w: 13.4, h: 20.4, y: 9.6 } },
    names: "real",
    last: "Hết giờ!",
    seat(p, i, n) { Object.assign(p, { x: -4.9 + (i / (n - 1)) * 9.8, y: 0, z: 0.3, a: Math.PI }); p.ground = true; },
    step(p, inp, dt) {
      const m = p.mind;
      p.stun = Math.max(0, p.stun - dt);
      p.cool = Math.max(0, p.cool - dt);
      if (!A.running) return;
      if (p.d.g) { // hanging on a dandelion
        p.vx += (inp.x * 3.4 - p.vx) * Math.min(1, dt * 5);
        p.x = clamp(p.x + p.vx * dt, -W, W);
        p.y -= 8.2 * dt;
        p.a = Math.PI;
        if (p.y <= 0.1) { p.d.g = 0; p.y = 0; p.vy = UP; }
        return;
      }
      if (inp.act && p.cool <= 0) { m.high = true; p.cool = 5; if (p === A.me) { A.sound("tick"); A.pop("Lấy đà!", p, "blue"); } }
      const was = p.y;
      p.vx += ((p.stun > 0 ? 0 : inp.x) * 5.6 - p.vx) * Math.min(1, dt * 9);
      p.x += (p.vx + p.kx) * dt;
      p.kx *= Math.exp(-5 * dt);
      p.x = clamp(p.x, -W - 0.2, W + 0.2);
      p.vy -= FALL * dt;
      p.y += p.vy * dt;
      p.z = 0.3;
      p.a += Math.atan2(Math.sin(Math.PI - inp.x * 1.0 - p.a), Math.cos(Math.PI - inp.x * 1.0 - p.a)) * Math.min(1, dt * 10);
      const bounce = (power) => { p.vy = m.high ? 12.4 : power; if (m.high) { m.high = false; A.fx.burst(p.x, p.y + 0.2, 0.6, 14, 0.4); } if (p === A.me) A.sound(power > UP ? "whoosh" : "pop"); };
      if (p.vy < 0) {
        const f = rows.find((q) => was >= q.y - 0.02 && p.y <= q.y && Math.abs(xOf(q) - p.x) < 0.98);
        if (f) { p.y = f.y; m.on = f; f.hit = A.t; bounce(f.kind === "spring" ? 11.9 : UP); }
        else if (p.y <= 0) { p.y = 0; m.on = null; bounce(UP); }
      }
      for (const b of bees) if (p.stun <= 0 && Math.hypot(beeX(b) - p.x, b.y - p.y - 0.8) < 0.72) { p.stun = 0.55; p.vy = Math.min(p.vy, -2); p.kx = Math.sign(p.x - beeX(b) || 1) * 5; if (p === A.me) { A.sound("bad"); A.pop("Ong húc!", p, "red"); } }
      if (p.y > TOP) {
        p.d.n = (p.d.n ?? 0) + 1;
        p.d.g = 1;
        p.vy = 0;
        A.fx.burst(p.x, TOP + 0.8, 0.4, 30, 0.8);
        A.cheer(1.5);
        if (p === A.me) { A.sound("win"); A.pop(`🔔 ${p.d.n}/${BELLS}`, { x: p.x, y: p.y - 2, z: 0 }, "gold"); }
      }
    },
    think(p) {
      const m = p.mind;
      if (p.d.g) return A.still;
      m.skill ??= 0.6 + Math.random() * 0.4;
      const from = m.on?.y ?? 0, key = `${from}|${Math.sign(p.vy)}`;
      if (key !== m.key) {
        m.key = key;
        const reach = rows.filter((q) => q.y > from + 0.4 && q.y < from + (m.high ? 4 : 2.05)).sort((a, b) => Math.abs(xOf(a) - p.x) - Math.abs(xOf(b) - p.x)), pick = Math.random() < m.skill ? reach[0] : reach[1] ?? reach[0];
        m.to = pick ?? rows.filter((q) => q.y <= p.y).sort((a, b) => b.y - a.y || Math.abs(xOf(a) - p.x) - Math.abs(xOf(b) - p.x))[0];
        m.off = (Math.random() - 0.5) * (1.7 - m.skill);
      }
      const x = m.to ? xOf(m.to, A.t + 0.2) + m.off : 0;
      return { x: clamp((x - p.x) * 2.2, -1, 1), z: 0, act: p.cool <= 0 && Math.random() < 0.006 };
    },
    tick(dt) {
      for (const { m, list } of sets) {
        list.forEach((f, i) => { const dip = Math.max(0, 1 - (A.t - f.hit) * 4); o.position.set(xOf(f), f.y - 0.14 - dip * 0.16, 0.3); o.rotation.set(0.1, f.ph + (f.kind === "spring" ? A.t * 0.7 : 0), 0); o.scale.set(1 + dip * 0.08, 1 - dip * 0.3, 1 + dip * 0.08); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
        m.instanceMatrix.needsUpdate = true;
      }
      for (const b of bees) { const x = beeX(b), way = Math.cos(A.t * b.v + b.ph); b.b.position.set(x, b.y + Math.sin(A.t * 5 + b.ph) * 0.13, 0.35); b.b.rotation.y = way > 0 ? 0.35 : Math.PI - 0.35; }
      bells.forEach((b, i) => { const near = A.players.some((p) => p.y > TOP - 0.6 && Math.abs(p.x - b.position.x) < 1.5); b.userData.ring = near ? 1 : (b.userData.ring ?? 0) * Math.exp(-1.5 * dt); b.rotation.z = Math.sin(A.t * 13 + i) * 0.5 * b.userData.ring; });
      for (const p of A.players) {
        let f = puffs.get(p);
        if (p.d.g && !f) { f = mesh(puffShape, paint(A.env)); f.position.set(0.24, 0.9, 0); p.hold.add(f); puffs.set(p, f); }
        if (f) f.visible = !!p.d.g;
      }
      A.charge(1 - (A.me?.cool ?? 0) / 5);
      splash.update(dt);
    },
    score: (p) => A.whole(p.d.n, 0, 99) * 20 + (p.d.g ? 0 : clamp(p.y, 0, 19)),
    text: (p) => (A.whole(p.d.n, 0, 99) >= BELLS ? "🏁" : `🔔${A.whole(p.d.n, 0, 99)}`),
    over: () => A.players.some((p) => A.whole(p.d.n, 0, 99) >= BELLS),
    floorAt: (p) => (p.y > 0.3 ? -50 : 0),
  };
}

// ---------------------------------------------------------------- 4. eight barrows on one track
const LOOP = [[-3.2, 7.35], [1.4, 7.5], [5.0, 6.3], [5.2, 3.2], [1.9, 2.2], [1.7, -0.4], [5.1, -1.7], [5.2, -5.6], [2.2, -7.5], [-1.1, -6.6], [-1.6, -3.6], [-4.6, -3.4], [-5.35, -0.2], [-2.4, 1.6], [-2.6, 4.0], [-5.4, 4.7]];
function carts(A) {
  const LAPS = 4, WIDE = 1.12, N = 480;
  const curve = new THREE.CatmullRomCurve3(LOOP.map(([x, z]) => V(x, 0, z)), true, "centripetal");
  const LONG = curve.getLength(), pts = curve.getSpacedPoints(N).slice(0, N), dir = pts.map((p, i) => pts[(i + 1) % N].clone().sub(pts[(i + N - 1) % N]).normalize());
  const at = (s) => { const i = Math.floor((((s % LONG) + LONG) % LONG) / LONG * N) % N; return { p: pts[i], d: dir[i], i }; };
  const splash = splashes(A);
  const line = (g, px, w, h2) => { g.beginPath(); pts.forEach((p, i) => g[i ? "lineTo" : "moveTo"](w / 2 + p.x * px, h2 / 2 + p.z * px)); g.closePath(); };
  A.floor.add(carpet(13.6, 18.6, 58, (g, w, h2, px) => {
    g.lineJoin = "round";
    const stroke = (wide, colour, dash = []) => { line(g, px, w, h2); g.setLineDash(dash); g.lineWidth = wide * px; g.strokeStyle = colour; g.stroke(); g.setLineDash([]); };
    stroke(WIDE * 2 + 0.62, "rgba(70,60,20,.28)");
    stroke(WIDE * 2 + 0.46, "#ffffff");
    stroke(WIDE * 2 + 0.46, "#ff6f91", [px * 0.42, px * 0.42]);
    stroke(WIDE * 2, "#d9ab72");
    stroke(WIDE * 1.5, "#e2b982");
    for (let i = 0; i < 2600; i++) { const p = pts[Math.floor(Math.random() * N)], a = Math.random() * 7, r = Math.random() * WIDE * 0.96; g.fillStyle = Math.random() < 0.5 ? "rgba(140,90,40,.16)" : "rgba(255,240,210,.25)"; g.beginPath(); g.arc(w / 2 + (p.x + Math.cos(a) * r) * px, h2 / 2 + (p.z + Math.sin(a) * r) * px, 1 + Math.random() * 3, 0, 7); g.fill(); }
    // which way to go
    for (let s = 6; s < LONG; s += LONG / 9) { const { p, d } = at(s); g.save(); g.translate(w / 2 + p.x * px, h2 / 2 + p.z * px); g.rotate(Math.atan2(d.z, d.x)); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = px * 0.13; g.lineCap = "round"; for (const k of [-0.25, 0.2]) { g.beginPath(); g.moveTo((k - 0.16) * px, -0.34 * px); g.lineTo((k + 0.16) * px, 0); g.lineTo((k - 0.16) * px, 0.34 * px); g.stroke(); } g.restore(); }
    const { p, d } = at(0);
    g.save(); g.translate(w / 2 + p.x * px, h2 / 2 + p.z * px); g.rotate(Math.atan2(d.z, d.x));
    for (let i = 0; i < 2; i++) for (let j = 0; j < 10; j++) { g.fillStyle = (i + j) % 2 ? "#3a2a20" : "#fffaf0"; g.fillRect((i * 0.23 - 0.23) * px, (-WIDE + (j * WIDE) / 5) * px, 0.235 * px, (WIDE / 5) * px + 1); }
    g.restore();
  }));
  // the start gate, flowers and hay inside the bends
  const gate = [], { p: g0, d: gd } = at(0), sx = -gd.z, sz = gd.x;
  for (const s of [-1, 1]) gate.push(planks(0.16, 2.6, 0.16, g0.x + sx * s * 1.5, 1.3, g0.z + sz * s * 1.5, "y", 1.1));
  A.floor.add(mesh(merge(gate), timber(A.env)));
  const banner = sign("XUẤT PHÁT", { size: 0.62, w: 420, h: 100, font: 66 });
  banner.position.set(g0.x, 2.55, g0.z);
  A.floor.add(banner);
  const d0 = dice(77), off = (x, z) => Math.min(...pts.map((p) => Math.hypot(p.x - x, p.z - z)));
  const kinds = ["tulip", "daisy", "rose", "mum", "lav"];
  for (let i = 0, n = 0; i < 700 && n < 74; i++) { const x = d0.span(-6, 6), z = d0.span(-8.2, 8.2), far = off(x, z); if (far < 1.62) continue; const c = cut(kinds[Math.floor((x + z + 20) * 0.35) % 5], undefined, 1); c.position.set(x, 0, z); c.rotation.set(d0.span(-0.2, 0.2), d0() * 6, d0.span(-0.2, 0.2)); c.scale.setScalar(d0.span(1.1, 1.5)); A.floor.add(c); n++; }
  const pads = [0.18, 0.52, 0.8].map((u) => { const { p, d } = at(u * LONG), m = carpet(1.5, 2.0, 60, (g, w, h2) => { g.fillStyle = "#3fc3ff"; g.beginPath(); g.roundRect(4, 4, w - 8, h2 - 8, 18); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 9; g.lineJoin = "round"; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(w * 0.22, h2 * (0.36 + i * 0.24)); g.lineTo(w / 2, h2 * (0.16 + i * 0.24)); g.lineTo(w * 0.78, h2 * (0.36 + i * 0.24)); g.stroke(); } }, { order: 1, y: 0.03 }); m.position.x = p.x; m.position.z = p.z; m.rotation.y = Math.atan2(-d.x, -d.z); A.floor.add(m); return { x: p.x, z: p.z }; });
  const bagShape = keep("pollen-bag", () => merge([ball(0.24, 0, 0.2, 0, 0xffd23f, 0.95, 14), hoop(0.12, 0.04, 0, 0.42, 0, 0xe05a86), ball(0.13, 0, 0.5, 0, 0xffe48a, 0.6, 10), ball(0.05, 0.12, 0.42, 0.05, 0xe05a86, 1, 6)]));
  const bags = [0.09, 0.27, 0.4, 0.62, 0.72, 0.92].flatMap((u, i) => [-0.5, 0.5].map((k) => { const { p, d } = at(u * LONG), m = mesh(bagShape, paint(A.env)); m.position.set(p.x - d.z * k, 0, p.z + d.x * k); A.floor.add(m); return { m, x: m.position.x, z: m.position.z, gone: -9, i }; }));
  const dust = balls(A, { splash, follow: true, high: 1.8, tint: 0xffe26a, reach: 1.1, shape: bagShape, skin: paint(A.env), hit(p) {
    if (p.mind.safe > A.t || p.d.f) return;
    p.stun = 1.1;
    p.mind.safe = A.t + 2.6;
    p.vx *= 0.2; p.vz *= 0.2;
    if (p === A.me) { A.sound("bad"); A.pop("Hắt xì!", p, "gold"); }
  } });
  // a barrow in the driver's colour with flowers in it
  const barrow = (p) => {
    const g = new THREE.Group(), tint2 = new THREE.Color(p.colour ?? A.colours[p.seat]);
    const tub = new THREE.CylinderGeometry(0.36, 0.26, 0.34, 14).scale(1, 1, 1.25);
    g.add(mesh(merge([solid(tub, tint2, 0, 0.44, -0.72), solid(new THREE.TorusGeometry(0.36, 0.045, 8, 26).rotateX(Math.PI / 2).scale(1, 1, 1.25), tint2.clone().lerp(new THREE.Color(1, 1, 1), 0.45), 0, 0.61, -0.72), solid(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 14).scale(1, 1, 1.25), 0x6a4226, 0, 0.56, -0.72), solid(new THREE.TorusGeometry(0.17, 0.055, 8, 20).rotateY(Math.PI / 2), 0x5a3a28, 0, 0.2, -1.12), solid(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8).rotateZ(Math.PI / 2), 0xffd23f, 0, 0.2, -1.12), ...[-1, 1].map((s) => solid(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6).rotateX(Math.PI / 2 - 0.12), 0xb57a45, s * 0.24, 0.5, -0.32))]), paint(A.env)));
    [["rose", 0, -0.75], ["daisy", 0.17, -0.55], ["tulip", -0.17, -0.6], ["mum", 0.05, -0.98]].forEach(([k, x, z], i) => { const c = cut(k, undefined, 1); c.position.set(x, 0.42, z); c.rotation.set((z + 0.72) * 0.9, i, -x * 1.6); c.traverse((m) => { m.castShadow = false; }); g.add(c); });
    return g;
  };
  const got = (p) => A.whole(p.d.b, 0, 3), dist = (p) => A.num(p.d.s2, -99, 9999, p.mind.s ?? 0);
  const where = (p, i, reach) => { let best = i, far = 1e9; for (let k = -reach; k <= reach; k++) { const j = (i + k + N) % N, q = Math.hypot(pts[j].x - p.x, pts[j].z - p.z); if (q < far) { far = q; best = j; } } return { i: best, far }; };
  const ranked = () => [...A.players].sort((a, b) => (a.d.f && b.d.f ? a.d.f - b.d.f : a.d.f ? -1 : b.d.f ? 1 : dist(b) - dist(a)));
  return {
    view: { w: 13.2, d: 18.0, tilt: 60 },
    seat(p, i) {
      const { p: q, d } = at(-0.9 - Math.floor(i / 2) * 1.25), k = i % 2 ? 0.55 : -0.55;
      Object.assign(p, { x: q.x - d.z * k, z: q.z + d.x * k, a: Math.atan2(-d.x, -d.z) });
      const n = where(p, at(-0.9 - Math.floor(i / 2) * 1.25).i, 40);
      Object.assign(p.mind, { i: n.i, s: ((n.i / N) * LONG) - LONG });
      p.d.b = 1;
      p.hold.add(barrow(p));
    },
    step(p, inp, dt) {
      const m = p.mind, done = !!p.d.f;
      m.fast = Math.max(0, (m.fast ?? 0) - dt);
      m.far ??= 0;
      p.slow = (m.far > WIDE + 0.15 ? 0.6 : 1) * (m.fast > 0 ? 1.55 : 1) * (done ? 0.35 : 1) * (p === A.me ? 1 : m.pace ?? 1);
      if (done) { const q = at((m.i / N) * LONG + 1.5); inp = A.toward(p, q.p.x, q.p.z, 0.1); }
      A.run(p, { ...inp, act: false }, dt, { speed: 5.3, acc: 5.5, edge: { x: 6.5, z: 8.9 } });
      A.push(p, 0.8);
      if (inp.act && got(p) > 0 && !done && p.stun <= 0) {
        const mine = dist(p), ahead = A.players.filter((q) => q !== p && !q.d.f).map((q) => ({ q, g: dist(q) - mine })).filter(({ g }) => g > 0.3).sort((a, b) => a.g - b.g)[0]?.q ?? A.players.filter((q) => q !== p && !q.d.f).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        if (ahead) { p.d.b = got(p) - 1; dust.throw(p, ahead.seat, 0); }
      }
      const n = where(p, m.i, 14);
      let step = n.i - m.i;
      if (step > N / 2) step -= N;
      if (step < -N / 2) step += N;
      m.s += (step / N) * LONG;
      m.i = n.i;
      m.far = n.far;
      p.d.s2 = r1(m.s);
      if (!A.running || done) return;
      if (pads.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.85) && m.fast < 0.4) { m.fast = 0.85; if (p === A.me) A.sound("whoosh"); A.fx.burst(p.x, 0.3, p.z, 6, 0.3); }
      for (const b of bags) if (A.t - b.gone > 4 && got(p) < 3 && Math.hypot(b.x - p.x, b.z - p.z) < 0.72) { b.gone = A.t; p.d.b = got(p) + 1; if (p === A.me) { A.sound("coin"); A.pop("+1 túi phấn", p, "gold"); } }
      if (m.s >= LAPS * LONG) { p.d.f = r1(A.t); A.fx.burst(p.x, 1.2, p.z, 30, 0.8); A.cheer(1.6); if (p === A.me) { A.sound("win"); A.big(`Hạng ${ranked().indexOf(p) + 1}!`, true); } }
      else if (p === A.me && Math.floor(m.s / LONG) > (m.lap ?? 0)) { m.lap = Math.floor(m.s / LONG); A.big(m.lap === LAPS - 1 ? "Vòng cuối!" : `Vòng ${m.lap + 1}`, true); }
    },
    think(p) {
      const m = p.mind;
      m.lane ??= (Math.random() - 0.5) * 1.2;
      m.base ??= 0.84 + Math.random() * 0.12;
      if (Math.random() < 0.01) m.lane = (Math.random() - 0.5) * 1.3;
      const lead = A.me && !A.me.d.f ? dist(p) - dist(A.me) : 0;
      m.pace = m.base * (lead > 7 ? 0.92 : lead < -7 ? 1.07 : 1);
      const q = at((m.i / N) * LONG + 1.7), g = A.toward(p, q.p.x - q.d.z * m.lane, q.p.z + q.d.x * m.lane, 0.05);
      return { x: g.x, z: g.z, act: got(p) > 0 && Math.random() < 0.006 };
    },
    tick(dt) {
      for (const b of bags) { const near = A.players.find((p) => !p.local && Math.hypot(b.x - p.x, b.z - p.z) < 0.72); if (near && A.t - b.gone > 4) b.gone = A.t; b.m.visible = A.t - b.gone > 4 || b.gone < 0; b.m.rotation.y = A.t * 2 + b.i; b.m.position.y = 0.08 + Math.sin(A.t * 3 + b.i) * 0.06; }
      if (A.me) { A.charge(got(A.me) / 3); A.button({ label: `Phấn ×${got(A.me)}` }); }
      dust.update(dt);
      splash.update(dt);
    },
    score: (p) => (p.d.f ? 1e5 - p.d.f : dist(p)),
    rank: ranked,
    text: (p) => (p.d.f ? `🏁 ${Math.round(A.num(p.d.f, 0, 999))}s` : `V${clamp(Math.floor(dist(p) / LONG) + 1, 1, LAPS)}/${LAPS}`),
    over: () => { const f = A.players.filter((p) => p.d.f); return f.length >= A.players.length - 1 || (f.length > 0 && A.t > Math.min(...f.map((p) => p.d.f)) + 12 && (!A.players.some((p) => p.real && !p.d.f) || A.t > Math.min(...f.map((p) => p.d.f)) + 25)); },
  };
}

// ---------------------------------------------------------------- 5. the relay
function relay(A) {
  const END = 7.3, TURN = [0, 1, 2, 3, 1, 0, 3, 2], splash = splashes(A);
  const team = [0, 1].map((t) => A.players.filter((p) => p.team === t).sort((a, b) => a.seat - b.seat)), mid = [-3.35, 3.35];
  const legs = (t) => { const n = [0, 0, 0, 0]; for (let k = 0; k < 8; k++) { const r = TURN[k] % team[t].length; if (A.whole(team[t][r]?.d.g, 0, 9) <= n[r]) return k; n[r]++; } return 8; };
  const runner = (t) => { const k = legs(t); return k < 8 ? team[t][TURN[k] % team[t].length] : null; };
  const way = (k) => (k % 2 ? 1 : -1); // legs run away from the camera, then back
  // the same hurdles on both sides
  const d = A.dice, set = [];
  const kinds = d.mix(["hedge", "roll", "hedge", "roll", "mud", "hedge"]);
  kinds.forEach((kind, i) => set.push({ kind, z: -5.1 + i * 2.05, ph: d.span(0, 6), v: d.span(0.9, 1.4) }));
  A.floor.add(carpet(13.2, 17.6, 44, (g, w, h2, px) => {
    [["#ffb3cb", "#f2608f", 0], ["#a9d3ff", "#4f9ff0", 1]].forEach(([a, b, t]) => {
      const x = w / 2 + (mid[t] - 2.95) * px;
      cloth(g, x, 4, 5.9 * px, h2 - 8, px, { fill: a, edge: b, round: 0.9, prints: ["#ffffff"] });
      g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = px * 0.08; g.setLineDash([px * 0.4, px * 0.35]); for (const k of [-1, 1]) { g.beginPath(); g.moveTo(w / 2 + (mid[t] + k) * px, px * 1.6); g.lineTo(w / 2 + (mid[t] + k) * px, h2 - px * 1.6); g.stroke(); } g.setLineDash([]);
      for (const z of [-1, 1]) for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? "#ffffff" : b; g.fillRect(x + (0.1 + i * 0.475) * px, h2 / 2 + (z * 6.55 + j * 0.24 - 0.24) * px, 0.475 * px, 0.24 * px); }
    });
  }));
  const bushes = [], hay = [], rolls = [];
  for (let z = -8; z <= 8; z += 0.55) bushes.push(ball(0.3, Math.sin(z * 5) * 0.05, 0.26, z, z % 1 ? 0x57a83c : 0x4b9a35, 0.95, 9));
  for (const t of [0, 1]) for (const s of set) {
    if (s.kind === "hedge") for (let x = -2.6; x <= 2.61; x += 0.4) bushes.push(ball(0.27, mid[t] + x, 0.22, s.z + Math.sin(x * 7) * 0.04, 0x5cb040, 0.95, 9), ...(Math.round(x * 10) % 8 === 0 ? [ball(0.09, mid[t] + x + 0.1, 0.44, s.z + 0.12, t ? 0x6fb2f5 : 0xff7fa8, 1, 7)] : []));
    if (s.kind === "roll") { const m = mesh(keep("relay-roll", () => merge([solid(new THREE.CylinderGeometry(0.46, 0.46, 1.0, 22).rotateX(Math.PI / 2), 0xf0c050), ...[-0.32, 0.32].map((z) => solid(new THREE.TorusGeometry(0.465, 0.03, 6, 24), 0xb5792a, 0, 0, z)), ...[-0.51, 0.51].flatMap((z) => [solid(new THREE.TorusGeometry(0.28, 0.05, 6, 20), 0xc99a35, 0, 0, z), solid(new THREE.TorusGeometry(0.12, 0.05, 6, 14), 0xc99a35, 0, 0, z)])])), paint(A.env)); A.floor.add(m); rolls.push({ m, s, t }); }
    if (s.kind === "mud") { const m = carpet(5.4, 1.5, 50, (g, w, h2) => { g.fillStyle = "rgba(120,78,44,.9)"; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; g.lineTo(w / 2 + Math.cos(a) * w * 0.47 * (1 + 0.04 * Math.sin(a * 7)), h2 / 2 + Math.sin(a) * h2 * 0.44 * (1 + 0.1 * Math.sin(a * 5))); } g.fill(); g.fillStyle = "rgba(255,235,205,.25)"; g.beginPath(); g.ellipse(w * 0.35, h2 * 0.35, w * 0.12, h2 * 0.09, 0, 0, 7); g.fill(); }, { x: mid[t], z: s.z, order: 1, y: 0.03 }); A.floor.add(m); }
  }
  A.floor.add(mesh(merge(bushes), paint(A.env)));
  const rollX = (s) => Math.sin(A.t * s.v + s.ph) * 2.15;
  const bouquets = [0, 1].map((t) => { const g = new THREE.Group(); (t ? ["rose.blue", "daisy", "lav", "rose.blue", "daisy"] : ["rose", "tulip", "daisy", "rose", "tulip"]).forEach((k, i) => { const c = cut(k, undefined, 1); c.position.set(Math.sin(i * 2.5) * 0.12, 0, Math.cos(i * 2.5) * 0.12); c.rotation.set(Math.cos(i * 2.5) * 0.35, i, -Math.sin(i * 2.5) * 0.35); g.add(c); }); g.add(mesh(solid(new THREE.ConeGeometry(0.2, 0.42, 14, 1, true).rotateX(Math.PI), t ? 0x8cc4ff : 0xffa3c0, 0, 0.16, 0), shared("relay-wrap", () => { const m = paint(A.env).clone(); m.side = THREE.DoubleSide; return m; }))); g.scale.setScalar(1.35); A.floor.add(g); return g; });
  const heat = [0, 0], slot = (i) => [-1.9, -0.65, 0.65, 1.9][i];
  let mine = -1;
  return {
    view: { w: 13.4, d: 17.8, tilt: 55 },
    seat(p) { const i = team[p.team].indexOf(p); Object.assign(p, { x: mid[p.team] + slot(i), z: i % 2 ? -END - 0.5 : END + 0.5, a: i % 2 ? Math.PI : 0 }); if (i === 0) { p.x = mid[p.team]; p.z = END; } },
    step(p, inp, dt) {
      const k = legs(p.team), on = runner(p.team) === p, i = team[p.team].indexOf(p);
      if (!on) { // cheering makes the runner faster
        p.mind.tap = Math.max(0, (p.mind.tap ?? 0) - dt);
        const far = A.whole(p.d.g, 0, 9) % 2 ? (i % 2 ? 1 : -1) : i % 2 ? -1 : 1; // at which end one is waiting
        const g = A.toward(p, mid[p.team] + slot(i), far * (END + 0.6), 0.12);
        A.run(p, { ...g, act: false }, dt, { speed: 3.4, floor: () => 0, edge: { x: 6.6, z: 8.4 } });
        if (g.d < 0.12) p.a = far > 0 ? 0 : Math.PI;
        if (inp.act && p.mind.tap <= 0 && A.running) { p.mind.tap = 0.14; p.d.c = A.whole(p.d.c, 0, 1e5) + 1; p.vy = 3.2; p.ground = false; if (p === A.me) A.sound("tick"); }
        return;
      }
      const dirZ = way(k), was = p.z;
      p.slow = (1 + heat[p.team] * 0.3) * (set.some((s) => s.kind === "mud" && Math.abs(s.z - p.z) < 0.7) && p.y < 0.1 ? 0.5 : 1);
      A.run(p, inp, dt, { speed: 4.5, jump: 5.6, floor: () => 0, edge: null });
      p.x = clamp(p.x, mid[p.team] - 2.65, mid[p.team] + 2.65);
      p.z = clamp(p.z, -END - 0.3, END + 0.3);
      if (p.stun <= 0) for (const s of set) {
        const hitHedge = s.kind === "hedge" && Math.abs(s.z - p.z) < 0.34 && p.y < 0.36, hitRoll = s.kind === "roll" && Math.hypot(rollX(s) + mid[p.team] - p.x, s.z - p.z) < 0.78 && p.y < 0.75;
        if (!hitHedge && !hitRoll) continue;
        p.z = hitHedge ? s.z + Math.sign(was - s.z || -dirZ) * 0.42 : p.z;
        p.stun = 0.5;
        A.knock(p, hitHedge ? p.x : rollX(s) + mid[p.team], s.z, hitHedge ? 2 : 6);
        if (p === A.me) { A.sound("bad"); A.pop(hitHedge ? "Vấp rào! Nhớ nhảy" : "Ối!", p, "red"); }
        break;
      }
      if (A.running && p.z * dirZ >= END - 0.35) { p.d.g = A.whole(p.d.g, 0, 9) + 1; A.fx.burst(p.x, 0.9, p.z, 18, 0.5); if (p === A.me) { A.sound("good"); A.pop("Giao hoa xong!", p, "gold"); } }
    },
    think(p) {
      if (runner(p.team) !== p) return { x: 0, z: 0, act: Math.random() < 0.05 };
      const dirZ = way(legs(p.team)), m = p.mind;
      m.lane ??= 0;
      const next = set.filter((s) => (s.z - p.z) * dirZ > 0).sort((a, b) => (a.z - b.z) * dirZ)[0], gap = next ? (next.z - p.z) * dirZ : 9;
      if (next?.kind === "roll" && gap < 2.2) m.lane = rollX(next) > 0 ? -1.6 : 1.6;
      if (gap > 0.75) m.miss = undefined;
      if (next?.kind === "hedge" && gap < 0.75) m.miss ??= Math.random() < 0.16;
      const x = clamp((mid[p.team] + m.lane - p.x) * 2, -1, 1);
      return { x: x * 0.8, z: dirZ * 0.93, act: next?.kind === "hedge" && gap < 0.72 && !m.miss };
    },
    tick(dt) {
      for (const p of A.players) { const c = A.whole(p.d.c, 0, 1e5); if (c > (p.mind.cc ?? c)) { heat[p.team] = Math.min(1, heat[p.team] + (c - p.mind.cc) * 0.06); if (Math.random() < 0.5) A.fx.burst(p.x, 1.5, p.z, 2, 0.2); } p.mind.cc = c; }
      heat[0] = Math.max(0, heat[0] - dt * 0.4); heat[1] = Math.max(0, heat[1] - dt * 0.4);
      for (const { m, s, t } of rolls) { const x = rollX(s); m.position.set(mid[t] + x, 0.46, s.z); m.rotation.z = -x / 0.46; }
      [0, 1].forEach((t) => { const p = runner(t) ?? team[t][0], b = bouquets[t]; b.position.set(p.x - Math.sin(p.a) * 0.35, p.y + 0.62, p.z - Math.cos(p.a) * 0.35); b.rotation.y = A.t; });
      if (A.me && A.running) {
        const on = runner(A.me.team) === A.me, k = legs(A.me.team);
        A.button({ label: on ? "Nhảy" : "Cổ vũ" });
        A.charge(on ? 0 : heat[A.me.team]);
        if (on && k !== mine) { mine = k; A.big("Chạy đi!", true); A.sound("go"); }
      }
      splash.update(dt);
    },
    sides: () => [0, 1].map((t) => { const k = legs(t), p = runner(t); return k + (p ? clamp((p.z * way(k) + END) / (2 * END), 0, 0.98) : 0); }),
    sideText: () => [0, 1].map((t) => `${legs(t)}/8`),
    score: (p) => A.whole(p.d.g, 0, 9) * 20 + Math.min(19, A.whole(p.d.c, 0, 1e5) / 5),
    text: (p) => (runner(p.team) === p ? "🏃" : `💐${A.whole(p.d.g, 0, 9)}`),
    over: () => legs(0) >= 8 || legs(1) >= 8,
  };
}

export const RUN = { lily, chairs, climb, carts, relay };
