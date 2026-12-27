// Contests: up to eight on one ground, all in sight of each other. Real people who have the game
// open come first; places left over go to neighbours played by the game, and those are marked.
//
// How screens agree: every page moves its own player and says where it is. One page, the host, also
// moves the neighbours, keeps what belongs to nobody (a crown, the leaves of a pond) and says when
// a round starts and ends. If the host leaves, the one who has been there longest takes over.
import * as THREE from "three";
import { h, icon, $ } from "./ui.js";
import { CONTESTS, contestById, RANKS } from "./catalog.js";
import { num, whole, code, nameOf } from "./online.js";
import { LOCALS } from "./rules.js";
import { makeEffects } from "./fx.js";
import { buildGround, HALF } from "./grounds.js";
import { dice, clamp, lerp, TAU, bigFlower, carpet, mesh, paint, drop, shared } from "./forms.js";
import { RUN } from "./contest-run.js";
import { GRAB } from "./contest-grab.js";
import { CRAFT } from "./contest-craft.js";
import { VILLAGE } from "./contest-village.js";
import { EMOTES } from "./people.js";

const GAMES = { ...RUN, ...GRAB, ...CRAFT, ...VILLAGE };
const SEATS = 8, SEND = 0.075, LEAD = 5600; // seats; seconds between messages; from "go" to the first step
export const COLOURS = ["#ff4f7b", "#2f8fef", "#ffab1f", "#43b649", "#a35be0", "#ff7a2e", "#17b3a6", "#e05cc8"];
export const TEAMS = [{ name: "Đội Hồng", colour: "#ff4f86", hue: 0.45 }, { name: "Đội Xanh", colour: "#2f8fef", hue: 0.2 }];
const SIZE = 1.3; // people are a little larger than life, to be told apart from high up
const two = (v) => Math.round(v * 100) / 100;

export function makeArena({ env, folk, rules, sound, snapper, album, picture, curtain, show, leave, redraw, ui, line, race }) {
  const s = rules.s;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 240);
  let ground = null, M = null, H = null, game = null, A = null, here = null;
  let cast = [], me = null, clock = 0, sendWait = 0, says = null, saysCount = 0;
  const fx = makeEffects(() => here.scene);
  const net = () => line();
  // Somebody whose phone went dark says nothing any more: as good as gone, until heard again.
  const others = () => (net()?.peers ?? []).filter((q) => q.s.area !== "arena" || performance.now() - q.at < 5000);

  // ---------- on the screen ----------
  const go = (label, onclick, look = "") => h("button", { class: `go ${look}`, onclick }, label);
  const v3 = new THREE.Vector3();
  function pop(text, at, look = "") {
    let x = innerWidth / 2, y = innerHeight * 0.4;
    if (at) {
      v3.set(at.x, (at.y ?? 0) + 1.7, at.z).project(camera);
      x = clamp(((v3.x + 1) / 2) * innerWidth, 40, innerWidth - 40);
      y = clamp(((1 - v3.y) / 2) * innerHeight, 90, innerHeight - 60);
    }
    const el = h("div", { class: look }, text);
    $("arpops").append(el);
    const half = el.offsetWidth / 2 + 6;
    el.style.left = `${clamp(x, half, Math.max(half, innerWidth - half))}px`;
    el.style.top = `${y}px`;
    setTimeout(() => el.remove(), 900);
  }
  function big(text, small = false) {
    const el = $("arbig");
    el.textContent = text;
    el.classList.toggle("long", small || text.length > 6);
    el.classList.remove("beat");
    void el.offsetWidth;
    el.classList.add("beat");
  }
  const say = (id, on) => $(id).classList.toggle("hidden", !on);
  const word = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
  // a small portrait: dress, hat and ears are those worn on the ground
  const face = ({ hue, who = -1, colour = "", team = -1 }) => { const img = album.img(`face:${two(team >= 0 ? TEAMS[team].hue : hue)}:${colour}:${who}`); img.className = "face"; return img; };
  const tag = (p) => (p.key === "me" ? "Bạn" : p.name);

  // ---------- players ----------
  const actors = new Map();
  const ringShape = () => shared("arena-ring", () => new THREE.RingGeometry(0.4, 0.54, 32).rotateX(-Math.PI / 2));
  function actor(key, look) {
    let p = actors.get(key);
    if (!p) {
      const person = folk.person({ hue: look.hue, height: look.height ?? 1.6 });
      const ring = new THREE.Mesh(ringShape(), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false }));
      ring.position.y = 0.07;
      ring.renderOrder = 2;
      const hold = new THREE.Group();
      person.root.add(ring, hold);
      p = { key, person, ring, hold };
      if (key === "me") {
        const arrow = new THREE.Mesh(shared("arena-arrow", () => new THREE.ConeGeometry(0.2, 0.34, 4).rotateX(Math.PI).toNonIndexed()), new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false, toneMapped: false }));
        arrow.position.y = 2.28;
        person.root.add(arrow);
        p.arrow = arrow;
      }
      actors.set(key, p);
    }
    Object.assign(p, look, { x: 0, y: 0, z: 0, a: 0, vx: 0, vy: 0, vz: 0, kx: 0, kz: 0, stun: 0, cool: 0, rush: 0, slow: 1, ground: true, out: false, d: {}, mind: {}, to: null, seen: null, team: -1, seat: -1, lastX: 0, lastZ: 0, hidden: false, styled: false, ringOn: true, leap: 0, emoted: undefined, sayFor: 0, away: 0 });
    p.person.setHue(look.hue);
    drop(p.hold);
    p.hold.position.set(0, 0, 0);
    p.person.root.scale.setScalar(1);
    p.person.root.rotation.set(0, 0, 0);
    p.body?.removeFromParent();
    p.body = null;
    return p;
  }
  const myLook = () => ({ name: nameOf(s.nick), who: whole(s.nick[0], 0, 19), hue: s.hue, height: 1.6, real: true, local: true });
  const peerLook = (q) => ({ name: q.mine ? "Bạn (máy khác)" : nameOf(q.s.nick), who: whole(q.s.nick?.[0], 0, 19), hue: num(q.s.hue, 0, 1), height: 1.6, real: true, local: false });
  function setCast(list) {
    for (const p of actors.values()) p.person.root.removeFromParent();
    cast = list;
    me = cast.find((p) => p.key === "me") ?? null;
    for (const p of cast) here.scene.add(p.person.root);
    // people gone for good give their figure back
    for (const [key, p] of actors) if (!cast.includes(p) && key !== "me" && !key.startsWith("~")) actors.delete(key);
    tint();
  }
  function tint() {
    cast.forEach((p, i) => {
      p.colour = p.team >= 0 ? TEAMS[p.team].colour : COLOURS[(p.seat >= 0 ? p.seat : i) % 8];
      p.ring.material.color.set(p.colour);
      p.person.setHat(p.colour);
      p.person.wear(p.who ?? -1);
      p.ring.scale.setScalar(p.key === "me" ? 1.25 : 1);
    });
  }

  // How a body moves: the stick, a jump or a dash, being knocked, and the ground under it.
  function run(p, inp, dt, { speed = 4.3, acc = 15, jump = 0, dash = 0, gravity = 17, floor = null, edge = HALF } = {}) {
    p.stun = Math.max(0, p.stun - dt);
    p.cool = Math.max(0, p.cool - dt);
    p.rush = Math.max(0, p.rush - dt);
    const free = p.stun <= 0;
    let ix = free ? inp.x : 0, iz = free ? inp.z : 0;
    const l = Math.hypot(ix, iz);
    if (l > 1) { ix /= l; iz /= l; }
    if (inp.act && free) {
      if (jump && p.ground) { p.vy = jump; p.ground = false; if (p === me) sound.play("pop"); }
      else if (dash && p.cool <= 0) {
        p.rush = 0.24;
        p.cool = dash;
        p.rx = l > 0.1 ? ix / Math.max(l, 1e-3) * Math.max(1, l) : -Math.sin(p.a);
        p.rz = l > 0.1 ? iz / Math.max(l, 1e-3) * Math.max(1, l) : -Math.cos(p.a);
        const n = Math.hypot(p.rx, p.rz) || 1;
        p.rx /= n; p.rz /= n;
        if (p === me) sound.play("whoosh");
      }
    }
    const k = 1 - Math.exp(-acc * dt * (p.ground ? 1 : 0.4)), top = speed * p.slow;
    p.vx += (ix * top - p.vx) * k;
    p.vz += (iz * top - p.vz) * k;
    if (p.rush > 0) { p.vx = p.rx * speed * 2.5; p.vz = p.rz * speed * 2.5; }
    p.x += (p.vx + p.kx) * dt;
    p.z += (p.vz + p.kz) * dt;
    const calm = Math.exp(-6 * dt);
    p.kx *= calm; p.kz *= calm;
    if (edge) { p.x = clamp(p.x, -edge.x, edge.x); p.z = clamp(p.z, -edge.z, edge.z); }
    const f = floor ? floor(p.x, p.z, p) : 0;
    if (p.ground) {
      if (f > p.y - 0.4) p.y = f;
      else { p.ground = false; p.vy = 0; }
    } else {
      const was = p.y;
      p.vy -= gravity * dt;
      p.y += p.vy * dt;
      if (p.vy <= 0 && p.y <= f && was >= f - 0.3) { p.y = f; p.vy = 0; p.ground = true; }
    }
    if (l > 0.12) p.a += Math.atan2(Math.sin(Math.atan2(-ix, -iz) - p.a), Math.cos(Math.atan2(-ix, -iz) - p.a)) * Math.min(1, dt * 14);
  }
  // Nobody walks through anybody. Each page moves its own; so both step aside by half.
  function push(p, room = 0.66) {
    for (const q of cast) {
      if (q === p || q.out || q.hidden || Math.abs(q.y - p.y) > 0.9) continue;
      const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
      if (d < room && d > 1e-4) { p.x += (dx / d) * (room - d) * 0.5; p.z += (dz / d) * (room - d) * 0.5; }
    }
  }
  const knock = (p, x, z, force) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; p.kx = (dx / d) * force; p.kz = (dz / d) * force; };
  // Somebody dashing into p: p is thrown aside. Says who it was, once.
  function bumped(p, force = 7, room = 0.95) {
    if (p.stun > 0) return null;
    const q = cast.find((o) => o !== p && o.rush > 0 && !o.out && Math.abs(o.y - p.y) < 0.8 && Math.hypot(o.x - p.x, o.z - p.z) < room);
    if (!q || p.rush > 0) return null;
    knock(p, q.x, q.z, force);
    p.stun = 0.45;
    if (p === me) { sound.play("bad"); pop("Ối!", me, "red"); }
    return q;
  }
  const toward = (p, x, z, near = 0.2) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); return d < near ? { x: 0, z: 0, d } : { x: dx / d, z: dz / d, d }; };
  const still = { x: 0, z: 0, act: false };

  // ---------- what goes over the line ----------
  const pack = (p) => [two(p.x), two(p.y), two(p.z), two(p.a), (p.stun > 0 ? 1 : 0) | (p.out ? 2 : 0) | (p.rush > 0 ? 4 : 0) | (p.hidden ? 8 : 0), p.d];
  function unpack(p, from, at) {
    if (!Array.isArray(from) || p.seen === from) return;
    p.seen = from;
    const now = performance.now(), x = num(from[0], -60, 60), y = num(from[1], -20, 60), z = num(from[2], -60, 60), flag = whole(from[4], 0, 15);
    const gap = p.to ? clamp((now - p.to.at) / 1000, 0.03, 0.4) : 0;
    p.to = { x, y, z, a: num(from[3], -1e4, 1e4), at: now, vx: gap ? clamp((x - p.to.x) / gap, -16, 16) : 0, vy: gap ? clamp((y - p.to.y) / gap, -16, 16) : 0, vz: gap ? clamp((z - p.to.z) / gap, -16, 16) : 0 };
    p.stun = flag & 1 ? 0.2 : 0;
    p.out = !!(flag & 2);
    p.rush = flag & 4 ? 0.1 : 0;
    p.hidden = !!(flag & 8);
    p.d = from[5] && typeof from[5] === "object" ? from[5] : {};
    if (gap === 0) Object.assign(p, { x, y, z, a: p.to.a });
  }
  function glide(p, dt) {
    if (!p.to) return;
    // Only changes are sent: no word of a step for a while means standing still.
    const quiet = (performance.now() - p.to.at) / 1000, ahead = quiet > 0.3 ? 0 : Math.min(0.2, quiet), k = 1 - Math.exp(-13 * dt);
    const x = p.to.x + p.to.vx * ahead, y = p.to.y + p.to.vy * ahead, z = p.to.z + p.to.vz * ahead;
    if (Math.hypot(x - p.x, z - p.z) > 4.5) { p.x = x; p.z = z; p.y = y; }
    p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.z += (z - p.z) * k;
    p.a += Math.atan2(Math.sin(p.to.a - p.a), Math.cos(p.to.a - p.a)) * k;
  }
  function send(dt) {
    if ((sendWait -= dt) > 0) return;
    sendWait = SEND;
    const n = net();
    if (!n) return;
    const live = game && M.ph === "go", patch = {
      c: Date.now(), area: "arena", hue: s.hue, nick: s.nick, u: s.key, r: [s.arena.pts, s.arena.season + s.arena.pts, s.arena.week, s.arena.rank], e: says, n: saysCount, bots: s.bots !== false,
      m: { id: M.id, t: M.joined, n: M.n, r: M.ready, v: M.vote, a: M.again, w: me ? 0 : 1 },
      p: me ? pack(me) : null, h: M.host ? H : null, b: null, w: null,
    };
    if (M.host && live) {
      patch.b = {};
      for (const p of cast) if (p.local && p !== me) patch.b[p.seat] = pack(p);
      patch.w = game.world?.() ?? null;
    }
    n.set(patch);
  }

  // ---------- who is here, and who keeps the round ----------
  const inLobby = (id) => others().filter((q) => code(q.s.m?.id) === id);
  const mates = () => inLobby(M.id);
  function readHost(q) {
    const f = q?.s.h;
    if (!f || code(f.id) !== M.id || !contestById[f.g]) return null;
    return {
      id: M.id, g: f.g, n: whole(f.n, 0, 1e6), seed: whole(f.seed, 1, 2 ** 31), ph: f.ph === "go" ? "go" : "wait", at: num(f.at, 0, 1e14),
      who: Array.isArray(f.who) ? f.who.slice(0, SEATS).map(code).filter(Boolean) : [],
      opts: Array.isArray(f.opts) ? f.opts.filter((g) => contestById[g]).slice(0, 3) : null,
      z: Array.isArray(f.z) ? f.z.map((i) => whole(i, 0, 7)) : null, win: whole(f.win, -1, 1, -1),
    };
  }
  const elder = (a, b) => (a.t - b.t) || (a.id < b.id ? -1 : 1);
  function findHost() {
    const all = mates(), claims = all.filter((q) => code(q.s.h?.id) === M.id).map((q) => ({ id: q.id, t: num(q.s.m?.t, 0, 1e14), q })).sort(elder);
    const mine = { id: net()?.id ?? "", t: M.joined };
    if (M.host) {
      if (claims.length && elder(claims[0], mine) < 0) { M.host = false; M.hostId = claims[0].id; } // two keepers: the one there first stays
      return claims[0]?.q ?? null;
    }
    if (claims.length) { M.hostId = claims[0].id; M.lost = 0; return claims[0].q; }
    return null;
  }
  const hostNow = () => (M.host || !M.hostId ? Date.now() : net()?.clock(M.hostId) ?? Date.now());
  function takeOver() { // nobody keeps the round any more
    const mine = { id: net()?.id ?? "", t: M.joined };
    if (mates().map((q) => ({ id: q.id, t: num(q.s.m?.t, 0, 1e14) })).some((q) => elder(q, mine) < 0)) return;
    const gap = Date.now() - hostNow();
    M.host = true;
    if (H) { H = { ...H, at: H.at + gap }; if (H.ph === "wait") H.at = s.bots === false ? 0 : Date.now() + 6000; }
    else H = fresh(M.g ?? "lily");
    M.hostId = null;
  }
  const fresh = (g, n = 1, opts = null) => {
    const bots = s.bots !== false, company = (net()?.count ?? 1) > 1;
    const at = bots ? (opts ? (mates().length ? Date.now() + 18000 : 0) : Date.now() + (company ? 20000 : 9000)) : 0;
    return { id: M.id, g, n, seed: 1 + Math.floor(Math.random() * 2 ** 30), ph: "wait", at, who: [], opts, z: null, win: -1 };
  };
  function keep() { // the host's part, every frame
    const bots = s.bots !== false, all = mates();
    if (H.ph === "wait") {
      const ready = [M.ready === H.n, ...all.map((q) => whole(q.s.m?.r, 0, 1e6) === H.n)];
      const enough = bots || all.length >= 1; // with bots off, at least one other real person is needed
      if (enough && (ready.every(Boolean) || (H.at && Date.now() >= H.at))) {
        let g = H.g;
        if (H.opts) {
          const votes = [M.ready === H.n ? M.vote : -1, ...all.map((q) => (whole(q.s.m?.r, 0, 1e6) === H.n ? whole(q.s.m?.v, -1, 2, -1) : -1))], count = H.opts.map((_, i) => votes.filter((x) => x === i).length), top = Math.max(...count);
          const best = H.opts.filter((_, i) => count[i] === top);
          g = best[Math.floor(Math.random() * best.length)];
        }
        const people = [{ id: net()?.id ?? "me", t: M.joined }, ...all.map((q) => ({ id: q.id, t: num(q.s.m?.t, 0, 1e14) }))].sort(elder).slice(0, SEATS).map((q) => q.id);
        const locals = bots ? LOCALS.map((_, i) => `~${i}`).sort(() => Math.random() - 0.5).slice(0, SEATS - people.length) : [];
        H = { ...H, g, ph: "go", at: Date.now() + LEAD, who: [...people, ...locals], opts: null, z: null, seed: 1 + Math.floor(Math.random() * 2 ** 30) };
      }
    } else if (H.z && M.podiumAt) {
      const again = [M.again === H.n, ...all.map((q) => whole(q.s.m?.a, 0, 1e6) === H.n)], long = clock - M.podiumAt;
      if (again.every(Boolean) || (all.length && long > 15)) {
        const list = CONTESTS.map((c) => c.id).filter((id) => id !== H.g && !M.played.includes(id)), pool = list.length >= 2 ? list : CONTESTS.map((c) => c.id).filter((id) => id !== H.g);
        const mixed = pool.sort(() => Math.random() - 0.5);
        H = fresh(H.g, H.n + 1, [mixed[0], mixed[1], H.g]);
      }
    }
  }

  // ---------- from one part of a round to the next ----------
  function clearGame() {
    game?.end?.();
    game = null;
    ground.clear();
    ground.podium.visible = false;
    fx.clear();
    $("arpops").replaceChildren();
    for (const id of ["artray", "arquestion", "aract", "arteams", "arsplash"]) say(id, false);
    here = ground.stage;
    ui.labels([], camera);
  }
  function lounge() { // the empty ground while people gather
    const rug = carpet(9.5, 9.5, 42, (g, w) => {
      const m = w / 2;
      g.fillStyle = "rgba(255,250,232,.92)"; g.beginPath(); g.arc(m, m, m * 0.97, 0, 7); g.fill();
      g.lineWidth = w * 0.018; g.strokeStyle = "#ff8fb0"; g.beginPath(); g.arc(m, m, m * 0.9, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; g.fillStyle = COLOURS[i]; g.globalAlpha = 0.85; g.beginPath(); g.arc(m + Math.cos(a) * m * 0.68, m + Math.sin(a) * m * 0.68, m * 0.17, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.arc(m + Math.cos(a) * m * 0.68, m + Math.sin(a) * m * 0.68, m * 0.115, 0, 7); g.fill(); }
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - TAU / 4; g.fillStyle = "#ff9dba"; g.beginPath(); g.arc(m + Math.cos(a) * m * 0.17, m + Math.sin(a) * m * 0.17, m * 0.15, 0, 7); g.fill(); }
      g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(m, m, m * 0.12, 0, 7); g.fill();
    });
    ground.floor.add(rug);
  }
  const loungeView = { w: 11, d: 10.5, tilt: 40, bottom: () => (innerWidth > innerHeight ? 20 : 270), h: 1.9 };

  function toWait() {
    clearGame();
    lounge();
    M.ph = "wait";
    M.podiumAt = 0;
    M.shown = null;
    if (M.ready !== H.n) M.vote = -1;
    setCast([]);
    gather();
    sound.music(false);
    aim(loungeView, true);
    redraw();
    fitTo(here);
  }
  // Those waiting: figures come and go as people do.
  function gather() {
    const list = [{ key: "me", t: M.joined }, ...mates().map((q) => ({ key: q.id, t: num(q.s.m?.t, 0, 1e14), q }))].sort((a, b) => a.t - b.t);
    const keys = list.map((l) => l.key).join();
    if (keys === M.gathered && cast.length) return;
    const first = !M.gathered;
    M.gathered = keys;
    const next = list.slice(0, 16).map((l, i) => {
      const old = cast.find((p) => p.key === l.key);
      if (old) { old.seat = i % 8; return old; }
      const p = actor(l.key, l.q ? peerLook(l.q) : myLook()), a = (i / 8) * TAU + TAU / 16;
      p.seat = i % 8;
      Object.assign(p, { x: Math.cos(a) * 3.2, z: Math.sin(a) * 3.2, a: Math.atan2(Math.cos(a), Math.sin(a)) });
      if (!first || l.key !== "me") { fx.burst(p.x, 0.6, p.z, 14, 0.4); if (l.q) { sound.play("good"); ui.toast(`${p.name} vừa vào sân!`, 2.4); } }
      return p;
    });
    setCast(next);
  }

  function toGo() {
    clearGame();
    M.ph = "go";
    M.gathered = "";
    M.podiumAt = 0;
    M.ended = 0;
    M.paid = false;
    M.word = M.result = null;
    M.said = 99;
    M.again = -1;
    M.g = H.g;
    M.played = [...M.played.slice(-7), H.g];
    const info = contestById[H.g], mineId = net()?.id ?? "me";
    const list = H.who.map((key, seat) => {
      const mine = key === mineId || (key === "me" && !net()?.id), local = key.startsWith("~");
      const q = !mine && !local ? net()?.peer(key) : null;
      const n = LOCALS[whole(Number(key.slice(1)), 0, LOCALS.length - 1)];
      const p = mine ? actor("me", myLook()) : local ? actor(key, { ...n, real: false, local: false }) : actor(key, q ? peerLook(q) : { name: "Khách", who: -1, hue: 0.3, real: true, local: false });
      p.seat = seat;
      p.id = key;
      p.team = info.teams ? seat % 2 : -1;
      if (p.team >= 0) p.person.setHue(TEAMS[p.team].hue);
      return p;
    });
    M.real = list.filter((p) => p.real && p.key !== "me").length;
    A = {
      env, folk, ground, floor: ground.floor, decor: ground.decor, fx, camera, rules, picture, h, icon, race, seconds: info.seconds,
      players: list, me: list.find((p) => p.key === "me") ?? null, seed: H.seed, dice: dice(H.seed), num, whole, t: 0, left: info.seconds, running: false,
      get host() { return M.host; }, get watching() { return !A.me; },
      run, push, knock, bumped, toward, still, pop, big, redraw, sound: (n) => sound.play(n), music: (on) => sound.music(on), cheer: (k) => ground.crowd.cheer(k),
      name: tag, face, colours: COLOURS, teams: TEAMS,
      tray(children) { say("artray", !!children); if (children) $("artray").replaceChildren(...children); },
      question(children) { say("arquestion", !!children); if (children) $("arquestion").replaceChildren(...children); },
      button(b) { const key = b ? `${b.icon ?? ""}${b.label}` : ""; if (key === M.btn) return; M.btn = key; say("aract", !!b); if (b) $("aract").replaceChildren(h("i"), h("span", {}, b.label)); },
      charge(part) { $("aract").style.setProperty("--full", `${Math.round(clamp(part, 0, 1) * 100)}%`); },
      view(next, snap) { aim(next, snap); },
    };
    M.btn = null;
    game = GAMES[H.g](A);
    here = game.stage ?? ground.stage;
    setCast(list);
    list.forEach((p, i) => { game.seat(p, i, list.length); p.lastX = p.x; p.lastZ = p.z; if (p.person.root.scale.x === 1) p.person.root.scale.setScalar(game.size ?? SIZE); });
    A.button(A.me && info.button ? { label: info.button } : null);
    aim(game.view, true);
    splash(info);
    chipsShown = "";
    fitTo(here);
    say("arcard", false);
    redraw();
    ground.crowd.cheer(1.2);
  }
  function splash(info) {
    const mine = A.me && A.me.team >= 0 ? TEAMS[A.me.team] : null;
    $("arsplash").replaceChildren(...[
      icon(info.icon), h("h1", {}, info.name), h("p", {}, info.tip),
      mine ? (() => { const b = h("b", {}, `Bạn thuộc ${mine.name}`); b.style.background = mine.colour; return b; })() : null,
      h("div", { class: "lineup" }, ...cast.map((p) => { const el = h("div", {}, face(p), h("span", {}, tag(p)), h("small", {}, p.key === "me" ? "bạn" : p.real ? "người thật" : "🤖 máy")); el.firstChild.style.boxShadow = `0 0 0 3px ${p.team >= 0 ? TEAMS[p.team].colour : COLOURS[p.seat]}`; if (p.real) el.classList.add("real"); return el; })),
    ].filter(Boolean));
    say("arsplash", true);
  }

  // The order of the round: by points, or the winning side first.
  function standings() {
    if (game.rank) return game.rank();
    const pts = new Map(cast.map((p) => [p, game.score(p)]));
    if (cast.some((p) => p.team >= 0)) {
      const [a, b] = game.sides(), win = a === b ? H.seed % 2 : a > b ? 0 : 1;
      return [...cast].sort((x, y) => (y.team === win) - (x.team === win) || pts.get(y) - pts.get(x) || x.seat - y.seat);
    }
    return [...cast].sort((x, y) => pts.get(y) - pts.get(x) || x.seat - y.seat);
  }
  // Tells the server how this page saw the round end: a place for every seat.
  function witness(order) {
    if (!me || !net()?.shared) return;
    const places = [];
    order.forEach((p, i) => { places[p.seat] = placeOf(order, p, i); });
    M.places = places;
    net().say({ t: "o", id: M.id, n: M.n, o: places });
  }
  const placeOf = (order, p, at) => (p.team < 0 ? at + 1 : order[0].team === p.team ? (at === 0 ? 1 : 2) : 5);
  function finish(order) {
    witness(M.host ? order.map((i) => cast.find((p) => p.seat === i)) : standings());
    M.ended = clock;
    M.order = order.map((i) => cast.find((p) => p.seat === i)).filter(Boolean);
    for (const p of cast) if (!M.order.includes(p)) M.order.push(p);
    A.running = false;
    M.finalScores = new Map(cast.map((p) => [p, game.text ? game.text(p) : String(game.score(p))]));
    big(game.last ?? "Hết giờ!", true);
    sound.music(false);
    sound.play("win");
    ground.crowd.cheer(2.5);
    A.button(null);
    A.tray(null);
    A.question(null);
  }
  function toPodium() {
    M.podiumAt = clock;
    const scores = M.finalScores, order = M.order, id = H.g, mine = me;
    game.end?.();
    const keep = game;
    game = { ...keep, end: null, done: true };
    ground.clear();
    lounge();
    fx.clear();
    here = ground.stage;
    for (const p of cast) { drop(p.hold); p.body?.removeFromParent(); p.body = null; p.hidden = p.out = false; p.stun = 0; p.person.root.rotation.set(0, 0, 0); p.person.root.scale.setScalar(1.12); p.person.setHue(p.team >= 0 ? TEAMS[p.team].hue : p.hue); here.scene.add(p.person.root); }
    ground.podium.visible = true;
    const tops = ground.podium.userData.tops, at = ground.podium.position;
    order.forEach((p, i) => {
      if (i < 3) Object.assign(p, { x: at.x + tops[i][0], y: tops[i][1] + 0.04, z: at.z, a: Math.PI });
      else { const k = (i - 5) * 1.35; Object.assign(p, { x: k, y: 0, z: 0.3 + Math.abs(k) * 0.12, a: Math.PI + k * 0.12 }); }
      p.to = null;
      p.lastX = p.x; p.lastZ = p.z;
    });
    aim({ w: 6.6, d: 2.2, z: -1.2, tilt: 16, h: 3.1, top: () => (innerWidth > innerHeight ? 44 : 96), bottom: () => (innerWidth > innerHeight ? 20 : innerHeight * 0.45), side: 0.36 }, true);
    fitTo(here);
    redraw();
    say("arteams", false);
    let paid = null;
    if (mine && !M.paid) {
      M.paid = true;
      const at = order.indexOf(mine), team = mine.team >= 0, won = team ? order[0].team === mine.team : at === 0;
      paid = rules.finishContest({ id, place: placeOf(order, mine, at), real: M.real, won });
      if (M.word) Object.assign(paid, M.word);
      if (won) sound.play("rare");
    }
    M.result = { id, scores, order, paid };
    card(resultCard());
    for (let i = 0; i < 5; i++) setTimeout(() => M?.podiumAt && fx.firework((Math.random() - 0.5) * 6, 4.2 + Math.random() * 1.6, -5, [0xff5a7d, 0xffc52e, 0x55c8ff, 0x9dff70, 0xc79bff][i]), 250 + i * 420);
  }

  // The server has written the points down.
  function paidBy(m) {
    if (!M || m.id !== M.id || m.n !== M.n) return;
    const word = { pts: whole(m.pts, 0, 99), place: whole(m.table?.place, 0, 1e6), of: whole(m.table?.of, 0, 1e6) };
    if (!M.result?.paid || !M.podiumAt) { M.word = word; return; }
    Object.assign(M.result.paid, word);
    card(resultCard());
  }

  // ---------- cards ----------
  function card(children) {
    $("arcard").replaceChildren(...children.filter(Boolean));
    say("arcard", true);
  }
  function resultCard() {
    const { scores, order, paid } = M.result, team = order[0].team >= 0, at = me ? order.indexOf(me) : -1;
    const won = me && (team ? order[0].team === me.team : at === 0);
    return [
      h("h2", {}, !me ? `${tag(order[0])} thắng!` : team ? (won ? `${TEAMS[me.team].name} thắng! 🏆` : `${TEAMS[1 - me.team].name} thắng`) : at === 0 ? "Bạn về nhất! 🏆" : `Bạn hạng ${at + 1}/${order.length}`),
      h("div", { class: "ranks" }, ...order.map((p, i) => {
        const el = h("div", { class: `${p === me ? "me" : ""} ${p.real ? "real" : ""}` }, h("b", {}, String(i + 1)), face(p), h("span", {}, tag(p), h("small", {}, p === me ? "" : p.real ? "người thật" : "🤖 máy")), h("i", {}, scores.get(p) ?? ""));
        if (team) el.style.borderLeft = `4px solid ${TEAMS[p.team].colour}`;
        return el;
      })),
      paid ? h("p", { class: "prize" }, `+ ${paid.got}`) : null,
      paid ? h("p", { class: "small" }, `${paid.pts === null ? "Đang ghi điểm lên bảng chung…" : `+${paid.pts} điểm tuần · hạng ${paid.place}/${paid.of} ${s.arena.shared ? "bảng chung" : `bảng ${RANKS[s.arena.rank].name}`}`}${paid.lent ? "" : paid.left ? ` · thắng thêm ${paid.left} trận để trồng thử Hoa Ngọc` : ""}`) : null,
      h("div", { class: "row" }, go("Thoát", quit, "plain"), M.again === M.n ? h("span", { class: "waitword" }, "Chờ mọi người…") : go("Đấu tiếp", () => { M.again = M.n; sendWait = 0; if (M.podiumAt) card(resultCard()); }, "pink")),
    ];
  }
  function waitCard() {
    const bots = s.bots !== false, list = cast.slice(0, 8), rest = bots ? Math.max(0, SEATS - list.length) : 0, info = contestById[H.g], ready = M.ready === H.n, real = list.length, enough = bots || real > 1;
    const left = H.at ? Math.max(0, Math.ceil((H.at - hostNow()) / 1000)) : null;
    const key = JSON.stringify([H.n, H.g, H.opts, ready, M.vote, list.map((p) => p.key), left, bots, mates().map((q) => [q.s.m?.r, q.s.m?.v])]);
    if (key === M.shown) return;
    M.shown = key;
    const votes = (i) => [M.ready === H.n && M.vote === i ? me : null, ...mates().filter((q) => whole(q.s.m?.r, 0, 1e6) === H.n && whole(q.s.m?.v, -1, 2, -1) === i).map((q) => cast.find((p) => p.key === q.id))].filter(Boolean);
    const vote = (i) => { M.ready = H.n; M.vote = i; sendWait = 0; sound.play("tick"); };
    card([
      h("div", { class: "seats" }, ...list.map((p) => { const el = h("div", { class: "real" }, face(p), h("small", {}, tag(p))); el.firstChild.style.boxShadow = `0 0 0 3px ${p.colour}`; return el; }), ...(bots ? Array.from({ length: rest }, () => h("div", {}, h("i", {}, "+"), h("small", {}, "máy"))) : [])),
      ...(H.opts ? [h("p", { class: "small" }, "Trận sau chơi gì? Chạm để chọn"), h("div", { class: "grid" }, ...H.opts.map((g, i) => h("button", { class: `tile ${ready && M.vote === i ? "on" : ""}`, onclick: () => vote(i) }, icon(contestById[g].icon), contestById[g].name, h("div", { class: "votes" }, ...votes(i).map(face)))))]
        : [h("div", { class: "waithead" }, icon(info.icon), h("div", {}, h("b", {}, info.name), h("small", {}, info.tip)))]),
      h("p", { class: "small" }, bots ? `${real > 1 ? `${real} người thật` : "Ai đang mở game cũng vào chung được"} · ${left === null ? "bắt đầu khi bạn chọn" : `bắt đầu sau ${left}s`}` : `${real} người thật${real > 1 ? "" : " · cần thêm 1 người"} · chỉ người thật`),
      h("div", { class: "row" }, go("Thoát", quit, "plain"), H.opts ? null : !enough ? h("span", { class: "waitword" }, "Chờ thêm người thật") : ready ? h("span", { class: "waitword" }, real > 1 ? "Chờ mọi người…" : "Vào sân!") : go("Bắt đầu", () => { M.ready = H.n; sendWait = 0; }, "pink")),
    ]);
  }

  // ---------- live points ----------
  let chipsShown = "", chipWait = 0;
  function chips(dt) {
    if ((chipWait -= dt) > 0) return;
    chipWait = 0.2;
    const order = standings(), rows = order.map((p) => [p, game.text ? game.text(p) : String(game.score(p))]);
    const key = rows.map(([p, t]) => `${p.key}${t}${p.out ? 1 : 0}`).join("|");
    if (key !== chipsShown) {
      chipsShown = key;
      const box = $("archips");
      rows.forEach(([p, text], i) => {
        let el = p.chip;
        if (!el || el.round !== M.n) {
          el = p.chip = h("div", { class: `${p === me ? "me" : ""} ${p.real ? "real" : ""}` }, face(p), h("b"), h("small", {}, p === me ? "Bạn" : p.name.split(" ").slice(-2).join(" ")));
          el.round = M.n;
          el.firstChild.style.boxShadow = `0 0 0 2.5px ${p.colour}`;
        }
        el.children[1].textContent = text;
        el.classList.toggle("out", p.out);
        el.style.order = i;
        if (el.parentNode !== box) box.append(el);
      });
      for (const el of [...box.children]) if (!cast.some((p) => p.chip === el)) el.remove();
    }
    if (game.sides && cast[0]?.team >= 0) {
      const [a, b] = game.sides(), all = a + b || 1, bar = $("arteams");
      if (!bar.children.length || bar.round !== M.n) { bar.round = M.n; bar.replaceChildren(h("b"), h("i"), h("b")); bar.children[0].style.background = TEAMS[0].colour; bar.children[2].style.background = TEAMS[1].colour; }
      bar.children[0].style.flexGrow = 1 + (a / all) * 3;
      bar.children[2].style.flexGrow = 1 + (b / all) * 3;
      const [ta, tb] = game.sideText ? game.sideText() : [a, b];
      bar.children[0].textContent = `Hồng ${ta}`;
      bar.children[2].textContent = `${tb} Xanh`;
      say("arteams", true);
    }
  }
  // Names over heads, and what people say.
  function tags() {
    const out = [];
    for (const p of cast) {
      if (p.hidden && p !== me && !(game && me && p.team === me.team)) continue;
      const talk = p.sayFor > 0 ? p.said : "";
      const plain = M.podiumAt || M.ph === "wait";
      const few = !talk && !plain && game?.names === "real", star = !plain && game?.star?.(p);
      if (few && !p.real) continue; // where it is crowded, only the names of real people
      out.push({ key: `a-${p.key}`, name: `${star ? "👑 " : ""}${p === me ? "Bạn" : p.real ? p.name : `🤖 ${p.name}`}`, look: `arena ${star ? "star" : ""} ${p === me ? "me" : p.real ? "real" : "local"} ${p.out ? "out" : ""}`, bubble: talk, range: 200, at: v3.clone().set(p.person.root.position.x, p.person.root.position.y + 1.78 * p.person.root.scale.x, p.person.root.position.z) });
    }
    ui.labels(out, camera);
  }

  // ---------- the camera ----------
  const goal = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 34, off: 0, side: 0 }, now3 = { off: 0, side: 0 };
  let view = null, turned = 0;
  const px = (v, or) => (typeof v === "function" ? v() : v ?? or);
  const eye = new THREE.PerspectiveCamera();
  // Stands back until the whole ground fits between the points above and the thumbs below.
  function aim(next, snap = false) {
    view = next;
    if (!view) return;
    const W = innerWidth, Hh = Math.max(1, innerHeight), wide = W > Hh, aspect = W / Hh;
    if (view.wall) { // seen from the front, like a picture on a wall
      const top = px(view.top, wide ? 58 : 132), bottom = px(view.bottom, wide ? 10 : 30), tan = Math.tan(THREE.MathUtils.degToRad(15)), { w, h: tall, y = tall / 2 } = view.wall;
      const dist = Math.max(tall / 2 / (tan * ((Hh - top - bottom) / Hh)), w / 2 / (tan * aspect * 0.97));
      goal.pos.set(0, y + dist * 0.02, dist);
      eye.position.copy(goal.pos);
      eye.lookAt(0, y, 0);
      goal.quat.copy(eye.quaternion);
      Object.assign(goal, { fov: 30, off: (bottom - top) / 2, side: 0 });
      turned = 0;
      if (snap) follow(1);
      return;
    }
    if (view.eye) { goal.fov = view.fov ?? 55; goal.off = 0; goal.side = 0; turned = 0; if (snap) follow(1); return; }
    const top = px(view.top, wide ? 58 : 132), bottom = px(view.bottom, wide ? 10 : 34), side = wide ? view.side ?? 0 : 0;
    turned = wide && view.d > view.w * 1.15 && !view.straight ? Math.PI / 2 : 0;
    const tilt = THREE.MathUtils.degToRad(view.tilt ?? 54), fov = view.fov ?? 32, tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const f = new THREE.Vector3(-Math.sin(turned) * Math.cos(tilt), -Math.sin(tilt), -Math.cos(turned) * Math.cos(tilt)), r = new THREE.Vector3(Math.cos(turned), 0, -Math.sin(turned)), u = new THREE.Vector3().crossVectors(r, f);
    const mid = new THREE.Vector3(view.x ?? 0, 0, view.z ?? 0), room = (Hh - top - bottom) / Hh, half = (1 - side) * 0.965, p = new THREE.Vector3();
    let lo = 3, hi = 120, low = 0, high = 0;
    for (let i = 0; i < 26; i++) {
      const dist = (lo + hi) / 2;
      let fits = true;
      low = 9; high = -9;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, view.h ?? 1.5]) {
        p.set(mid.x + (sx * view.w) / 2, y, mid.z + (sz * view.d) / 2).sub(mid).addScaledVector(f, dist);
        const deep = p.dot(f), nx = p.dot(r) / (deep * tan * aspect), ny = p.dot(u) / (deep * tan);
        if (deep < 0.5 || Math.abs(nx) > half) fits = false;
        low = Math.min(low, ny); high = Math.max(high, ny);
      }
      if ((high - low) / 2 > room) fits = false;
      if (fits) hi = dist; else lo = dist;
    }
    goal.pos.copy(mid).addScaledVector(f, -hi);
    eye.position.copy(goal.pos);
    eye.up.set(0, 1, 0);
    eye.lookAt(mid);
    goal.quat.copy(eye.quaternion);
    goal.fov = fov;
    goal.off = ((1 - (low + high) / 2) / 2) * Hh - (top + Hh - bottom) / 2;
    goal.side = (side / 2) * W;
    if (snap) follow(1);
  }
  function follow(k) {
    if (view?.eye) view.eye(goal, eye, k >= 1);
    camera.position.lerp(goal.pos, k);
    camera.quaternion.slerp(goal.quat, k);
    camera.fov += (goal.fov - camera.fov) * k;
    now3.off += (goal.off - now3.off) * k;
    now3.side += (goal.side - now3.side) * k;
    const W = innerWidth, Hh = Math.max(1, innerHeight);
    camera.aspect = W / Hh;
    camera.setViewOffset(W, Hh, now3.side, now3.off, W, Hh);
    camera.updateMatrixWorld(true);
  }
  function fitTo(stage) {
    show(stage.scene, camera, stage);
    stage.scene.fog.near = 40;
    stage.scene.fog.far = 170;
  }

  // ---------- fingers and keys ----------
  const stick = { id: null, x: 0, y: 0, sx: 0, sy: 0 }, keys = new Set();
  let pressed = false;
  function showStick() {
    const el = $("arstick");
    el.classList.toggle("on", stick.id !== null);
    if (stick.id !== null) { el.style.left = `${stick.sx}px`; el.style.top = `${stick.sy}px`; el.firstChild.style.transform = `translate(${stick.x * 30}px, ${stick.y * 30}px)`; }
    else { el.style.left = el.style.top = ""; el.firstChild.style.transform = ""; }
  }
  function input() {
    let x = stick.x, y = stick.y;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) y -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) y += 1;
    if (auto) ({ x, y } = auto);
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    // up on the screen is away from the camera
    const c = Math.cos(turned), n = Math.sin(turned), act = pressed;
    pressed = false;
    return { x: x * c + y * n, z: y * c - x * n, sx: x, sy: y, act };
  }
  let auto = null;
  const press = () => { pressed = true; };
  $("aract").addEventListener("pointerdown", (e) => { e.preventDefault(); press(); });
  $("arquit").append(icon("close"));
  $("arquit").addEventListener("click", quit);
  for (const [key, emoji] of Object.entries(EMOTES))
    $("aremotes").append(h("button", { onclick: () => { $("aremotes").classList.add("hidden"); says = key; saysCount = (saysCount + 1) % 1e6; talk(me, emoji); sendWait = 0; if (!me) ui.toast(`Bạn: ${emoji}`, 1.5); } }, emoji));
  $("aremote").addEventListener("click", () => $("aremotes").classList.toggle("hidden"));
  function talk(p, text) { if (p) { p.said = text; p.sayFor = 2.6; } }

  // ---------- coming and going ----------
  const rest = () => ({ id: Math.random().toString(36).slice(2, 10), joined: Date.now(), host: false, hostId: null, lost: 0, ph: "", n: 0, g: null, ready: 0, vote: -1, again: -1, podiumAt: 0, ended: 0, played: [], real: 0, gathered: "" });
  // Rounds other people are in now.
  function lobbies() {
    const told = net()?.rounds;
    if (told) return told.filter((r) => contestById[r.h.g]).map((r) => ({ id: r.id, people: whole(r.people, 1, 99, 1), g: r.h.g, ph: r.h.ph === "go" ? "go" : "wait" }));
    const by = new Map();
    for (const q of others()) {
      const id = code(q.s.m?.id);
      if (!id) continue;
      const l = by.get(id) ?? { id, people: 0, g: null, ph: "wait" };
      l.people += 1;
      if (q.s.h && contestById[q.s.h.g]) { l.g = q.s.h.g; l.ph = q.s.h.ph === "go" ? "go" : "wait"; }
      by.set(id, l);
    }
    return [...by.values()].filter((l) => l.g);
  }
  async function open(id, lobby = null) {
    if (M) return;
    const joinable = lobbies().filter((l) => l.g === id), into = lobby ?? joinable.find((l) => l.ph === "wait")?.id ?? null;
    await curtain(into ? "Vào sân cùng mọi người…" : `${contestById[id].name}…`, () => {
      ground ??= buildGround(env);
      here = ground.stage;
      M = rest();
      M.g = id;
      if (into) M.id = into;
      else { M.host = true; H = fresh(id); }
      M.met = 0;
      document.body.classList.add("contest");
      say("contest", true);
      says = null;
      camera.fov = 34;
      if (into) { H = readHost(findHost()) ?? readHost({ s: net()?.rounds?.find((r) => r.id === into) ?? {} }) ?? { ...fresh(id), at: s.bots === false ? 0 : Date.now() + 9000 }; }
      M.n = H.n;
      H.ph === "go" ? watch() : toWait();
      follow(1);
      sendWait = 0;
      send(1);
    });
  }
  function watch() { // a round is on already: look on until the next
    toGo();
    M.seenN = H.n;
    M.seenPh = H.ph;
    ui.toast("Trận đang diễn ra. Bạn xem trước, trận sau vào thi!", 3.5);
  }
  async function quit() {
    if (!M) return;
    sound.music(false);
    await curtain("Về vườn…", () => {
      net()?.set({ m: null, h: null, p: null, b: null, w: null, area: null });
      clearGame();
      setCast([]);
      ui.labels([], camera);
      M = H = null;
      say("arcard", false);
      say("contest", false);
      $("archips").replaceChildren();
      $("arbig").textContent = "";
      document.body.classList.remove("contest");
      stick.id = null; stick.x = stick.y = 0; showStick();
      camera.clearViewOffset();
      leave();
    });
  }

  // ---------- every frame ----------
  function update(dt) {
    clock += dt;
    const now = performance.now();
    if (M.awake && now - M.awake > 4000 && mates().length) { M.joined = Date.now(); M.host = false; M.hostId = null; } // back after a pause: the round went on without us
    M.awake = now;
    // 1. what the others say about the round
    const hq = findHost();
    if (!M.host) {
      const said = readHost(hq);
      if (said) H = said;
      else if ((M.lost += dt) > 1.6) takeOver();
    }
    if (M.host) keep();
    const phase = `${H.n}${H.ph}${H.ph === "go" ? H.at : ""}`;
    if (M.host ? phase !== M.phase : H.n !== M.seenN || H.ph !== M.seenPh) {
      M.n = H.n;
      if (H.ph === "go") { const inIt = !net()?.id || H.who.includes(net().id) || (M.host && H.who.includes("me")); toGo(); if (!inIt) ui.toast("Sân đủ người rồi. Bạn xem trận này nhé!", 3); }
      else toWait();
    }
    M.phase = phase;
    M.seenN = H.n;
    M.seenPh = H.ph;
    if ((M.met -= dt) <= 0) { M.met = 3; for (const q of others()) greetPeer(q); }

    // 2. what they do
    const go_ = M.ph === "go" && game && !game.done;
    if (M.ph === "wait") gather();
    const inp = input();
    for (const p of cast) {
      const q = p.key !== "me" && !p.key.startsWith("~") ? net()?.peer(p.key) : null;
      if (q) {
        if (q.s.e && q.s.n !== p.emoted) { if (p.emoted !== undefined && EMOTES[q.s.e]) talk(p, EMOTES[q.s.e]); }
        p.emoted = q.s.n;
      }
      if (p.sayFor > 0) p.sayFor -= dt;
      if (p === me || M.podiumAt) continue;
      const present = q && code(q.s.m?.id) === M.id && whole(q.s.m?.n, 0, 1e6) === M.n;
      if (M.ph === "wait") { p.local = false; if (q) unpack(p, q.s.p); }
      else if (present) { p.local = false; p.away = 0; unpack(p, q.s.p); }
      else if (p.key.startsWith("~") || (p.away = (p.away ?? 0) + dt) > 2.5) { // a neighbour, or somebody who left: the host plays on for them
        p.local = M.host;
        if (!M.host) unpack(p, hq?.s.b?.[p.seat]);
      }
    }
    // 3. the round itself
    if (go_) {
      const t = (hostNow() - H.at) / 1000;
      A.t = Math.max(0, t);
      A.left = clamp(A.seconds - A.t, 0, A.seconds);
      if (t < 0) {
        const n = Math.ceil(-t);
        if (n !== M.said) {
          M.said = n;
          if (n <= 3) { say("arsplash", false); big(String(n)); sound.play("tick"); }
        }
      } else {
        if (M.said !== 0) { M.said = 0; say("arsplash", false); big("Bắt đầu!", true); sound.play("go"); sound.music(true); game.begin?.(); A.running = true; }
        if (!M.ended && H.z) finish(H.z);
        if (A.running && M.host) {
          if (A.t >= A.seconds || game.over?.()) { const order = standings(); H = { ...H, z: order.map((p) => p.seat), win: order[0].team }; finish(H.z); }
        } else if (A.running && A.t > A.seconds + 3) finish(standings().map((p) => p.seat)); // the host fell silent at the very end
      }
      if (!M.host && hq?.s.w && whole(hq.s.m?.n, 0, 1e6) === M.n && hq.s.w !== M.world) { M.world = hq.s.w; game.take?.(hq.s.w); }
      for (const p of cast) if (p.local) game.step(p, !A.running ? still : p === me ? inp : p.out ? still : game.think(p, dt), dt);
      game.tick?.(dt, inp);
      if (M.ended && clock - M.ended > (game.linger ?? 1.9)) toPodium();
    } else if (M.ph === "wait") {
      if (me) { run(me, inp, dt, { jump: 6.2 }); push(me); }
      waitCard();
    } else if (M.podiumAt) {
      const won = M.order;
      won.forEach((p, i) => { p.leap = i < 3 ? Math.max(0, Math.sin(clock * (7 - i) + i)) * (0.34 - i * 0.08) : Math.max(0, Math.sin(clock * 5 + i * 1.7)) * 0.08; });
      if (M.host && !M.lastWait) M.lastWait = 0;
    }
    if (!M) return;
    for (const p of cast) {
      if (!p.local && p !== me && !M.podiumAt) glide(p, dt);
      const r = p.person.root, leap = M.podiumAt ? p.leap ?? 0 : 0, walked = M.podiumAt ? 0 : Math.hypot(p.x - p.lastX, p.z - p.lastZ);
      p.lastX = p.x; p.lastZ = p.z;
      r.position.set(p.x, p.y + leap, p.z);
      r.rotation.y = p.a;
      r.visible = !p.hidden && !(p.out && !M.podiumAt && game?.gone !== false);
      if (!p.styled) { r.rotation.z = p.stun > 0 ? Math.sin(clock * 22) * 0.22 : 0; r.rotation.x = p.rush > 0 ? -0.28 : 0; }
      p.person.step(dt, Math.min(walked, 0.4));
      if (p.person.spot) p.person.spot.position.y = (0.062 - p.y - leap + (game?.floorAt?.(p) ?? 0) * (M.podiumAt ? 0 : 1)) / r.scale.x;
      p.ring.position.y = (p.person.spot?.position.y ?? 0.062) + 0.012;
      p.ring.visible = !p.styled || p.ringOn !== false;
      if (p.arrow) { p.arrow.position.y = 2.36 + Math.sin(clock * 5) * 0.08; p.arrow.rotation.y = clock * 2; p.arrow.visible = !M.podiumAt; }
    }
    // 4. the picture
    follow(1 - Math.exp(-(view?.quick ?? 5) * dt));
    fx.update(dt);
    const live = M.ph === "go" && !M.podiumAt;
    say("archips", live);
    for (const m of ground.plate) m.visible = !live; // it would stand behind the faces of the players
    say("artime", live);
    if (live && A) {
      const left = String(Math.ceil(A.left));
      word("artime", left);
      $("artime").classList.toggle("last", A.running && A.left < 10);
      chips(dt);
    }
    const people = cast.filter((p) => p.real).length, near = net()?.count ?? 1, bots = s.bots !== false;
    word("arreal", M.ph === "go" ? me ? (bots ? `${people} người thật · ${cast.length - people} máy` : `${people} người thật`) : `Đang xem · ${people} người thật` : `${near} người đang mở game`);
    $("arreal").classList.toggle("many", people > 1);
    tags();
    showStick();
    send(dt);
  }
  function greetPeer(q) {
    const key = code(q.s.u), r = q.s.r;
    if (key && !q.mine && Array.isArray(r)) rules.meet(key, { nick: [whole(q.s.nick?.[0], 0, 99), whole(q.s.nick?.[1], 0, 99)], hue: num(q.s.hue, 0, 1), pts: whole(r[0], 0, 1e5), season: whole(r[1], 0, 1e6), week: whole(r[2], 0, 1e5) });
  }

  return {
    open, quit, update, lobbies, greetPeer, face, paidBy,
    look: () => ({ scene: here.scene, camera }),
    get on() { return M !== null; },
    get stage() { return here; },
    camera,
    resize() { if (M && view) aim(view, true); },
    down(x, y, id) { $("aremotes").classList.add("hidden"); if (stick.id !== null) return game?.tap?.(x, y); Object.assign(stick, { id, sx: x, sy: y, x: 0, y: 0 }); },
    move(x, y, id) { if (id !== stick.id) return; const dx = (x - stick.sx) / 46, dy = (y - stick.sy) / 46, l = Math.max(1, Math.hypot(dx, dy)); stick.x = dx / l; stick.y = dy / l; },
    up(x, y, id) { if (id !== stick.id) return; stick.id = null; stick.x = stick.y = 0; },
    key(k, on) { if (on) { if (k === "Space" && !keys.has(k)) press(); if (k === "Escape") return quit(); keys.add(k); } else keys.delete(k); },
    calm() { keys.clear(); },
    // for the automated test only
    probe: () => M && ({ id: M.id, word: M.places, host: M.host, ph: M.ph, n: M.n, g: H?.g, t: A?.t ?? 0, running: !!A?.running, ended: !!M.ended, podium: !!M.podiumAt, watching: !me, me: me && { x: me.x, y: me.y, z: me.z, out: me.out, d: me.d, seat: me.seat },
      cast: cast.map((p) => ({ key: p.key, name: p.name, real: p.real, local: p.local, x: two(p.x), y: two(p.y), z: two(p.z), out: p.out, team: p.team, score: game && !game.done && M.ph === "go" ? game.score(p) : null })), order: M.order?.map((p) => p.seat), z: H?.z, opts: H?.opts, paid: M.result?.paid }),
    drive: (x, y) => { auto = x === null ? null : { x, y }; }, press, game: () => game, ctx: () => A,
    ready: (i = -1) => { M.ready = H.n; M.vote = i; }, again: () => { M.again = M.n; },
    skip: () => { if (M?.host && H?.ph === "go" && H.at > Date.now() + 700) { H = { ...H, at: Date.now() + 700 }; M.phase = `${H.n}${H.ph}${H.at}`; } },
    hurry: (left) => { if (M?.host && H?.ph === "go") { H = { ...H, at: Date.now() - (A.seconds - left) * 1000 }; M.phase = `${H.n}${H.ph}${H.at}`; } },
  };
}
