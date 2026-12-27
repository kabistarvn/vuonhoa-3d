// Contests of taking and holding: painting the field, robbing pots, the crown, water balloons, hide
// and seek, and the tug of war. Where something belongs to nobody the host decides who gets it.
import * as THREE from "three";
import { dice, clamp, lerp, TAU, V, merge, keep, shared, solid, ball, box, tube, cone, hoop, bigFlower, paint, timber, mesh, carpet, paintColor, cloth } from "./forms.js";
import { plankUV, HALF } from "./grounds.js";
import { splashes, balls, balloonShape, balloonSkin } from "./contest-kit.js";
import { cut } from "./plants.js";

const o = new THREE.Object3D(), tone = new THREE.Color();
const r1 = (v) => Math.round(v * 10) / 10;
const planks = (w, h, d, x, y, z, along = "x", k = 1) => paintColor(plankUV(new THREE.BoxGeometry(w, h, d), along, 1.4).translate(x, y, z), new THREE.Color().setScalar(k));
const instanced = (g, m, n, cast = true) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; i.castShadow = cast; i.receiveShadow = true; for (let k = 0; k < n; k++) i.setColorAt(k, tone.set(0xffffff)); return i; };
const put = (m, i, x, y, z, turn, size) => { o.position.set(x, y, z); o.rotation.set(0, turn, 0); if (typeof size === "number") o.scale.setScalar(size); else o.scale.set(...size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
const lawn = (A, look) => A.floor.add(carpet(13.4, 17.8, 44, (g, w, h, px) => cloth(g, 2, 2, w - 4, h - 4, px, look)));
// out of a round thing that stands in the way
const around = (p, x, z, r) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { p.x = x + (dx / d) * r; p.z = z + (dz / d) * r; } };
const byTeam = (A, t) => A.players.filter((p) => p.team === t);

// ---------------------------------------------------------------- 6. colouring the field
const LETTERS = "abcdefghijklmnopqrstuvwxyz_";
function painting(A) {
  const NX = 18, NZ = 24, S = 0.7, N = NX * NZ, x0 = -((NX - 1) * S) / 2, z0 = -((NZ - 1) * S) / 2;
  const own = new Int8Array(N), since = new Float32Array(N).fill(-9), grow = new Float32Array(N), splash = splashes(A);
  lawn(A, { fill: "#d9ecae", edge: "#8ccf5a", check: "rgba(255,255,255,.2)" });
  const patchSkin = shared("paint-patch", () => new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
  const patches = instanced(keep("paint-patch", () => new THREE.PlaneGeometry(S * 1.02, S * 1.02).rotateX(-Math.PI / 2)), patchSkin, N, false);
  const flower = keep("paint-flower", () => { const parts = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; parts.push(solid(new THREE.SphereGeometry(1, 7, 5).scale(0.12, 0.035, 0.085).rotateZ(0.25).translate(0.13, 0.2, 0).rotateY(a), 0xffffff)); } parts.push(ball(0.062, 0, 0.215, 0, 0xffd23f, 0.8, 8), tube(0.014, 0.014, 0.2, 0, 0.1, 0, 0x4f9a35, 5)); return merge(parts); });
  const bud = keep("paint-bud", () => merge([ball(0.05, 0, 0.13, 0, 0xffffff, 1.3, 6), tube(0.012, 0.012, 0.12, 0, 0.06, 0, 0x4f9a35, 5)]));
  const blooms = instanced(flower, paint(A.env), N), buds = instanced(bud, paint(A.env), N, false), d = dice(5), jig = Array.from({ length: N }, () => [d.span(-0.13, 0.13), d.span(-0.13, 0.13), d() * TAU, d.span(1.15, 1.6)]);
  A.floor.add(patches, blooms, buds);
  const looks = [[tone.set(0xff5f95).clone(), new THREE.Color(0xff9dbf)], [new THREE.Color(0x2f9dff), new THREE.Color(0x8fcfff)]];
  // a watering can now and then paints a whole round spot
  const gifts = Array.from({ length: 9 }, (_, i) => ({ t: 6 + i * 6, x: A.dice.span(-5, 5), z: A.dice.span(-7, 7), seat: -1, at: 0 }));
  const cans = gifts.map(() => { const m = mesh(keep("paint-can", () => merge([tube(0.3, 0.26, 0.42, 0, 0.36, 0, 0xffc52e, 20), hoop(0.27, 0.035, 0, 0.57, 0, 0xfff0b0), solid(new THREE.CylinderGeometry(0.045, 0.06, 0.5, 8).rotateZ(-0.9), 0xffc52e, 0.44, 0.46, 0), solid(new THREE.SphereGeometry(0.12, 10, 7).scale(1, 0.5, 1), 0xff7fa8, 0.64, 0.63, 0), solid(new THREE.TorusGeometry(0.2, 0.035, 7, 18), 0xffc52e, -0.34, 0.4, 0)])), paint(A.env)); m.visible = false; A.floor.add(m); return m; });
  const colour = (i, team, seat) => {
    if (own[i] === team + 1) return false;
    own[i] = team + 1;
    since[i] = A.t;
    grow[i] = 0;
    return true;
  };
  const dab = (x, z, r, team) => { // every plot within r
    let n = 0;
    for (let c = Math.max(0, Math.floor((x - r - x0) / S)); c <= Math.min(NX - 1, Math.ceil((x + r - x0) / S)); c++) for (let q = Math.max(0, Math.floor((z - r - z0) / S)); q <= Math.min(NZ - 1, Math.ceil((z + r - z0) / S)); q++)
      if (Math.hypot(x0 + c * S - x, z0 + q * S - z) < r && colour(q * NX + c, team)) n++;
    return n;
  };
  const count = () => { let a = 0, b = 0; for (const v of own) if (v === 1) a++; else if (v === 2) b++; return [a, b]; };
  let word = "";
  return {
    view: { w: 13.2, d: 17.6, tilt: 58 },
    seat(p) { const i = byTeam(A, p.team).indexOf(p); Object.assign(p, { x: -4 + i * 2.7, z: p.team ? -7.4 : 7.4, a: p.team ? Math.PI : 0 }); },
    step(p, inp, dt) {
      A.run(p, inp, dt, { speed: 4.6, dash: 2.4 });
      A.bumped(p, 6);
      A.push(p);
    },
    think(p) {
      const m = p.mind;
      if (!m.to || A.t > m.until || Math.hypot(m.to.x - p.x, m.to.z - p.z) < 0.5) {
        let best = null;
        for (let i = 0; i < 9; i++) { const x = clamp(p.x + (Math.random() - 0.5) * 9, -6, 6), z = clamp(p.z + (Math.random() - 0.5) * 11, -8, 8), c = Math.round((x - x0) / S), q = Math.round((z - z0) / S), v = own[q * NX + c], s = (v === p.team + 1 ? 0 : v ? 2.2 : 1.6) + Math.random(); if (!best || s > best.s) best = { x, z, s }; }
        const g = gifts.find((q) => q.seat < 0 && A.t > q.t && A.t < q.t + 8 && Math.hypot(q.x - p.x, q.z - p.z) < 4.5);
        m.to = g ?? best;
        m.until = A.t + 2.4;
      }
      const g = A.toward(p, m.to.x, m.to.z, 0.2), k = 0.86 + (p.seat % 4) * 0.03;
      return { x: g.x * k, z: g.z * k, act: p.cool <= 0 && Math.random() < 0.012 };
    },
    tick(dt) {
      if (A.running) for (const p of A.players) { const n = dab(p.x, p.z, p.rush > 0 ? 1.05 : 0.72, p.team); if (n && p.local) { p.d.n = A.whole(p.d.n, 0, 1e5) + n; if (p === A.me && Math.random() < 0.3) A.sound("pop"); } }
      gifts.forEach((g, i) => {
        if (A.host && g.seat < 0 && A.t > g.t) { const p = A.players.find((q) => Math.hypot(q.x - g.x, q.z - g.z) < 0.85); if (p) { g.seat = p.seat; g.at = A.t; } }
        if (g.seat >= 0 && !g.done) { g.done = true; const p = A.players.find((q) => q.seat === g.seat); if (p) { const n = dab(g.x, g.z, 2.6, p.team); if (p.local) p.d.n = A.whole(p.d.n, 0, 1e5) + n; splash.at(g.x, 0.05, g.z, { tint: p.colour, size: 3, n: 30 }); A.sound(p === A.me ? "rare" : "pop"); if (p === A.me) A.pop("Bung nở!", p, "gold"); } }
        cans[i].visible = g.seat < 0 && A.t > g.t;
        cans[i].position.set(g.x, 0.1 + Math.abs(Math.sin(A.t * 3)) * 0.18, g.z);
        cans[i].rotation.y = A.t * 1.6;
      });
      for (let i = 0; i < N; i++) {
        const x = x0 + (i % NX) * S, z = z0 + Math.floor(i / NX) * S, [jx, jz, turn, size] = jig[i];
        grow[i] = Math.min(1, grow[i] + dt * 3.4);
        const u = grow[i], pop = own[i] ? (u < 0.7 ? u / 0.7 * 1.25 : 1.25 - ((u - 0.7) / 0.3) * 0.25) : 0;
        put(patches, i, x, 0.035, z, 0, own[i] ? Math.min(1, u * 1.6) : 0.0001);
        put(blooms, i, x + jx, 0, z + jz, turn, Math.max(0.0001, pop * size));
        put(buds, i, x + jx, 0, z + jz, turn, own[i] ? 0.0001 : 1);
        if (own[i] && u < 0.2) { const c = looks[own[i] - 1]; blooms.setColorAt(i, c[(i * 7) % 5 < 2 ? 1 : 0]); patches.setColorAt(i, tone.copy(c[1]).lerp(c[0], 0.25 + ((i * 13) % 7) * 0.05)); }
      }
      for (const m of [patches, blooms, buds]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
      splash.update(dt);
    },
    world() { let k = ""; for (let i = 0; i < N; i += 3) k += LETTERS[own[i] + own[i + 1] * 3 + own[i + 2] * 9]; return { k, g: gifts.map((g) => g.seat) }; },
    take(w) {
      if (typeof w.k === "string" && w.k.length === N / 3 && w.k !== word) {
        word = w.k;
        for (let i = 0; i < N; i += 3) { let v = LETTERS.indexOf(word[i / 3]); if (v < 0) continue; for (let j = 0; j < 3; j++) { const t = v % 3; v = Math.floor(v / 3); if (own[i + j] !== t && A.t - since[i + j] > 0.7) { own[i + j] = t; since[i + j] = A.t - 0.5; grow[i + j] = 0; } } }
      }
      if (Array.isArray(w.g)) gifts.forEach((g, i) => { g.seat = Math.max(g.seat, A.whole(w.g[i], -1, 7, -1)); });
    },
    sides: count,
    sideText: () => count().map((n) => `${Math.round((n / N) * 100)}%`),
    score: (p) => A.whole(p.d.n, 0, 1e5),
    text: (p) => `🌸${A.whole(p.d.n, 0, 1e5)}`,
  };
}

// ---------------------------------------------------------------- 7. flowers for one's own pot
function loot(A) {
  const splash = splashes(A), SLOTS = 13;
  lawn(A, { fill: "#ffd590", edge: "#ff8f5a" });
  const homes = Array.from({ length: 8 }, (_, i) => (i < 3 ? [-4.7 + i * 4.7, 7.3] : i === 3 ? [5.3, 0] : i < 7 ? [4.7 - (i - 4) * 4.7, -7.3] : [-5.3, 0])).map(([x, z]) => ({ x, z }));
  const pots = homes.map((q, i) => {
    const c = new THREE.Color(A.colours[i]), pale = c.clone().lerp(new THREE.Color(1, 1, 1), 0.45);
    const m = mesh(merge([solid(new THREE.LatheGeometry([[0.001, 0], [0.42, 0], [0.46, 0.06], [0.62, 0.5], [0.66, 0.62], [0.74, 0.64], [0.74, 0.78], [0.62, 0.78], [0.56, 0.6], [0.001, 0.56]].map(([x, y]) => new THREE.Vector2(x, y)), 26), c), hoop(0.74, 0.05, 0, 0.71, 0, pale), solid(new THREE.CylinderGeometry(0.57, 0.57, 0.05, 22), 0x5a3a24, 0, 0.62, 0), ...Array.from({ length: 6 }, (_, k) => ball(0.075, Math.cos((k / 6) * TAU) * 0.57, 0.32, Math.sin((k / 6) * TAU) * 0.57, 0xffffff, 1, 7))]), paint(A.env));
    m.position.set(q.x, 0, q.z);
    A.floor.add(m, carpet(2.6, 2.6, 40, (g, w) => { g.fillStyle = A.colours[i]; g.globalAlpha = 0.35; g.beginPath(); g.arc(w / 2, w / 2, w * 0.48, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = A.colours[i]; g.lineWidth = 5; g.setLineDash([14, 9]); g.beginPath(); g.arc(w / 2, w / 2, w * 0.46, 0, 7); g.stroke(); }, { x: q.x, z: q.z, order: 1, y: 0.03 }));
    const pile = new THREE.Group();
    pile.position.set(q.x, 0.62, q.z);
    A.floor.add(pile);
    return { m, pile, shown: 0 };
  });
  const KINDS = ["tulip", "rose", "daisy", "mum", "rose.blue", "tulip.sky"];
  // where the flower of a slot stands the g-th time it grows; one in seven is worth three
  const spot = (i, g) => { const d = dice(A.seed + i * 131 + g * 7919), far = d.span(0, 1); return { x: d.span(-3.6, 3.6) * (0.5 + far * 0.55), z: d.span(-5, 5) * (0.5 + far * 0.55), gold: d() < 0.15, kind: d.of(KINDS), turn: d() * TAU }; };
  const slots = Array.from({ length: SLOTS }, (_, i) => ({ g: 1, back: 0, m: null, shown: 0 }));
  let have = Array(8).fill(0), store = Array(8).fill(0), touch = Array(8).fill(0);
  const homeOf = (p) => homes[p.seat], worth = (v) => v; // carried flowers are counted by their worth
  const dress = (kind, gold) => { const c = cut(gold ? "sun" : kind, undefined, 1); c.scale.setScalar(gold ? 1.5 : 2.0); const g = new THREE.Group(); g.add(c); if (gold) { const s = mesh(hoop(0.42, 0.045, 0, 0.05, 0, 0xffd23f), paint(A.env), { cast: false }); s.name = "halo"; g.add(s); } return g; };
  const load = (p) => { // what one carries is seen in one's arms
    const n = Math.min(5, have[p.seat]);
    if (p.mind.load === n) return;
    p.mind.load = n;
    p.hold.clear();
    for (let k = 0; k < n; k++) { const c = cut(KINDS[(p.seat + k) % 6], undefined, 1); c.scale.setScalar(1.25); c.position.set(-0.16 + k * 0.08, 0.68, -0.3 - (k % 2) * 0.05); c.rotation.set(-0.35, k, 0.45 - k * 0.22); c.traverse((m) => { m.castShadow = false; }); p.hold.add(c); }
  };
  return {
    view: { w: 13.3, d: 17.8, tilt: 57 },
    seat(p) { const q = homes[p.seat], d = Math.hypot(q.x, q.z); Object.assign(p, { x: q.x * (1 - 1.25 / d), z: q.z * (1 - 1.25 / d), a: Math.atan2(q.x, q.z) }); },
    step(p, inp, dt) {
      p.slow = 1 - Math.min(5, have[p.seat]) * 0.05;
      A.run(p, inp, dt, { speed: 4.7, dash: 2.1 });
      A.bumped(p, 8);
      A.push(p);
      for (const q of homes) around(p, q.x, q.z, 0.98);
    },
    think(p) {
      const m = p.mind, mine = homeOf(p), n = have[p.seat];
      if (!m.to || A.t > m.until) {
        m.until = A.t + 0.7 + Math.random() * 0.8;
        const near = slots.map((s, i) => ({ ...spot(i, s.g), up: s.g > 0 && s.back <= 0 })).filter((q) => q.up).map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) - (q.gold ? 3 : 0) + Math.random() * 2 })).sort((a, b) => a.d - b.d)[0];
        const rich = store.map((v, i) => ({ v: v - Math.hypot(homes[i].x - p.x, homes[i].z - p.z) * 0.6, i })).filter((r) => r.i !== p.seat && store[r.i] > 2 && r.i < A.players.length).sort((a, b) => b.v - a.v)[0];
        m.to = n >= 3 || (n > 0 && A.left < 8) ? mine : rich && Math.random() < 0.28 ? homes[rich.i] : near?.q ?? mine;
      }
      const g = A.toward(p, m.to.x, m.to.z, 0.3), prey = A.players.find((q) => q !== p && have[q.seat] > 1 && Math.hypot(q.x - p.x, q.z - p.z) < 1.7);
      return { x: g.x * 0.93, z: g.z * 0.93, act: !!prey && p.cool <= 0 && Math.random() < 0.05 };
    },
    tick(dt) {
      if (A.host && A.running) {
        slots.forEach((s, i) => {
          if (s.back > 0) { if ((s.back -= dt) <= 0) s.g += 1; return; }
          const q = spot(i, s.g), p = A.players.find((x) => have[x.seat] < 5 && x.stun <= 0 && Math.hypot(x.x - q.x, x.z - q.z) < 0.72);
          if (p) { have[p.seat] = Math.min(6, have[p.seat] + (q.gold ? 3 : 1)); s.back = 1.6; }
        });
        for (const p of A.players) {
          const q = homeOf(p);
          if (have[p.seat] > 0 && Math.hypot(p.x - q.x, p.z - q.z) < 1.3) { store[p.seat] += have[p.seat]; have[p.seat] = 0; }
          const k = homes.findIndex((h, i) => i !== p.seat && Math.hypot(p.x - h.x, p.z - h.z) < 1.3);
          if (k >= 0 && store[k] > 0 && have[p.seat] < 4 && p.stun <= 0) { if ((touch[p.seat] += dt) > 0.55) { touch[p.seat] = 0; store[k] -= 1; have[p.seat] += 1; } } else touch[p.seat] = 0;
          // run into by somebody: half of what one carries is theirs
          const q2 = p.stun > 0 ? A.players.find((x) => x !== p && x.rush > 0 && Math.hypot(x.x - p.x, x.z - p.z) < 1.4) : null;
          if (q2 && have[p.seat] > 0 && !(p.mind.robbed > A.t)) { p.mind.robbed = A.t + 1; const n = Math.ceil(have[p.seat] / 2); have[p.seat] -= n; have[q2.seat] = Math.min(6, have[q2.seat] + n); }
        }
      }
      slots.forEach((s, i) => {
        const g = s.back > 0 ? 0 : s.g;
        if (g !== s.shown) { if (s.m) { if (!g) A.fx.burst(s.m.position.x, 0.6, s.m.position.z, 6, 0.3); s.m.removeFromParent(); s.m = null; } s.shown = g; s.age = 0; if (g) { const q = spot(i, g); s.m = dress(q.kind, q.gold); s.m.position.set(q.x, 0, q.z); s.m.rotation.y = q.turn; A.floor.add(s.m); } }
        if (s.m) { s.age += dt; s.m.scale.setScalar(Math.min(1, s.age * 3)); const h = s.m.getObjectByName("halo"); if (h) { h.rotation.y = A.t * 2; h.scale.setScalar(1 + Math.sin(A.t * 5) * 0.12); } }
      });
      for (const p of A.players) {
        load(p);
        const n = store[p.seat], pot = pots[p.seat], show = Math.min(12, n);
        if (n !== pot.n) {
          if (p === A.me && pot.n !== undefined) { if (n > pot.n) { A.sound("coin"); A.pop(`+${n - pot.n} 🌸`, { ...homes[p.seat], y: 0 }, "gold"); } else { A.sound("bad"); A.pop("Bị lấy trộm!", { ...homes[p.seat], y: 0 }, "red"); } }
          pot.n = n;
          while (pot.pile.children.length > show) pot.pile.remove(pot.pile.children.at(-1));
          while (pot.pile.children.length < show) { const k = pot.pile.children.length, a = k * 2.4, r = 0.1 + Math.sqrt(k) * 0.12, c = cut(KINDS[k % 6], undefined, 1); c.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); c.rotation.set(Math.sin(a) * r * 1.3, a, -Math.cos(a) * r * 1.3); c.scale.setScalar(1.35); pot.pile.add(c); }
        }
      }
      if (A.me) A.charge(have[A.me.seat] / 5);
      splash.update(dt);
    },
    world: () => ({ f: slots.map((s) => (s.back > 0 ? -s.g : s.g)), c: have, p: store }),
    take(w) {
      if (Array.isArray(w.f)) slots.forEach((s, i) => { const v = A.whole(w.f[i], -9999, 9999); s.g = Math.max(1, Math.abs(v)); s.back = v < 0 ? 1 : 0; });
      const eight = (l, was) => (Array.isArray(l) ? was.map((_, i) => A.whole(l[i], 0, 999)) : was);
      have = eight(w.c, have); store = eight(w.p, store);
    },
    score: (p) => store[p.seat],
    text: (p) => `🌸${store[p.seat]}`,
  };
}

// ---------------------------------------------------------------- 8. the crown
function crown(A) {
  const splash = splashes(A);
  lawn(A, { fill: "#cdb4f7", edge: "#8f63d8" });
  A.floor.add(carpet(6, 6, 50, (g, w) => { const m = w / 2; for (let i = 0; i < 12; i++) { g.save(); g.translate(m, m); g.rotate((i / 12) * TAU); g.fillStyle = i % 2 ? "#ffd86b" : "#ffb3cf"; g.beginPath(); g.ellipse(m * 0.6, 0, m * 0.36, m * 0.15, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(m, m, m * 0.3, 0, 7); g.fill(); }, { order: 1 }));
  const bushes = [[-3.4, -4.4], [3.4, -4.4], [-3.4, 4.4], [3.4, 4.4], [-4.9, 0], [4.9, 0]];
  const green = [];
  for (const [x, z] of bushes) { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; green.push(ball(0.4, x + Math.cos(a) * 0.42, 0.34, z + Math.sin(a) * 0.42, i % 2 ? 0x57a83c : 0x6abf48, 0.95, 10)); } green.push(ball(0.55, x, 0.66, z, 0x62b542, 0.9, 12)); for (let i = 0; i < 9; i++) { const a = i * 2.4; green.push(ball(0.1, x + Math.cos(a) * 0.66, 0.42 + (i % 3) * 0.26, z + Math.sin(a) * 0.66, [0xffffff, 0xffa3c6, 0xffe07a][i % 3], 1, 7)); } }
  A.floor.add(mesh(merge(green), paint(A.env)));
  // the crown: a wreath of gold leaves and flowers
  const c = new THREE.Group();
  {
    const gold = shared("crown-gold", () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.75, envMapIntensity: 1.6, side: THREE.DoubleSide })), parts = [hoop(0.3, 0.05, 0, 0, 0, 0xffc21a, 40)];
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; parts.push(solid(new THREE.ConeGeometry(0.075, i % 2 ? 0.26 : 0.38, 4), 0xffd24a, Math.cos(a) * 0.3, i % 2 ? 0.14 : 0.2, Math.sin(a) * 0.3), ball(0.045, Math.cos(a) * 0.3, i % 2 ? 0.29 : 0.42, Math.sin(a) * 0.3, 0xfff0b0, 1, 8)); }
    c.add(mesh(merge(parts), gold));
    const gems = [];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; for (let k = 0; k < 5; k++) { const b = (k / 5) * TAU; gems.push(ball(0.045, Math.cos(a) * 0.34 + Math.cos(b) * 0.055 * Math.sin(a), 0.02 + Math.sin(b) * 0.055, Math.sin(a) * 0.34 - Math.cos(b) * 0.055 * Math.cos(a), 0xff5f95, 1, 7)); } gems.push(ball(0.035, Math.cos(a) * 0.375, 0.02, Math.sin(a) * 0.375, 0xfff2c0, 1, 7)); }
    c.add(mesh(merge(gems), paint(A.env)));
    c.scale.setScalar(1.75);
  }
  const beam = new THREE.Mesh(keep("crown-beam", () => new THREE.CylinderGeometry(0.75, 0.55, 5, 28, 1, true).translate(0, 2.5, 0)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: "varying float vY; void main(){ vY = position.y / 5.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying float vY; void main(){ gl_FragColor = vec4(vec3(1.0, 0.78, 0.28) * 0.85 * pow(clamp(1.0 - vY, 0.0, 1.0), 1.5), 1.0); }" }));
  beam.userData.own = true;
  // a sun of gold lies at the feet of whoever wears it
  const sun = carpet(3.4, 3.4, 70, (g, w) => { const m = w / 2; g.translate(m, m); for (let i = 0; i < 16; i++) { g.save(); g.rotate((i / 16) * TAU); g.fillStyle = i % 2 ? "rgba(255,196,30,.95)" : "rgba(255,238,150,.95)"; g.beginPath(); g.moveTo(m * 0.42, -m * 0.12); g.lineTo(m * (i % 2 ? 0.98 : 0.78), 0); g.lineTo(m * 0.42, m * 0.12); g.fill(); g.restore(); } g.fillStyle = "rgba(255,214,70,.92)"; g.beginPath(); g.arc(0, 0, m * 0.5, 0, 7); g.fill(); g.strokeStyle = "#fff6cf"; g.lineWidth = m * 0.05; g.stroke(); }, { order: 2, lit: false });
  A.floor.add(c, beam, sun);
  let who = -1, since = 0, points = Array(8).fill(0), shown = -1;
  const king = () => A.players.find((p) => p.seat === who) ?? null;
  return {
    view: { w: 13.2, d: 17.6, tilt: 57 },
    seat(p, i, n) { const a = (i / n) * TAU + 0.2; Object.assign(p, { x: Math.cos(a) * 5.0, z: Math.sin(a) * 6.6, a: Math.atan2(Math.cos(a), Math.sin(a)) }); },
    step(p, inp, dt) {
      p.slow = p.seat === who ? 0.88 : 1;
      A.run(p, inp, dt, { speed: 4.8, dash: p.seat === who ? 4.5 : 2.6 });
      if (p.seat !== who) A.bumped(p, 6);
      A.push(p, 0.6);
      for (const [x, z] of bushes) around(p, x, z, 1.12);
    },
    think(p) {
      const m = p.mind, k = king();
      if (k === p) { // away from everybody, round the bushes
        if (!m.to || A.t > m.until) { m.until = A.t + 0.5 + Math.random() * 0.4; let best = null; for (let i = 0; i < 12; i++) { const x = (Math.random() - 0.5) * 11.4, z = (Math.random() - 0.5) * 15.6, s = Math.min(...A.players.filter((q) => q !== p).map((q) => Math.hypot(q.x - x, q.z - z))) - Math.hypot(x - p.x, z - p.z) * 0.35; if (!best || s > best.s) best = { x, z, s }; } m.to = best; }
        const g = A.toward(p, m.to.x, m.to.z, 0.2);
        return { x: g.x, z: g.z, act: p.cool <= 0 && A.players.some((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 1.6) && Math.random() < 0.1 };
      }
      m.lazy ??= 0.8 + Math.random() * 0.16;
      m.side ??= (Math.random() - 0.5) * 2;
      const x = k ? k.x + k.vx * 0.35 * (k.local ? 1 : 0) : 0, z = k ? k.z + k.vz * 0.35 * (k.local ? 1 : 0) : 0, far = Math.hypot(x - p.x, z - p.z), g = A.toward(p, x + m.side * Math.min(1, far / 4), z, 0.1);
      return { x: g.x * m.lazy, z: g.z * m.lazy, act: far < 2.2 && p.cool <= 0 && Math.random() < 0.02 };
    },
    tick(dt) {
      if (A.host && A.running) {
        const k = king();
        if (k) points[who] += dt;
        if (A.t - since > (k ? 1.1 : 0)) { const p = A.players.filter((q) => q !== k && q.stun <= 0).map((q) => ({ q, d: Math.hypot(q.x - (k?.x ?? 0), q.z - (k?.z ?? 0)) })).sort((a, b) => a.d - b.d)[0]; if (p && p.d < (k ? 0.95 : 1.1)) { who = p.q.seat; since = A.t; } }
      }
      const k = king();
      if (who !== shown) {
        const was = A.players.find((p) => p.seat === shown);
        shown = who;
        if (k) { A.fx.burst(k.x, 1.8, k.z, 24, 0.5); if (k === A.me) { A.sound("rare"); A.pop("Vương miện của bạn!", k, "gold"); } else if (was === A.me) { A.sound("bad"); A.pop("Mất vương miện!", was, "red"); } if (was?.local) { A.knock(was, k.x, k.z, 6); was.stun = 0.5; } A.cheer(1); }
      }
      if (k) { c.position.set(k.person.root.position.x, k.y + 1.78 + Math.sin(A.t * 6) * 0.04, k.person.root.position.z); if (Math.random() < dt * 9) A.fx.burst(k.x, 1.4, k.z, 1, 0.35); }
      else c.position.set(0, 1.0 + Math.sin(A.t * 2.4) * 0.12, 0);
      c.rotation.y = A.t * 1.3;
      beam.position.set(c.position.x, 0, c.position.z);
      sun.position.set(c.position.x, 0.035, c.position.z);
      sun.rotation.y = -A.t * 0.8;
      sun.scale.setScalar(k ? 1 + Math.sin(A.t * 5) * 0.05 : 0.8);
      splash.update(dt);
    },
    world: () => ({ h: who, t: Math.round(since * 10), s: points.map((v) => Math.round(v * 10)) }),
    take(w) { who = A.whole(w.h, -1, 7, -1); since = A.num(w.t, 0, 9999) / 10; if (Array.isArray(w.s)) points = points.map((_, i) => A.num(w.s[i], 0, 9999) / 10); },
    star: (p) => p.seat === who,
    score: (p) => points[p.seat],
    text: (p) => `${p.seat === who ? "👑" : ""}${Math.round(points[p.seat])}s`,
  };
}

// ---------------------------------------------------------------- 9. water balloons over the hedge
function splashFight(A) {
  const HEART = 3, splash = splashes(A);
  A.floor.add(carpet(13.4, 17.8, 44, (g, w, h, px) => [["#a5d2ff", "#4f9ff0", 0], ["#ffb0c8", "#f2608f", 1]].forEach(([fill, edge, k]) => cloth(g, 2, 2 + k * (h / 2), w - 4, h / 2 - 4, px, { fill, edge }))));
  const hedge = [];
  for (let x = -6.6; x <= 6.6; x += 0.42) hedge.push(ball(0.36, x, 0.32, Math.sin(x * 4) * 0.06, Math.round(x * 5) % 2 ? 0x57a83c : 0x66ba45, 1.0, 9), ...(Math.round(x * 10) % 3 === 0 ? [ball(0.1, x + 0.1, 0.62, 0.16, [0xffffff, 0xffb0ce, 0xffe07a][Math.abs(Math.round(x * 3)) % 3], 1, 7)] : []));
  // tubs of water where balloons are filled, and a few barrels to hide behind
  const tubs = [[-4.6, 7.2], [4.6, 7.2], [-4.6, -7.2], [4.6, -7.2]], posts = [[-2.4, 3.6], [2.4, 3.6], [-2.4, -3.6], [2.4, -3.6], [0, 5.6], [0, -5.6]], bits = [], wood = [];
  for (const [x, z] of tubs) { wood.push(paintColor(plankUV(new THREE.CylinderGeometry(0.85, 0.75, 0.55, 22).translate(x, 0.28, z), "y", 1.4), 0xffffff)); bits.push(hoop(0.85, 0.05, x, 0.5, z, 0xffd23f), hoop(0.8, 0.04, x, 0.14, z, 0xffd23f), solid(new THREE.CylinderGeometry(0.77, 0.77, 0.03, 26), 0x4cc4f5, x, 0.53, z)); }
  for (const [x, z] of posts) { bits.push(solid(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 20), z > 0 ? 0xff8fb0 : 0x6fb8ff, x, 0.5, z), hoop(0.43, 0.05, x, 0.22, z, 0xffffff), hoop(0.43, 0.05, x, 0.78, z, 0xffffff)); }
  A.floor.add(mesh(merge(hedge), paint(A.env)), mesh(merge(bits), paint(A.env)), mesh(merge(wood), timber(A.env)));
  posts.forEach(([x, z], i) => { const c = cut(["tulip", "daisy", "rose"][i % 3], undefined, 1); c.position.set(x, 1.0, z); c.scale.setScalar(1.5); A.floor.add(c); });
  const floats = instanced(balloonShape(), balloonSkin(), tubs.length * 4, false);
  A.floor.add(floats);
  const wet = (p) => (Array.isArray(p.d.h) ? p.d.h.length : 0), has = (p) => A.whole(p.d.b, 0, 3);
  const shots = balls(A, { splash, shape: balloonShape(), skin: balloonSkin(), reach: 1.0, hit(p, by) {
    if (by.team === p.team || p.out || p.mind.safe > A.t) return;
    p.d.h = [...(p.d.h ?? []), by.seat].slice(0, HEART);
    p.mind.safe = A.t + 1.4;
    p.stun = 0.35;
    A.knock(p, by.x, by.z, 3);
    if (p === A.me) { A.sound("bad"); A.pop(HEART - wet(p) ? "Ướt rồi!" : "Ướt sũng!", p, "blue"); }
    if (wet(p) >= HEART) p.out = true;
  } });
  const aim = (p) => { // the nearest one on the other side, a little more willingly the way one runs
    const foes = A.players.filter((q) => q.team !== p.team && !q.out);
    return foes.map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) - (-Math.sin(p.a) * Math.sign(q.x - p.x)) * 1.2 })).sort((a, b) => a.d - b.d)[0]?.q;
  };
  return {
    view: { w: 13.4, d: 17.7, tilt: 55 },
    gone: true,
    seat(p) { const i = byTeam(A, p.team).indexOf(p), s = p.team ? -1 : 1; Object.assign(p, { x: -4.2 + i * 2.8, z: s * 4.8, a: s > 0 ? 0 : Math.PI }); p.d.b = 2; },
    step(p, inp, dt) {
      if (p.out) return;
      const s = p.team ? -1 : 1;
      A.run(p, { ...inp, act: false }, dt, { speed: 4.4 });
      A.push(p);
      p.z = s > 0 ? Math.max(0.75, p.z) : Math.min(-0.75, p.z);
      for (const [x, z] of posts) around(p, x, z, 0.72);
      for (const [x, z] of tubs) around(p, x, z, 1.1);
      if (Math.hypot(p.vx, p.vz) < 0.5) p.a += Math.atan2(Math.sin((s > 0 ? 0 : Math.PI) - p.a), Math.cos((s > 0 ? 0 : Math.PI) - p.a)) * Math.min(1, dt * 8);
      p.mind.fill = Math.max(0, (p.mind.fill ?? 0) - dt);
      if (has(p) < 3 && p.mind.fill <= 0 && tubs.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.5)) { p.d.b = has(p) + 1; p.mind.fill = 0.35; if (p === A.me) A.sound("coin"); }
      if (inp.act && p.cool <= 0 && p.stun <= 0) {
        const q = aim(p);
        if (has(p) > 0 && q) { // a little ahead of where they run
          const lead = 0.45 + Math.random() * 0.25, wild = p === A.me ? 0.25 : 0.9;
          shots.throw(p, clamp(q.x + (q.to ? q.to.vx : q.vx) * lead + (Math.random() - 0.5) * wild, -6.3, 6.3), clamp(q.z + (q.to ? q.to.vz : q.vz) * lead + (Math.random() - 0.5) * wild, -8.6, 8.6));
          p.d.b = has(p) - 1;
          p.cool = 0.55;
        } else if (p === A.me && A.t > (p.mind.told ?? 0)) { p.mind.told = A.t + 1.5; A.pop("Hết bóng! Ra chậu nước", p, "blue"); }
      }
    },
    think(p) {
      const m = p.mind, s = p.team ? -1 : 1, danger = shots.air.find((b) => b.p.team !== p.team && Math.hypot(b.tx - p.x, b.tz - p.z) < 1.35);
      m.quick ??= 0.35 + Math.random() * 0.5;
      if (danger && Math.random() < m.quick) { const dx = p.x - danger.tx, dz = p.z - danger.tz, l = Math.hypot(dx, dz) || 1; return { x: dx / l || 1, z: dz / l, act: false }; }
      if (!m.to || A.t > m.until) { m.until = A.t + 0.8 + Math.random() * 1.2; const tub = tubs.filter(([, z]) => Math.sign(z) === s).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0]; m.to = has(p) === 0 ? { x: tub[0], z: tub[1] - s * 1.2 } : { x: (Math.random() - 0.5) * 11, z: s * (1.2 + Math.random() * 4.6) }; }
      const g = A.toward(p, m.to.x, m.to.z, 0.3);
      return { x: g.x * 0.85, z: g.z * 0.85, act: has(p) > 0 && p.cool <= 0 && Math.random() < 0.022 };
    },
    tick(dt) {
      shots.update(dt);
      tubs.forEach(([x, z], t) => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + A.t * 0.5 + t; put(floats, t * 4 + i, x + Math.cos(a) * 0.4, 0.66 + Math.sin(A.t * 3 + i * 2) * 0.05, z + Math.sin(a) * 0.4, a, 0.9); } });
      floats.instanceMatrix.needsUpdate = true;
      for (const p of A.players) {
        const n = has(p);
        if (p.mind.show !== n) { p.mind.show = n; p.hold.clear(); for (let k = 0; k < n; k++) { const b = new THREE.Mesh(balloonShape(), balloonSkin(p.team ? 0x36b4ff : 0xff6f9d)); b.position.set(-0.3 + k * 0.3, 1.02 + (k % 2) * 0.12, k === 1 ? -0.32 : -0.22); b.scale.setScalar(0.85); p.hold.add(b); } }
        if (wet(p) !== p.mind.wet) { if (p.mind.wet !== undefined) { splash.at(p.x, 0.5, p.z, { size: 1.6, n: 24 }); const by = A.players.find((q) => q.seat === p.d.h.at(-1)); if (by === A.me) { A.sound("good"); A.pop("Trúng!", p, "gold"); } if (p.out) A.cheer(1.4); } p.mind.wet = wet(p); }
      }
      if (A.me) { A.charge(has(A.me) / 3); A.button({ label: `Ném ×${has(A.me)}` }); }
      splash.update(dt);
    },
    sides: () => [0, 1].map((t) => byTeam(A, t).reduce((n, p) => n + HEART - wet(p), 0)),
    sideText: () => [0, 1].map((t) => `💧${byTeam(A, t).reduce((n, p) => n + HEART - wet(p), 0)}`),
    score: (p) => A.players.reduce((n, q) => n + (Array.isArray(q.d.h) ? q.d.h.filter((v) => v === p.seat).length : 0), 0) * 10 + HEART - wet(p),
    text: (p) => (wet(p) >= HEART ? "💦" : `❤️${HEART - wet(p)}`),
    over: () => [0, 1].some((t) => byTeam(A, t).every((p) => p.out)),
  };
}

// ---------------------------------------------------------------- 10. the pot that was not a pot
function hide(A) {
  const HIDE = 11, REACH = 1.35, splash = splashes(A), d = A.dice;
  A.floor.add(carpet(13.4, 17.8, 44, (g, w, h, px) => cloth(g, 2, 2, w - 4, h - 4, px, { fill: "#ffcf9c", edge: "#e8854c", check: "rgba(255,246,220,.42)" })));
  const FLOWERS = ["tulip", "daisy", "rose", "mum", "lav", "sun"], CLAY = [0xd9774a, 0xe9b44c, 0x6fb0d9, 0xc97fb0];
  const potShape = (i) => keep(`hide-pot-${i}`, () => merge([solid(new THREE.LatheGeometry([[0.001, 0], [0.24, 0], [0.27, 0.05], [0.38, 0.42], [0.45, 0.44], [0.45, 0.56], [0.37, 0.56], [0.34, 0.46], [0.001, 0.44]].map(([x, y]) => new THREE.Vector2(x, y)), 22), CLAY[i]), solid(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 18), 0x5a3a24, 0, 0.48, 0), hoop(0.33, 0.025, 0, 0.25, 0, tone.set(CLAY[i]).lerp(new THREE.Color(1, 1, 1), 0.5).clone())]));
  const plantPot = (look) => { // a pot with three or four blooms, the same for a real one and a player
    const g = new THREE.Group(), kind = FLOWERS[look % 6], n = kind === "sun" ? 2 : kind === "lav" ? 3 : 4;
    g.add(mesh(potShape(Math.floor(look / 6) % 4), paint(A.env)));
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.5, c = cut(kind, undefined, 1); c.position.set(Math.cos(a) * 0.14, 0.46, Math.sin(a) * 0.14); c.rotation.set(Math.sin(a) * 0.28, a, -Math.cos(a) * 0.28); c.scale.setScalar(kind === "sun" ? 0.95 : 1.25); g.add(c); }
    return g;
  };
  // rows and corners of pots, with gaps wide enough to run through
  const pots = [];
  for (let t = 0; t < 900 && pots.length < 30; t++) { const x = d.span(-5.8, 5.8), z = d.span(-7.8, 7.0); if (pots.every((q) => Math.hypot(q.x - x, q.z - z) > 1.75) && Math.hypot(x, z - 7.6) > 2.2) pots.push({ x, z, look: d.int(24), turn: d() * TAU, shake: 0 }); }
  for (const q of pots) { q.g = plantPot(q.look); q.g.position.set(q.x, 0, q.z); q.g.rotation.y = q.turn; A.floor.add(q.g); }
  const hiders = byTeam(A, 0), seekers = byTeam(A, 1), blind = () => A.t < HIDE, found = (p) => p.d.f !== undefined;
  const mineHides = A.me?.team === 0;
  let warned = false;
  const ring = mesh(hoop(0.62, 0.05, 0, 0, 0, 0xffd23f, 36), paint(A.env), { cast: false }); // only its owner sees which pot they are
  ring.visible = false;
  A.floor.add(ring);
  const eyes = document.createElement("div");
  eyes.className = "blind";
  eyes.textContent = "Nhắm mắt lại… các bạn đang trốn!";
  return {
    view: { w: 13.2, d: 17.8, tilt: 58 },
    gone: false,
    seat(p) {
      const i = byTeam(A, p.team).indexOf(p);
      if (p.team) Object.assign(p, { x: -1.5 + i, z: 8.0, a: 0 });
      else {
        Object.assign(p, { x: -2.4 + i * 1.6, z: 5.6, a: 0 });
        const look = pots[(i * 7 + 3) % pots.length].look;
        p.body = plantPot(look);
        A.floor.add(p.body);
        p.styled = true;
      }
      p.hidden = p.team === 0;
    },
    begin() { if (A.me?.team === 1) document.getElementById("contest").append(eyes); if (mineHides) A.big("Trốn đi!", true); },
    step(p, inp, dt) {
      if (p.team === 0) {
        if (found(p)) { p.hidden = false; A.run(p, inp, dt, { speed: 4 }); A.push(p); for (const q of pots) around(p, q.x, q.z, 0.75); return; }
        p.hidden = true;
        const was = Math.hypot(inp.x, inp.z) > 0.1;
        A.run(p, { ...inp, act: false }, dt, { speed: blind() ? 4.4 : 1.7 });
        for (const q of pots) around(p, q.x, q.z, 0.82);
        p.mind.moved = was ? 0 : (p.mind.moved ?? 0) + dt;
        return;
      }
      if (blind()) { p.vx = p.vz = 0; return; }
      A.run(p, { ...inp, act: false }, dt, { speed: 4.3 });
      A.push(p);
      for (const q of pots) around(p, q.x, q.z, 0.75);
      if (inp.act && p.cool <= 0 && p.stun <= 0) {
        p.cool = 0.7;
        const fx = p.x - Math.sin(p.a) * 0.55, fz = p.z - Math.cos(p.a) * 0.55;
        p.d.k = [A.whole(p.d.k?.[0], 0, 1e6) + 1, r1(fx * 10) / 10, r1(fz * 10) / 10, r1(A.t)];
        if (p === A.me) A.sound("tick");
      }
    },
    think(p) {
      const m = p.mind;
      if (p.team === 0) {
        if (found(p)) return A.still;
        if (blind()) { if (!m.spot) { const q = pots[Math.floor(Math.random() * pots.length)], a = Math.random() * TAU; m.spot = { x: clamp(q.x + Math.cos(a) * 1.05, -6, 6), z: clamp(q.z + Math.sin(a) * 1.05, -8, 8) }; } const g = A.toward(p, m.spot.x, m.spot.z, 0.15); return { x: g.x, z: g.z, act: false }; }
        const near = seekers.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 3);
        if (!near && Math.random() < 0.002) m.shift = { t: A.t + 0.8, a: Math.random() * TAU };
        return m.shift && A.t < m.shift.t ? { x: Math.cos(m.shift.a), z: Math.sin(m.shift.a), act: false } : A.still;
      }
      if (!m.to || A.t > m.until) { // looks at one pot after the other; sometimes notices a real one
        m.until = A.t + 6;
        const left = hiders.filter((q) => !found(q)), seen = left.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4.2);
        const q = seen.length && Math.random() < 0.22 ? seen[0] : pots.map((q2) => ({ q2, d: Math.hypot(q2.x - p.x, q2.z - p.z) + Math.random() * 4 + (m.last === q2 ? 9 : 0) })).sort((a, b) => a.d - b.d)[0].q2;
        m.to = q;
        m.real = seen.includes(q);
      }
      const g = A.toward(p, m.to.x, m.to.z, 1.05);
      if (g.d < 1.08) { const a = Math.atan2(-(m.to.x - p.x), -(m.to.z - p.z)); p.a = a; m.look = (m.look ?? 0) + 0.016; if (m.look > 0.7) { m.look = 0; m.last = m.to; m.to = null; return { x: 0, z: 0, act: m.real || Math.random() < 0.3 }; } return A.still; }
      return { x: g.x * 0.8, z: g.z * 0.8, act: false };
    },
    tick(dt) {
      if (!blind() && eyes.isConnected) { eyes.remove(); A.big("Đi tìm nào!", true); A.sound("go"); }
      if (!blind() && !warned) { warned = true; if (mineHides) A.pop("Đứng yên nhé!", A.me, "gold"); }
      for (const p of seekers) {
        const k = p.d.k;
        if (!Array.isArray(k) || A.whole(k[0], 0, 1e6) === (p.mind.seen ?? 0)) continue;
        p.mind.seen = A.whole(k[0], 0, 1e6);
        if (A.t - A.num(k[3], 0, 999) > 1.5) continue;
        const x = A.num(k[1], -9, 9), z = A.num(k[2], -9, 9);
        splash.at(x, 0.05, z, { tint: 0xfff0a0, size: 1.1, n: 6 });
        const prey = hiders.filter((q) => !found(q)).map((q) => ({ q, d: Math.hypot(q.x - x, q.z - z) })).sort((a, b) => a.d - b.d)[0], pot = pots.map((q) => ({ q, d: Math.hypot(q.x - x, q.z - z) })).sort((a, b) => a.d - b.d)[0];
        if (prey && prey.d < REACH - 0.25 && prey.d < pot.d + 0.35) { if (prey.q.local) prey.q.d.f = [p.seat, r1(A.t)]; }
        else if (pot.d < REACH) { pot.q.shake = 1; if (p.local) { p.stun = 0.9; if (p === A.me) { A.sound("bad"); A.pop("Chỉ là chậu cây!", p, "red"); } } }
      }
      for (const q of pots) { q.shake = Math.max(0, q.shake - dt * 1.6); q.g.rotation.z = Math.sin(A.t * 30) * 0.14 * q.shake; }
      for (const p of hiders) {
        const caught = found(p);
        if (p.body) {
          const moving = Math.hypot(p.x - (p.mind.px ?? p.x), p.z - (p.mind.pz ?? p.z)) / Math.max(dt, 1e-3);
          p.mind.px = p.x; p.mind.pz = p.z;
          p.mind.hop = (p.mind.hop ?? 0) + moving * dt * 5;
          p.body.visible = !caught;
          p.body.position.set(p.x, Math.abs(Math.sin(p.mind.hop)) * (moving > 0.3 ? 0.13 : 0), p.z);
          p.body.rotation.z = moving > 0.3 ? Math.sin(p.mind.hop) * 0.12 : 0;
          // a giggle now and then: every twelve seconds a sparkle gives a hint
          if (!caught && !blind() && Math.floor((A.t + p.seat * 1.7) / 12) !== p.mind.gig) { p.mind.gig = Math.floor((A.t + p.seat * 1.7) / 12); A.fx.burst(p.x, 0.9, p.z, 5, 0.3); }
        }
        p.styled = !caught;
        if (caught) p.person.root.rotation.z = 0;
        if (caught && !p.mind.caught) { p.mind.caught = true; p.hidden = false; A.fx.burst(p.x, 0.8, p.z, 26, 0.6); A.cheer(1.4); A.sound(p === A.me ? "bad" : "good"); A.pop(p === A.me ? "Bị tìm thấy!" : `Thấy ${A.name(p)}!`, p, "gold"); }
      }
      if (A.me) { ring.visible = mineHides && !found(A.me); ring.position.set(A.me.x, 0.06, A.me.z); ring.rotation.y = A.t; }
      A.button(A.me?.team === 1 ? { label: "Soi" } : null);
      splash.update(dt);
    },
    end() { eyes.remove(); },
    sides: () => { const n = hiders.filter(found).length; return [hiders.length - n + 0.5, n]; },
    sideText: () => { const n = hiders.filter(found).length; return [`trốn ${hiders.length - n}`, `thấy ${n}`]; },
    score: (p) => (p.team ? hiders.filter((q) => q.d.f?.[0] === p.seat).length * 20 : found(p) ? A.num(p.d.f?.[1], 0, 99) / 4 : 40),
    text: (p) => (p.team ? `🔍${hiders.filter((q) => q.d.f?.[0] === p.seat).length}` : found(p) ? "👀" : "🙈"),
    over: () => hiders.every(found),
  };
}

// ---------------------------------------------------------------- 11. the tug of war
function tug(A) {
  const splash = splashes(A);
  A.floor.add(carpet(13.2, 17.6, 40, (g, w, h, px) => {
    const far = g.createLinearGradient(0, 0, 0, h); far.addColorStop(0, "#8ec5ff"); far.addColorStop(0.42, "#cfe6f5"); far.addColorStop(0.58, "#ffdcc8"); far.addColorStop(1, "#ff97b8");
    cloth(g, 2, 2, w - 4, h - 4, px, { fill: far, edge: "#ffffff", check: "rgba(255,255,255,.2)" });
    g.strokeStyle = "#ffffff"; g.lineWidth = px * 0.16; for (const z of [-2.2, 0, 2.2]) { g.setLineDash(z ? [px * 0.4, px * 0.3] : []); g.beginPath(); g.moveTo(px * 1.6, h / 2 + z * px); g.lineTo(w - px * 1.6, h / 2 + z * px); g.stroke(); }
  }));
  const rope = new THREE.Group();
  A.floor.add(rope);
  { // a rope twisted of three strands, wound with flowers
    const strands = [];
    for (let k = 0; k < 3; k++) { const pts = []; for (let i = 0; i <= 150; i++) { const z = -8.6 + (i / 150) * 17.2, a = z * 5 + (k / 3) * TAU; pts.push(V(Math.cos(a) * 0.055, Math.sin(a) * 0.055, z)); } strands.push(solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 300, 0.062, 6), [0xf0cf8a, 0xe2b765, 0xf7dea6][k])); }
    rope.add(mesh(merge(strands), paint(A.env)));
    for (let i = -7; i <= 7; i++) if (i) { const c = mesh(keep("tug-flower", () => bigFlower(0.24, 6, 0xffffff, 0xffd23f, 0.05)), shared(`tug-${i < 0}`, () => { const m = paint(A.env).clone(); m.color.set(i < 0 ? 0x5fb0ff : 0xff7fa8); return m; })); c.position.set((i % 2) * 0.05, 0.1, i * 1.12 + 0.55 * Math.sign(-i)); c.rotation.set(0.2, i, 0); rope.add(c); }
    const knot = mesh(merge([ball(0.2, 0, 0, 0, 0xe8455f, 1, 16), solid(new THREE.ConeGeometry(0.26, 0.62, 4).rotateX(Math.PI), 0xe8455f, 0, -0.42, 0), hoop(0.2, 0.05, 0, 0.02, 0, 0xffd23f)]), paint(A.env));
    rope.add(knot);
    rope.position.y = 0.78;
  }
  // a pond in the middle for whoever loses
  const mud = carpet(5.4, 2.6, 50, (g, w, h) => { g.fillStyle = "rgba(94,176,214,.95)"; g.beginPath(); for (let i = 0; i <= 50; i++) { const a = (i / 50) * TAU; g.lineTo(w / 2 + Math.cos(a) * w * 0.46 * (1 + 0.04 * Math.sin(a * 6)), h / 2 + Math.sin(a) * h * 0.43 * (1 + 0.07 * Math.sin(a * 5 + 1))); } g.fill(); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 6; g.stroke(); g.fillStyle = "rgba(255,255,255,.45)"; for (const [x, y, r] of [[0.3, 0.35, 0.09], [0.62, 0.6, 0.12], [0.75, 0.36, 0.05]]) { g.beginPath(); g.ellipse(w * x, h * y, w * r, h * r * 0.6, 0, 0, 7); g.fill(); } }, { order: 1, y: 0.03 });
  A.floor.add(mud);
  const team = [0, 1].map((t) => byTeam(A, t).sort((a, b) => a.seat - b.seat));
  // the beats, quicker and quicker, are the same for everybody
  const beats = [];
  for (let t = 1.6, gap = 1.25; t < 62; t += gap) { beats.push(t); gap = Math.max(0.62, gap * 0.975); }
  const beatAt = (t) => { let best = 0; beats.forEach((b, i) => { if (Math.abs(b - t) < Math.abs(beats[best] - t)) best = i; }); return best; };
  const pull = (p) => A.num(p.d.q, 0, 9999), total = (t) => team[t].reduce((n, p) => n + pull(p), 0);
  let pos = 0, last = -1, flash = 0;
  const dial = document.createElement("div");
  dial.className = "dial";
  dial.append(document.createElement("i"), document.createElement("b"));
  const goal = () => clamp((total(0) - total(1)) * 0.055, -2.6, 2.6);
  return {
    view: { w: 5.4, d: 17.0, tilt: 31, h: 1.9 },
    last: "Kéo xong!",
    seat(p) { const i = team[p.team].indexOf(p), s = p.team ? -1 : 1; Object.assign(p, { x: i % 2 ? 0.42 : -0.42, z: s * (2.9 + i * 1.35), a: s > 0 ? 0 : Math.PI }); p.styled = true; },
    step(p, inp, dt) {
      const m = p.mind, i = team[p.team].indexOf(p), s = p.team ? -1 : 1;
      m.lean = Math.max(0, (m.lean ?? 0) - dt * 2.4);
      p.x = (i % 2 ? 0.42 : -0.42);
      p.z = s * (2.9 + i * 1.35) + pos;
      p.a = s > 0 ? 0 : Math.PI;
      if (!inp.act || !A.running) return;
      const b = beatAt(A.t), off = Math.abs(beats[b] - A.t);
      if (m.beat === b) return; // one pull to a beat
      m.beat = b;
      const good = off < 0.1 ? 3 : off < 0.2 ? 2 : off < 0.3 ? 1 : 0;
      const along = team[p.team].filter((q) => q !== p && q.d.l && A.whole(q.d.l[0], -1, 999) >= b - 1 && A.whole(q.d.l[1], 0, 3) >= 2).length;
      p.d.q = r1(pull(p) + good * (along >= 2 ? 1.5 : 1));
      p.d.l = [b, good];
      m.lean = good ? 1 : 0.2;
      if (p === A.me) { flash = good; A.pop(["Lệch nhịp", "Được", "Tốt!", along >= 2 ? "Đồng lòng!" : "Hoàn hảo!"][good], p, ["red", "", "blue", "gold"][good]); A.sound(good > 1 ? "good" : good ? "pop" : "bad"); }
    },
    think(p) {
      const m = p.mind, b = beatAt(A.t);
      m.skill ??= 0.09 + Math.random() * 0.1;
      if (m.plan !== b && A.t > beats[b] - 0.32) { m.plan = b; m.when = beats[b] + (Math.random() - 0.5) * 2 * m.skill + (Math.random() < 0.1 ? 0.24 : 0); }
      return { x: 0, z: 0, act: m.plan === b && m.beat !== b && A.t >= m.when };
    },
    tick(dt) {
      pos += (goal() - pos) * Math.min(1, dt * 3.5);
      rope.position.z = pos;
      rope.position.x = Math.sin(A.t * 9) * 0.012;
      const b = beatAt(A.t), next = beats.find((q) => q > A.t - 0.02) ?? A.t, near = next - A.t, on = Math.abs(beats[b] - A.t) < 0.09;
      if (A.running && on && b !== last) { last = b; A.sound("tick"); }
      for (const p of A.players) {
        const l = p.d.l;
        if (!p.local && Array.isArray(l) && l[0] !== p.mind.sawBeat) { p.mind.sawBeat = l[0]; p.mind.lean = A.whole(l[1], 0, 3) ? 1 : 0.2; }
        if (!p.local) p.mind.lean = Math.max(0, (p.mind.lean ?? 0) - dt * 2.4);
        const r = p.person.root, lean = 0.2 + (p.mind.lean ?? 0) * 0.42;
        r.rotation.x = lean; // away from the middle
        if (p.mind.lean > 0.9 && Math.random() < 0.4) splash.at(p.x, 0.02, p.z, { tint: 0xe8d2a0, size: 0.5, n: 3 });
      }
      if (A.me) {
        if (!dial.isConnected) document.getElementById("aract").append(dial);
        dial.children[0].style.transform = `scale(${1 + clamp(near, 0, 1.2) * 0.95})`;
        dial.children[1].className = on ? "hit" : "";
      }
      splash.update(dt);
    },
    end() { dial.remove(); for (const p of A.players) p.person.root.rotation.x = 0; },
    sides: () => [Math.round((2.6 + goal()) * 10), Math.round((2.6 - goal()) * 10)],
    sideText: () => { const g = goal(); return [g > 0.1 ? "đang thắng" : "", g < -0.1 ? "đang thắng" : ""]; },
    score: (p) => pull(p),
    text: (p) => `💪${Math.round(pull(p))}`,
    over: () => Math.abs(goal()) >= 2.58 && Math.abs(pos) > 2.3,
  };
}

export const GRAB = { paint: painting, loot, crown, splash: splashFight, hide, tug };
