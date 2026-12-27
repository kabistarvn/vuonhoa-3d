// Contests of deft hands and a good memory: bouquets on one theme, flowers in rows, and the quiz.
import * as THREE from "three";
import { dice, clamp, TAU, merge, keep, shared, solid, ball, box, tube, hoop, paint, timber, mesh, carpet, sign, paintColor, bigFlower, cloth } from "./forms.js";
import { plankUV, pool, bigLotus, lotusSkin } from "./grounds.js";
import { splashes, flock, voting } from "./contest-kit.js";
import { cut } from "./plants.js";
import { flowerName, KINDS } from "./rules.js";
import { CROSSES, baseOf } from "./catalog.js";

const o = new THREE.Object3D(), tone = new THREE.Color();
const planks = (w, h, d, x, y, z, along = "x", k = 1) => paintColor(plankUV(new THREE.BoxGeometry(w, h, d), along, 1.4).translate(x, y, z), new THREE.Color().setScalar(k));
const wide = () => innerWidth > innerHeight;

// ---------------------------------------------------------------- 12. one theme, eight bouquets
const HUE = { tulip: "hồng", "tulip.flame": "cam", "tulip.sky": "xanh", "tulip.mint": "xanh lá", rose: "đỏ", "rose.snow": "trắng", "rose.gold": "vàng", "rose.blue": "xanh", daisy: "trắng", "daisy.violet": "tím", sun: "vàng", lav: "tím", "mum.pink": "hồng", "sun.red": "đỏ" };
const PALETTE = Object.keys(HUE);
const of = (...hues) => (l) => l.filter((k) => hues.includes(HUE[k])).length / l.length;
const THEMES = [
  { name: "Nắng vàng rực rỡ", say: "Hoa vàng, cam", fit: of("vàng", "cam"), vase: 1 },
  { name: "Biển xanh mát", say: "Hoa xanh và trắng", fit: of("xanh", "trắng"), vase: 2 },
  { name: "Mộng mơ tím hồng", say: "Hoa tím và hồng", fit: of("tím", "hồng"), vase: 3 },
  { name: "Trắng tinh khôi", say: "Hoa trắng, thêm chút xanh lá", fit: of("trắng", "xanh lá"), vase: 2 },
  { name: "Tình yêu nồng nàn", say: "Hoa đỏ và hồng", fit: of("đỏ", "hồng"), vase: 0 },
  { name: "Cầu vồng", say: "Càng nhiều màu khác nhau càng tốt", fit: (l) => Math.min(1, new Set(l.map((k) => HUE[k])).size / 6), vase: 1 },
  { name: "Gia đình hoa hồng", say: "Chỉ dùng hoa hồng đủ màu", fit: (l) => l.filter((k) => baseOf(k) === "rose").length / l.length, vase: 0 },
  { name: "Đồng cỏ mùa hè", say: "Cúc, hướng dương, oải hương", fit: (l) => l.filter((k) => ["daisy", "sun", "lav"].includes(baseOf(k))).length / l.length, vase: 1 },
];
const VASES = [0xff8fb0, 0xffd05a, 0x7cc4f5, 0xb79af0];
function vase(A) {
  const BUILD = 45, MOST = 7, theme = A.dice.of(THEMES), splash = splashes(A);
  A.floor.add(carpet(13, 13.4, 44, (g, w, h, px) => cloth(g, 2, 2, w - 4, h - 4, px, { fill: "#ffc9d6", edge: "#f27fa2" })));
  const CELLS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([x, z]) => ({ x: x * 4.0, z: z * 3.9 + 0.5 }));
  const vaseShape = keep("craft-vase", () => new THREE.LatheGeometry([[0.001, 0], [0.15, 0], [0.2, 0.05], [0.27, 0.2], [0.26, 0.34], [0.17, 0.48], [0.155, 0.55], [0.2, 0.62], [0.18, 0.62], [0.14, 0.55], [0.001, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 28));
  const glaze = VASES.map((c, i) => shared(`craft-glaze-${i}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 })));
  const tables = A.players.map((p) => {
    const c = CELLS[p.seat], tint = new THREE.Color(A.colours[p.seat]), pale = tint.clone().lerp(new THREE.Color(1, 1, 1), 0.62);
    const top = mesh(merge([solid(new THREE.CylinderGeometry(1.0, 1.0, 0.07, 40), pale, 0, 0.62, 0), hoop(1.0, 0.045, 0, 0.62, 0, tint, 44), solid(new THREE.CylinderGeometry(0.98, 1.12, 0.34, 40, 1, true), tint, 0, 0.46, 0), ...Array.from({ length: 16 }, (_, i) => ball(0.09, Math.cos((i / 16) * TAU) * 1.09, 0.29, Math.sin((i / 16) * TAU) * 1.09, pale, 0.9, 8)), tube(0.12, 0.1, 0.5, 0, 0.25, 0, 0xffffff, 14), tube(0.45, 0.4, 0.05, 0, 0.03, 0, 0xffffff, 24)]), paint(A.env));
    top.position.set(c.x, 0, c.z);
    const pot = mesh(vaseShape, glaze[0]);
    pot.position.set(c.x, 0.655, c.z);
    const stems = new THREE.Group();
    stems.position.set(c.x, 0.86, c.z);
    A.floor.add(top, pot, stems);
    return { c, pot, stems, shown: "" };
  });
  // the theme stands in the middle
  const easel = sign(theme.name, { size: 1.15, w: 640, h: 150, font: 76, edge: "#b0457a" });
  easel.position.set(0, 1.9, 0.4);
  A.floor.add(easel, flock(Array.from({ length: 26 }, (_, i) => { const a = i * 2.4, r = Math.sqrt(i) * 0.17; return { kind: PALETTE[i % PALETTE.length], x: Math.cos(a) * r, y: 0, z: 0.4 + Math.sin(a) * r, rx: Math.sin(a) * r * 0.5, ry: a, rz: -Math.cos(a) * r * 0.5, s: 1.7 }; })));
  const stemsOf = (p) => (Array.isArray(p.d.s) ? p.d.s.slice(0, MOST).map((i) => PALETTE[A.whole(i, 0, PALETTE.length - 1)]) : []);
  const judged = (p) => { // what the owl says: theme, fullness, variety, the vase
    const l = stemsOf(p);
    if (!l.length) return 0;
    const n = new Set(l).size;
    return Math.round(theme.fit(l) * 30 + Math.min(l.length, 6) * 2 + (n >= 2 && n <= 4 ? 5 : n > 4 ? 3 : 0) + (A.whole(p.d.v, 0, 3) === theme.vase ? 3 : 0));
  };
  const vote = voting(A, { from: BUILD + 0.6, each: 4, word: "bó hoa" });
  const total = (p) => judged(p) + Math.round((vote.mean(p) / 3) * 50);
  const arrange = (p, T) => {
    const l = stemsOf(p), key = l.join() + A.whole(p.d.v, 0, 3);
    if (key === T.shown) return;
    const more = T.shown && l.length > T.stems.children.length;
    T.shown = key;
    T.pot.material = glaze[A.whole(p.d.v, 0, 3)];
    T.stems.clear();
    l.forEach((k, i) => { const c = cut(k, undefined, 1), a = i * 2.4, r = i ? 0.09 + 0.035 * Math.sqrt(i) : 0; c.position.set(Math.cos(a) * r, i ? -0.03 : 0.04, Math.sin(a) * r); c.rotation.set(Math.sin(a) * (0.18 + r * 1.7) * (i ? 1 : 0), a, -Math.cos(a) * (0.18 + r * 1.7) * (i ? 1 : 0)); c.scale.setScalar(baseOf(k) === "sun" ? 1.15 : 1.75); T.stems.add(c); });
    if (more) A.fx.burst(T.c.x, 1.7, T.c.z, 3, 0.25);
  };
  const whole = { w: 12.2, d: 12.6, z: 0.3, tilt: 50, h: 2.0, bottom: () => (wide() ? 10 : 232), side: 0.36, straight: true };
  const pickTray = () => {
    const l = stemsOf(A.me), full = l.length >= MOST, set = (s) => { A.me.d.s = s; A.sound("pop"); A.tray(pickTray()); };
    return [
      A.h("div", { class: "picks" }, ...PALETTE.map((k, i) => { const b = A.h("button", { disabled: full, onclick: () => set([...(A.me.d.s ?? []), i]) }, A.picture(k)); b.style.background = ""; return b; })),
      A.h("div", { class: "row tight" }, A.h("button", { class: "go plain", disabled: !l.length, onclick: () => set(A.me.d.s.slice(0, -1)) }, "Bỏ bông cuối"), A.h("div", { class: "dots" }, ...VASES.map((c, i) => { const b = A.h("button", { class: A.whole(A.me.d.v, 0, 3) === i ? "on" : "", "aria-label": `Bình ${i + 1}`, onclick: () => { A.me.d.v = i; A.sound("tick"); A.tray(pickTray()); } }); b.style.background = `#${c.toString(16).padStart(6, "0")}`; return b; })), A.h("b", {}, `${l.length}/${MOST}`)),
    ];
  };
  return {
    view: whole,
    last: "Chấm xong!",
    seat(p) { const c = CELLS[p.seat]; Object.assign(p, { x: c.x, z: c.z - 1.25, a: Math.PI }); p.d.s = []; p.d.v = 0; p.styled = true; },
    begin() { A.question([A.h("b", {}, theme.name), A.h("small", {}, theme.say)]); if (A.me) A.tray(pickTray()); },
    step(p) {
      if (p !== A.me || vote.on) return;
      p.y = 0;
    },
    think(p) {
      const m = p.mind;
      m.taste ??= 0.45 + Math.random() * 0.5;
      m.next ??= 1.5 + Math.random() * 3;
      if (A.t < BUILD && A.t > m.next && (p.d.s?.length ?? 0) < (m.many ??= 4 + Math.floor(Math.random() * 4))) {
        m.next = A.t + 2.2 + Math.random() * 4.5;
        const fits = PALETTE.map((k, i) => ({ i, s: theme.fit([...stemsOf(p), k]) + Math.random() * (1.2 - m.taste) })).sort((a, b) => b.s - a.s);
        p.d.s = [...p.d.s, fits[Math.floor(Math.random() * 2)].i];
        if (Math.random() < 0.3) p.d.v = Math.random() < m.taste ? theme.vase : Math.floor(Math.random() * 4);
      }
      const q = vote.on;
      if (q && q !== p && !p.d.m?.[q.seat]) { m.wait = (m.for === q ? m.wait : 0.6 + Math.random() * 2) - 0.016; m.for = q; if (m.wait <= 0) vote.give(p, q.seat, clamp(Math.round(judged(q) / 17 + (Math.random() - 0.4) * 1.1), 1, 3)); }
      return A.still;
    },
    tick(dt) {
      A.players.forEach((p, i) => { arrange(p, tables[i]); tables[i].stems.rotation.y = vote.on === p ? A.t * 1.1 : 0; if (vote.on === p) p.person.hop(A.t * 0.7); });
      easel.visible = !vote.on;
      if (A.running) vote.tick((p) => {
        if (!p) { if (vote.at >= 0) A.view(whole); return; }
        const c = CELLS[p.seat];
        vote.spot = c;
        A.view({ w: 3.0, d: 2.2, x: c.x, z: c.z - 0.4, tilt: 24, h: 2.5, bottom: () => (wide() ? 10 : 200), side: 0.36, straight: true, quick: 7 });
        A.question([A.h("b", {}, `Bó của ${A.name(p)}`), A.h("small", {}, theme.name)]);
      });
      splash.update(dt);
    },
    score: (p) => (A.t < BUILD ? stemsOf(p).length : vote.past(p) || !A.running ? total(p) : -1 - p.seat * 0.01),
    text: (p) => (A.t < BUILD ? `🌼${stemsOf(p).length}` : vote.past(p) ? `${total(p)}đ` : "…"),
    over: () => A.t > BUILD + 0.6 + A.players.length * 4,
  };
}

// ---------------------------------------------------------------- 13. three in a row, weeds for the others
const SIX = 6, CELLS_N = 36, WEED = 5, ROWKINDS = ["rose", "sun", "tulip.sky", "daisy", "daisy.violet"], ROWTINTS = [0xff3f6c, 0xffc21a, 0x4aa8ff, 0xffffff, 0xa46bff, 0x4f7a2c];
const near4 = (i) => [i % SIX ? i - 1 : -1, i % SIX < SIX - 1 ? i + 1 : -1, i - SIX, i + SIX].filter((j) => j >= 0 && j < CELLS_N);
function rowsIn(b) { // every tile that lies in a row of three or more, and how long the longest is
  const hit = new Set();
  let long = 0;
  for (let i = 0; i < CELLS_N; i++) for (const [step, room] of [[1, SIX - (i % SIX)], [SIX, SIX - Math.floor(i / SIX)]]) {
    if (b[i] === WEED || b[i] < 0) continue;
    let n = 1;
    while (n < room && b[i + step * n] === b[i]) n++;
    if (n >= 3) { for (let k = 0; k < n; k++) hit.add(i + step * k); long = Math.max(long, n); }
  }
  return { hit, long };
}
const newTile = () => Math.floor(Math.random() * 5);
function moves(b) {
  const out = [];
  for (let i = 0; i < CELLS_N; i++) for (const j of [i % SIX < SIX - 1 ? i + 1 : -1, i + SIX < CELLS_N ? i + SIX : -1]) {
    if (j < 0 || b[i] === WEED || b[j] === WEED || b[i] === b[j]) continue;
    [b[i], b[j]] = [b[j], b[i]];
    const n = rowsIn(b).hit.size;
    [b[i], b[j]] = [b[j], b[i]];
    if (n) out.push({ i, j, n });
  }
  return out;
}
function deal() { let b; do { b = Array.from({ length: CELLS_N }, newTile); } while (rowsIn(b).hit.size || !moves(b).length); return b; }
// One step of what follows a swap: rows go, weeds beside them go, the rest falls, new ones come.
function settle(b) {
  const { hit, long } = rowsIn(b);
  if (!hit.size) return null;
  const gone = new Set(hit);
  for (const i of hit) for (const j of near4(i)) if (b[j] === WEED) gone.add(j);
  const from = Array(CELLS_N).fill(0), next = [...b];
  for (let x = 0; x < SIX; x++) {
    let to = SIX - 1;
    for (let y = SIX - 1; y >= 0; y--) { const i = y * SIX + x; if (!gone.has(i)) { next[to * SIX + x] = b[i]; from[to * SIX + x] = to - y; to--; } }
    for (let n = to + 1, y = to; y >= 0; y--) { next[y * SIX + x] = newTile(); from[y * SIX + x] = n; }
  }
  return { next, gone, from, long, n: hit.size };
}
function pairs(A) {
  const splash = splashes(A);
  A.floor.add(carpet(13.2, 11, 44, (g, w, h, px) => cloth(g, 2, 2, w - 4, h - 4, px, { fill: "#c4e79a", edge: "#6cb846" })));
  const spots = A.players.map((p) => ({ x: ((p.seat % 4) - 1.5) * 3.15, z: p.seat < 4 ? -3.0 : 2.4 })), S = 0.42;
  const frame = [], face2 = [];
  spots.forEach((q, i) => {
    const tint = new THREE.Color(A.colours[i]), lean = (g) => g.rotateX(-0.42).translate(q.x, 1.75, q.z - 0.7);
    face2.push(lean(solid(new THREE.BoxGeometry(2.86, 2.86, 0.12), tint, 0, 0, -0.1)), lean(solid(new THREE.BoxGeometry(2.62, 2.62, 0.06), 0xfff6df, 0, 0, -0.03)));
    for (const s of [-1, 1]) frame.push(planks(0.12, 1.5, 0.12, q.x + s * 1.1, 0.72, q.z - 0.75, "y"), paintColor(plankUV(new THREE.BoxGeometry(0.1, 2.5, 0.1), "y", 1.4).rotateX(0.42).translate(q.x + s * 1.1, 1.1, q.z - 1.75), 0xffffff));
  });
  A.floor.add(mesh(merge(face2), paint(A.env)), mesh(merge(frame), timber(A.env)));
  const heads = new THREE.InstancedMesh(keep("pairs-head", () => { const parts = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; parts.push(solid(new THREE.SphereGeometry(1, 7, 5).scale(0.095, 0.078, 0.04).translate(0.09, 0, 0).rotateZ(a), 0xffffff)); } parts.push(ball(0.06, 0, 0, 0.03, 0xffe27a, 1, 7)); return merge(parts); }), paint(A.env), CELLS_N * A.players.length);
  heads.frustumCulled = false;
  heads.castShadow = false;
  for (let i = 0; i < heads.count; i++) heads.setColorAt(i, tone.set(0xffffff));
  A.floor.add(heads);
  const shownB = A.players.map(() => ""), grow = new Float32Array(heads.count).fill(1);
  const code = (b) => b.join("");
  const sentTo = (p, seat) => A.whole(p.d.w?.[seat], 0, 9999);
  // Rows of four, five, or one after the other, push weeds into the garden of whoever leads.
  function send(p, n) {
    const q = A.players.filter((x) => x !== p).sort((a, b) => points(b) - points(a))[Math.random() < 0.65 ? 0 : 1 + Math.floor(Math.random() * 6)] ?? null;
    if (!q || !n) return;
    p.d.w = A.players.map((_, i) => sentTo(p, i));
    p.d.w[q.seat] += n;
    if (p === A.me) A.pop(`Gửi cỏ cho ${A.name(q)}!`, null, "gold");
  }
  const points = (p) => A.whole(p.d.n, 0, 1e6);
  const incoming = (p) => A.players.reduce((n, q) => n + (q === p ? 0 : sentTo(q, p.seat)), 0);
  function weeds(p, b) { // those that came since last time, on plots of flowers
    const n = Math.min(6, incoming(p) - (p.mind.had ?? 0));
    if (n <= 0) return 0;
    p.mind.had = incoming(p);
    for (let k = 0; k < n; k++) { const free = b.map((v, i) => (v === WEED ? -1 : i)).filter((i) => i >= 0); if (free.length > 12) b[free[Math.floor(Math.random() * free.length)]] = WEED; }
    return n;
  }
  const gain = (p, s, chain) => { p.d.n = points(p) + s.n * 10 * chain; const w = (s.long >= 5 ? 2 : s.long === 4 ? 1 : 0) + (chain >= 2 ? 1 : 0); if (w) send(p, w); };

  // ---------- one's own garden, on the glass ----------
  const board = document.createElement("div");
  board.className = "rows";
  let b = deal(), tiles = [], busy = 0, chain = 0, held = null, ghost = null;
  const place = (el, i, up = 0) => { el.style.transform = `translate(${(i % SIX) * 100}%, ${(Math.floor(i / SIX) - up) * 100}%)`; };
  const tileOf = (k) => { const el = document.createElement("div"); if (k === WEED) { el.className = "weed"; el.textContent = "🌿"; } else el.append(A.picture(ROWKINDS[k])); return el; };
  function lay(from = null) {
    board.replaceChildren();
    tiles = b.map((k, i) => { const el = tileOf(k); el.dataset.i = i; place(el, i, from ? from[i] : 0); board.append(el); return el; });
    if (from) { void board.offsetWidth; tiles.forEach((el, i) => { if (from[i]) { el.classList.add("fall"); place(el, i); } }); }
  }
  function swap(i, j) {
    if (busy > 0 || !A.running || j < 0 || b[i] === WEED || b[j] === WEED) return;
    [b[i], b[j]] = [b[j], b[i]];
    const good = rowsIn(b).hit.size > 0;
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    for (const k of [i, j]) { tiles[k].classList.add("slide"); tiles[k].dataset.i = k; place(tiles[k], k); }
    busy = 0.2;
    chain = good ? 1 : 0;
    if (!good) { ghost = [i, j]; A.sound("tick"); }
  }
  board.addEventListener("pointerdown", (e) => { const el = e.target.closest("[data-i]"); if (el) { held = { i: Number(el.dataset.i), x: e.clientX, y: e.clientY }; board.setPointerCapture(e.pointerId); } });
  board.addEventListener("pointermove", (e) => {
    if (!held) return;
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    const { i } = held, side = Math.abs(dx) > Math.abs(dy);
    held = null;
    swap(i, side ? (dx > 0 ? (i % SIX < SIX - 1 ? i + 1 : -1) : i % SIX ? i - 1 : -1) : dy > 0 ? (i + SIX < CELLS_N ? i + SIX : -1) : i - SIX);
  });
  const mine = (dt) => {
    if ((busy -= dt) > 0) return;
    if (ghost) { const [i, j] = ghost; ghost = null; [b[i], b[j]] = [b[j], b[i]]; [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; for (const k of [i, j]) { tiles[k].dataset.i = k; place(tiles[k], k); } busy = 0.16; return; }
    if (board.fallen) { const { next, from } = board.fallen; board.fallen = null; b = next; lay(from); busy = 0.27; return; }
    const s = settle(b);
    if (s) {
      gain(A.me, s, Math.max(1, chain));
      A.sound(chain > 1 ? "rare" : s.long > 3 ? "good" : "pop");
      if (chain > 1) A.pop(`Liên hoàn ×${chain}!`, null, "gold");
      chain += 1;
      for (const i of s.gone) tiles[i].classList.add("gone");
      board.fallen = s;
      busy = 0.18;
      return;
    }
    chain = 0;
    const n = weeds(A.me, b);
    if (n) { A.sound("bad"); A.pop(`${n} cỏ dại mọc!`, null, "red"); lay(); }
    if (!moves(b).length) { b = deal(); lay(); A.pop("Xáo vườn", null, "blue"); }
    A.me.d.b = code(b);
  };
  return {
    view: { w: 12.9, d: 7.6, z: -0.6, tilt: 34, h: 3.1, bottom: () => (wide() ? 10 : Math.min(innerWidth - 12, 400) + 22), side: 0.42, straight: true },
    names: false,
    seat(p) { const q = spots[p.seat]; Object.assign(p, { x: q.x + (p.seat % 2 ? 0.75 : -0.75), z: q.z + 0.35, a: Math.PI }); p.d.b = code(deal()); p.d.n = 0; p.person.root.scale.setScalar(0.78); if (p === A.me) p.d.b = code(b); },
    begin() { if (!A.me) return; lay(); A.tray([board]); },
    step() {},
    think(p) {
      const m = p.mind;
      m.b ??= [...String(p.d.b)].map((c) => A.whole(Number(c), 0, 5));
      m.pace ??= 1.5 + Math.random() * 1.2;
      m.next ??= 1 + Math.random() * 2;
      if (A.t < m.next) return A.still;
      const s = settle(m.b);
      if (s) { m.chain = (m.chain ?? 0) + 1; gain(p, s, m.chain); m.b = s.next; m.next = A.t + 0.45; }
      else {
        m.chain = 0;
        weeds(p, m.b);
        const all = moves(m.b);
        if (!all.length) m.b = deal();
        else { all.sort((x, y) => y.n - x.n); const { i, j } = all[Math.random() < 0.35 ? 0 : Math.floor(Math.random() * all.length)]; [m.b[i], m.b[j]] = [m.b[j], m.b[i]]; m.next = A.t + 0.3; p.d.b = code(m.b); return A.still; }
        m.next = A.t + m.pace * (0.7 + Math.random() * 0.6);
      }
      p.d.b = code(m.b);
      return A.still;
    },
    tick(dt) {
      if (A.me && A.running) mine(dt);
      A.players.forEach((p, k) => {
        const q = spots[p.seat], text = typeof p.d.b === "string" && p.d.b.length === CELLS_N ? p.d.b : "";
        for (let i = 0; i < CELLS_N; i++) {
          const at = k * CELLS_N + i;
          if (text && text[i] !== shownB[k][i]) { grow[at] = 0; heads.setColorAt(at, tone.set(ROWTINTS[A.whole(Number(text[i]), 0, 5)])); }
          grow[at] = Math.min(1, grow[at] + dt * 5);
          const x = ((i % SIX) - 2.5) * S, y = (2.5 - Math.floor(i / SIX)) * S;
          o.position.set(q.x + x, 1.75 + y * Math.cos(0.42) + 0.06, q.z - 0.7 - y * Math.sin(0.42) + 0.06);
          o.rotation.set(-0.42, 0, i);
          o.scale.setScalar(text ? 1.12 * (0.25 + 0.75 * grow[at]) : 0.0001);
          o.updateMatrix();
          heads.setMatrixAt(at, o.matrix);
        }
        shownB[k] = text;
        const n = incoming(p);
        if (n > (p.mind.showed ?? n)) { splash.at(q.x, 1.9, q.z, { tint: 0x7fbf4a, size: 1.2, n: 10 }); }
        p.mind.showed = n;
        if (points(p) > (p.mind.pts ?? 0)) { p.mind.leap = 0.5; p.mind.pts = points(p); }
        if ((p.mind.leap ?? 0) > 0) { p.mind.leap -= dt; p.y = Math.abs(Math.sin(p.mind.leap * 6.3)) * 0.3; } else p.y = 0;
      });
      heads.instanceMatrix.needsUpdate = true;
      heads.instanceColor.needsUpdate = true;
      splash.update(dt);
    },
    score: points,
    text: (p) => String(points(p)),
    // for the automated test only
    best: () => { if (busy > 0 || ghost || board.fallen) return false; const m = moves(b).sort((x, y) => y.n - x.n)[0]; if (m) swap(m.i, m.j); return !!m; },
  };
}

// ---------------------------------------------------------------- 14. the quiz
// [question, right answer, two wrong ones]
const FACTS = [
  ["Hoa hướng dương non quay theo cái gì?", "Mặt Trời", "Mặt Trăng", "Ngọn gió"], ["Hoa nào nổi tiếng nở về đêm?", "Hoa quỳnh", "Hoa cúc", "Hướng dương"],
  ["Lễ hội hanami ở Nhật ngắm hoa gì?", "Hoa anh đào", "Hoa sen", "Hoa hồng"], ["Nước nào nổi tiếng với cánh đồng tulip?", "Hà Lan", "Ai Cập", "Brazil"],
  ["Tết miền Nam hay chưng hoa gì?", "Hoa mai", "Hoa sen", "Hoa phượng"], ["Tết miền Bắc hay chưng hoa gì?", "Hoa đào", "Hoa súng", "Hoa giấy"],
  ["Ong lấy gì từ hoa để làm mật?", "Mật hoa", "Lá cây", "Vỏ cây"], ["Cây hút nước bằng bộ phận nào?", "Rễ", "Hoa", "Quả"],
  ["Bộ phận nào làm ra thức ăn cho cây nhờ nắng?", "Lá", "Rễ", "Hạt"], ["Hoa sen thường mọc ở đâu?", "Ao, đầm", "Sa mạc", "Núi tuyết"],
  ["Trà thường được ướp với hoa gì?", "Hoa nhài", "Hoa phượng", "Hoa giấy"], ["Hoa oải hương có màu gì?", "Tím", "Đen", "Cam"],
  ["Thân cây hoa hồng thường có gì?", "Gai", "Vảy", "Lông vũ"], ["Hạt của hoa nào hay rang lên ăn?", "Hướng dương", "Hoa hồng", "Tulip"],
  ["Sâu bướm lớn lên hoá thành gì?", "Con bướm", "Con ong", "Con kiến"], ["Nơi nào được gọi là “thành phố ngàn hoa”?", "Đà Lạt", "Hạ Long", "Cần Thơ"],
  ["Cây xương rồng quen sống ở đâu?", "Sa mạc", "Dưới biển", "Bắc Cực"], ["Hoa phượng nở rộ vào mùa nào?", "Mùa hè", "Mùa đông", "Mùa xuân"],
  ["Hoa sữa ở Hà Nội thơm nồng vào mùa nào?", "Mùa thu", "Mùa hè", "Mùa xuân"], ["Hạt bồ công anh bay đi nhờ gì?", "Gió", "Cá", "Mưa đá"],
  ["Cỏ bốn lá tượng trưng cho điều gì?", "May mắn", "Giận dữ", "Buồn ngủ"], ["Trộn màu xanh dương với vàng ra màu gì?", "Xanh lá", "Tím", "Nâu đỏ"],
  ["Trộn màu đỏ với vàng ra màu gì?", "Cam", "Xanh lá", "Tím"], ["Trộn màu đỏ với xanh dương ra màu gì?", "Tím", "Cam", "Xanh lá"],
  ["Tulip mọc lên từ gì?", "Củ", "Lông", "Vỏ sò"], ["Phần sặc sỡ của hoa giấy thật ra là gì?", "Lá bắc", "Rễ", "Quả"],
  ["Hoa nào to nhất thế giới?", "Rafflesia", "Hoa nhài", "Hoa mười giờ"], ["Vani thơm làm từ quả của loài hoa nào?", "Lan", "Sen", "Cúc"],
  ["Hoa cẩm tú cầu đổi màu theo cái gì?", "Độ chua của đất", "Tiếng nhạc", "Tuổi người trồng"], ["Ngày nắng nên tưới cây lúc nào?", "Sáng sớm", "Giữa trưa", "Lúc nắng gắt nhất"],
  ["Giun đất giúp đất thế nào?", "Tơi xốp hơn", "Cứng hơn", "Đổi màu xanh"], ["Ai giúp hoa thụ phấn?", "Ong", "Cá", "Ốc"],
  ["Hoa trạng nguyên hay trang trí dịp nào?", "Giáng Sinh", "Trung Thu", "Khai giảng"], ["Phong lan thường bám sống ở đâu?", "Trên thân cây", "Dưới đáy hồ", "Trong tuyết"],
  ["Một bông hướng dương thật ra gồm gì?", "Rất nhiều hoa nhỏ", "Một chiếc lá", "Toàn là hạt cát"], ["Nghệ tây lấy từ phần nào của hoa?", "Nhuỵ hoa", "Thân", "Rễ"],
];
const SHAPES = KINDS.filter((k) => !k.includes("."));
function questions(d) {
  const list = [], facts = d.mix(FACTS), crosses = d.mix(CROSSES.filter((c) => c.tier === 1)), names = d.mix(KINDS.slice(0, 24));
  for (let i = 0; i < 10; i++) {
    let q;
    if (i % 5 === 1) { const [a, b, c] = names.slice(i, i + 3); q = { text: "Đây là hoa gì?", pics: [a], all: [a, b, c].map(flowerName) }; }
    else if (i % 5 === 3 && i < 5) { const c = crosses[i], w = crosses.slice(5, 7); q = { text: "Lai hai hoa này ra hoa gì?", pics: c.of, all: [c, ...w].map((x) => x.name) }; }
    else if (i % 5 === 3) { const n = 5 + d.int(6), k = d.of(SHAPES), other = d.of(SHAPES.filter((x) => x !== k)), m = 3 + d.int(4); q = { text: `Có mấy bông ${flowerName(k)}?`, pics: d.mix([...Array(n).fill(k), ...Array(m).fill(other)]), all: [n, n + 1, n - 1].map(String) }; }
    else { const f = facts[i]; q = { text: f[0], pics: [], all: f.slice(1) }; }
    const order = d.mix([0, 1, 2]);
    list.push({ ...q, answers: order.map((j) => q.all[j]), right: order.indexOf(0) });
  }
  return list;
}
function quiz(A) {
  const LONG = 8, THINK = 5.6, FROM = 0.8, R = 2.02, TINT = [0xff7fa8, 0xffc52e, 0x59b0ff], splash = splashes(A);
  const list = questions(A.dice), spots = [-4.35, 0, 4.35].map((x) => ({ x, z: -0.2, y: 0.24 }));
  A.floor.add(pool(A.env, 6.5, 3.9));
  A.floor.add(carpet(12.6, 3.7, 44, (g, w, h, px) => cloth(g, 2, 2, w - 4, h - 4, px, { fill: "#ffd590", edge: "#ff9a4a", round: 0.9 }), { z: 6.5 }));
  const pads = spots.map((q, i) => { const g = new THREE.Group(); g.add(mesh(keep(`quiz-pad-${i}`, () => bigFlower(2.18, 9, TINT[i], 0xfff3c4, 0.17, 0.0)), paint(A.env))); const s = sign("ABC"[i], { size: 1.5, w: 128, h: 128, font: 104, edge: ["#c2306a", "#c97a08", "#1f6fc0"][i] }); s.position.set(0, 1.5, -1.7); g.add(s); g.position.set(q.x, 0.14, q.z); A.floor.add(g); return { g, down: 0 }; });
  // three foot-bridges from the lawn
  const wood = [];
  for (const { x } of spots) for (let k = 0; k < 7; k++) wood.push(planks(1.3, 0.09, 0.3, x, 0.2, 1.72 + k * 0.42, "x", 0.95 + (k % 2) * 0.12));
  A.floor.add(mesh(merge(wood), timber(A.env)));
  const onBridge = (x, z) => z > 1.4 && z < 4.6 && spots.some((q) => Math.abs(q.x - x) < 0.72);
  const at = () => (A.running && A.t >= FROM ? Math.floor((A.t - FROM) / LONG) : -1), into = () => (A.t - FROM) % LONG;
  const padAt = (x, z) => spots.findIndex((q, i) => Math.hypot(q.x - x, q.z - z) < R + 0.12 && pads[i].down < 0.5);
  const floorOf = (x, z) => (padAt(x, z) >= 0 ? 0.24 : onBridge(x, z) ? 0.24 : z > 4.15 || z < -4.3 ? 0 : -3);
  let shown = -1, told = -1, bar = null;
  function ask(i) {
    const q = list[i];
    if (!q) return A.question(null);
    bar = A.h("i");
    A.question([A.h("small", {}, `Câu ${i + 1}/10`), A.h("b", {}, q.text), q.pics.length ? A.h("div", { class: `pics ${q.pics.length > 2 ? "many" : ""}` }, ...q.pics.map((k) => A.picture(k))) : null, A.h("div", { class: "answers" }, ...q.answers.map((t, k) => { const b = A.h("span", {}, A.h("b", {}, "ABC"[k]), t); b.style.background = ["#ff7fa8", "#f0a81a", "#3f9bf0"][k]; return b; })), A.h("div", { class: "bar" }, bar)].filter(Boolean));
  }
  return {
    view: { w: 13.3, d: 13.0, z: 1.8, tilt: 50, h: 1.7, top: () => (wide() ? 58 : 312), side: 0.34, straight: true },
    seat(p, i, n) { Object.assign(p, { x: -4.9 + (i / (n - 1)) * 9.8, z: 6.2 + (i % 2) * 0.9, a: 0 }); },
    step(p, inp, dt) {
      const m = p.mind;
      if (m.wet > 0) { if ((m.wet -= dt) <= 0) Object.assign(p, { hidden: false, x: spots[p.seat % 3].x + (p.seat % 2 ? 0.7 : -0.7), z: 5.6, y: 1.6, vx: 0, vy: 0, vz: 0, ground: false, a: 0 }); return; }
      A.run(p, inp, dt, { speed: 5.0, jump: 6.4, floor: floorOf, edge: { x: 6.3, z: 8.2 } });
      if (p.y > -0.1) A.push(p);
      const k = p.y > 0.1 && p.ground ? padAt(p.x, p.z) : -1;
      if (k !== m.on) { m.on = k; m.since = A.t; }
      if (p.y < -0.35) { splash.at(p.x, 0.12, p.z, { size: 1.5, n: 22 }); m.wet = 0.7; m.on = -1; p.hidden = true; if (p === A.me) { A.sound("bad"); A.pop("Tõm!", { x: p.x, y: 0, z: p.z }, "blue"); } }
    },
    think(p) {
      const m = p.mind, i = at();
      m.wise ??= 0.45 + Math.random() * 0.4;
      if (i !== m.q) { m.q = i; m.go = Math.random() < m.wise ? list[i]?.right ?? 0 : Math.floor(Math.random() * 3); m.when = 0.7 + Math.random() * 2.3; m.dx = (Math.random() - 0.5) * 2; m.dz = (Math.random() - 0.5) * 2; }
      if (i < 0 || into() < m.when || into() > THINK) return A.still;
      const q = spots[m.go], here = padAt(p.x, p.z), dry = p.z > 4.3;
      // over the bridge if one comes from the lawn, straight across by jumping from flower to flower
      const to = dry && Math.abs(p.x - q.x) > 0.4 ? { x: q.x, z: 4.9 } : { x: q.x + m.dx * 0.6, z: q.z + m.dz * 0.6 }, g = A.toward(p, to.x, to.z, 0.2);
      return { x: g.x, z: g.z, act: p.ground && here !== m.go && !dry && floorOf(p.x + g.x * 0.5, p.z + g.z * 0.5) < 0 };
    },
    tick(dt) {
      const i = at();
      if (i !== shown) { shown = i; if (i >= 0 && i < 10) { ask(i); A.sound("tick"); } }
      const q = list[i], late = i >= 0 && into() > THINK;
      if (bar) bar.style.width = `${clamp(1 - into() / THINK, 0, 1) * 100}%`;
      if (q && late && told !== i) {
        told = i;
        document.querySelectorAll("#arquestion .answers span").forEach((el, k) => el.classList.add(k === q.right ? "yes" : "no"));
        for (const p of A.players) if (p.local && p.mind.on === q.right) { const quick = clamp(Math.round(THINK - (p.mind.since - FROM - i * LONG)), 0, 5); p.d.n = A.whole(p.d.n, 0, 999) + 10 + quick; if (p === A.me) { A.sound("good"); A.pop(`Đúng! +${10 + quick}`, p, "gold"); } }
        if (A.me && A.me.mind.on !== q.right) A.sound("bad");
        A.fx.burst(spots[q.right].x, 0.9, spots[q.right].z, 26, 1.5);
        A.cheer(1);
      }
      pads.forEach((p, k) => {
        const sink = !!q && late && k !== q.right;
        if (sink && p.down === 0) splash.at(spots[k].x, 0.12, spots[k].z, { size: 2.4, n: 14 });
        p.down = clamp(p.down + dt * (sink ? 3 : -3), 0, 1);
        p.g.position.y = 0.14 - p.down * 1.3 + Math.sin(A.t * 1.6 + k * 2) * 0.02;
        p.g.rotation.y = Math.sin(A.t * 0.5 + k) * 0.08;
        p.g.children[1].scale.setScalar(late && k === q?.right ? 2.0 + Math.sin(A.t * 12) * 0.15 : 1.5);
      });
      splash.update(dt);
    },
    score: (p) => A.whole(p.d.n, 0, 999),
    text: (p) => `⭐${A.whole(p.d.n, 0, 999)}`,
    floorAt: (p) => (floorOf(p.x, p.z) > -1 ? floorOf(p.x, p.z) : 0.1),
  };
}

export const CRAFT = { vase, pairs, quiz };
