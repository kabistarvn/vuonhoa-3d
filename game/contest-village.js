// Contests the whole village takes part in together: the giant caterpillar, and the walk from
// garden to garden.
import * as THREE from "three";
import { dice, clamp, lerp, smoothstep, TAU, V, merge, keep, shared, solid, ball, box, tube, cone, hoop, bigFlower, paint, timber, mesh, carpet, sign, paintColor, cloth } from "./forms.js";
import { plankUV } from "./grounds.js";
import { splashes, balls, balloonShape, balloonSkin, flock, voting } from "./contest-kit.js";
import { DECOR, LANDS, BEAUTY, decorById, CROSSES } from "./catalog.js";
import { KINDS, EVERY } from "./rules.js";
import { BEDS } from "./areas.js";

const o = new THREE.Object3D(), tone = new THREE.Color();
const planks = (w, h, d, x, y, z, along = "x", k = 1) => paintColor(plankUV(new THREE.BoxGeometry(w, h, d), along, 1.4).translate(x, y, z), new THREE.Color().setScalar(k));
const r1 = (v) => Math.round(v * 10) / 10;

// ---------------------------------------------------------------- 15. the giant caterpillar
function boss(A) {
  const FULL = 330, N = 9, GAP = 0.4, splash = splashes(A);
  A.floor.add(carpet(13.2, 17.6, 40, (g, w, h, px) => {
    cloth(g, 2, 2, w - 4, h - 4, px, { fill: "#ffd3a1", edge: "#e8784c", check: "rgba(255,255,255,.22)" });
    for (let i = 0; i < 46; i++) { const x = Math.random() * w, y = Math.random() * h, r = px * (0.16 + Math.random() * 0.3); g.fillStyle = "rgba(126,186,74,.35)"; g.beginPath(); g.ellipse(x, y, r * 1.7, r, Math.random() * 3, 0, 7); g.fill(); }
  }));
  // tubs in the four corners
  const tubs = [[-5.2, 7.3], [5.2, 7.3], [-5.2, -7.3], [5.2, -7.3]], bits = [], wood = [];
  for (const [x, z] of tubs) { wood.push(paintColor(plankUV(new THREE.CylinderGeometry(0.85, 0.75, 0.55, 22).translate(x, 0.28, z), "y", 1.4), 0xffffff)); bits.push(hoop(0.85, 0.05, x, 0.5, z, 0xffd23f), hoop(0.8, 0.04, x, 0.14, z, 0xffd23f), solid(new THREE.CylinderGeometry(0.77, 0.77, 0.03, 26), 0x4cc4f5, x, 0.53, z)); }
  A.floor.add(mesh(merge(bits), paint(A.env)), mesh(merge(wood), timber(A.env)));
  const floats = new THREE.InstancedMesh(balloonShape(), balloonSkin(), 16);
  floats.frustumCulled = false;
  A.floor.add(floats);
  // he walks the same way on every screen
  const ph = A.dice.span(0, 6), turnBack = A.dice() < 0.5 ? 1 : -1;
  const path = (t) => ({ x: Math.sin(t * 0.52 * turnBack + ph) * 3.5 + Math.sin(t * 1.1 + ph * 2) * 0.6, z: Math.cos(t * 0.37 + ph) * 4.3 });
  const hue = [0x53b52c, 0x86cf34];
  const skin = shared("boss-skin", () => { const m = paint(A.env).clone(); m.roughness = 0.42; m.emissive = new THREE.Color(0, 0, 0); return m; });
  const body = Array.from({ length: N }, (_, i) => {
    const r = i === 0 ? 1.32 : 1.06 - i * 0.055, c = hue[i % 2];
    const parts = i === 0
      ? [ball(1, 0, 0, 0, 0x94da3e, 0.95, 26), ball(0.3, -0.36, 0.26, 0.82, 0xffffff, 1.15, 18), ball(0.3, 0.36, 0.26, 0.82, 0xffffff, 1.15, 18), ball(0.17, -0.31, 0.26, 1.04, 0x2a1a14, 1.2, 14), ball(0.17, 0.31, 0.26, 1.04, 0x2a1a14, 1.2, 14), ball(0.055, -0.26, 0.35, 1.18, 0xffffff, 1, 8), ball(0.055, 0.36, 0.35, 1.18, 0xffffff, 1, 8), ball(0.17, -0.66, -0.12, 0.72, 0xff8fa8, 0.7, 12), ball(0.17, 0.66, -0.12, 0.72, 0xff8fa8, 0.7, 12), solid(new THREE.TorusGeometry(0.24, 0.05, 8, 20, Math.PI).rotateZ(Math.PI).rotateX(0.15), 0x7a3a24, 0, -0.16, 0.95),
        ...[-1, 1].flatMap((s) => [solid(new THREE.CylinderGeometry(0.045, 0.06, 0.75, 8).rotateZ(-s * 0.42), 0x6a4a20, s * 0.42, 1.12, 0.05), ball(0.16, s * 0.58, 1.5, 0.05, 0xff6f91, 1, 12)]), hoop(0.42, 0.09, 0, 0.93, 0, 0xffc52e), ...Array.from({ length: 6 }, (_, k) => cone(0.1, 0.32, Math.cos((k / 6) * TAU) * 0.42, 1.1, Math.sin((k / 6) * TAU) * 0.42, 0xffd23f, 6))]
      : [ball(1, 0, 0, 0, c, 0.92, 22), ...[-1, 1].flatMap((s) => [ball(0.2, s * 0.62, -0.78, 0.1, 0xf0a840, 0.8, 10), ball(0.16, s * 0.78, 0.35, 0.1, i % 2 ? 0xffe27a : 0xff9dbd, 1, 10)]), ball(0.2, 0, 0.88, 0, i % 2 ? 0xff9dbd : 0xffe27a, 1, 10), ...(i === N - 1 ? [cone(0.16, 0.5, 0, 0.35, -0.95, 0xff6f91, 10)] : [])];
    const m = mesh(keep(`boss-${i}`, () => merge(parts)), skin);
    m.scale.setScalar(r);
    A.floor.add(m);
    return { m, r, x: 0, z: 0, hit: 0 };
  });
  const place = (t) => body.map((s, i) => path(t - i * GAP));
  const hurt = () => A.players.reduce((n, p) => n + A.whole(p.d.n, 0, 9999), 0), left = () => Math.max(0, FULL - hurt());
  // what he does: berries fall where the red rings are, or a gust of leaves runs along a red lane
  const deeds = [];
  for (let t = 5, i = 0; t < 82; t += Math.max(2.6, 4.6 - i * 0.12), i++) {
    if (i % 3 === 2) deeds.push({ kind: "lane", t, across: A.dice() < 0.5, at: A.dice.span(-1, 1), long: 1.5 });
    else deeds.push({ kind: "rain", t, spots: Array.from({ length: 5 + Math.min(5, i) }, () => ({ x: A.dice.span(-5.7, 5.7), z: A.dice.span(-7.6, 7.6) })), long: 1.35 });
  }
  const redRing = () => { const m = new THREE.Mesh(keep("boss-ring", () => { const a = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2); return a; }), new THREE.MeshBasicMaterial({ color: 0xff3b4f, transparent: true, opacity: 0.4, depthWrite: false })); m.userData.own = true; m.visible = false; A.floor.add(m); return m; };
  const rings = Array.from({ length: 11 }, redRing), berries = Array.from({ length: 11 }, () => { const m = mesh(keep("boss-berry", () => merge([ball(0.42, 0, 0, 0, 0xe8354f, 0.95, 16), cone(0.16, 0.16, 0, 0.42, 0, 0x4f9a35, 6), ...Array.from({ length: 10 }, (_, k) => ball(0.035, Math.cos(k * 2.4) * 0.39, -0.2 + (k % 4) * 0.13, Math.sin(k * 2.4) * 0.39, 0xffe9a0, 1, 5))])), paint(A.env)); m.visible = false; A.floor.add(m); return m; });
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b4f, transparent: true, opacity: 0.35, depthWrite: false }));
  lane.userData.own = true;
  lane.position.y = 0.05;
  A.floor.add(lane);
  const has = (p) => A.whole(p.d.b, 0, 3);
  const shots = balls(A, { splash, shape: balloonShape(), skin: balloonSkin(), reach: 1.0, high: 2.0, mark: false, land(b, x, z) {
    let best = -1, far = 9;
    body.forEach((s, i) => { const d = Math.hypot(s.x - x, s.z - z) - s.r; if (d < far) { far = d; best = i; } });
    if (far > 0.5) return;
    body[best].hit = 1;
    if (b.p.local && !fallen) { const n = best === 0 ? 2 : 1; b.p.d.n = A.whole(b.p.d.n, 0, 9999) + n; if (b.p === A.me) { A.sound(n > 1 ? "good" : "pop"); A.pop(n > 1 ? "Trúng đầu! +2" : "+1", { x, y: 0.6, z }, "gold"); } }
  } });
  const smack = (p, x, z, force) => { if (p.mind.safe > A.t) return; p.mind.safe = A.t + 1.6; p.stun = 0.9; A.knock(p, x, z, force); if (p === A.me) { A.sound("bad"); A.pop("Ối!", p, "red"); } };
  let fallen = 0, moth = null, bar = null;
  function farewell() { // beaten, he turns into what he always was
    fallen = A.t;
    A.sound("win");
    A.cheer(3);
    body.forEach((s) => { A.fx.burst(s.x, 0.8, s.z, 16, 0.6); s.m.visible = false; });
    const wing = (s) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.bezierCurveTo(0.6, 1.5, 2.3, 1.7, 2.2, 0.6); sh.bezierCurveTo(2.1, 0, 1.2, -0.1, 0.7, -0.1); sh.bezierCurveTo(1.5, -0.4, 1.6, -1.4, 0.8, -1.4); sh.bezierCurveTo(0.3, -1.4, 0, -0.6, 0, 0); const g = new THREE.ShapeGeometry(sh, 18).toNonIndexed(), at = g.attributes.position, c = []; for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getY(i)) / 2.6; tone.setHSL(0.08 + r * 0.78, 0.95, 0.6 - r * 0.12); c.push(tone.r, tone.g, tone.b); } g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.rotateX(-Math.PI / 2 + 0.3); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.4, emissive: 0x442244 })); m.scale.x = s; m.userData.own = true; m.castShadow = true; return m; };
    moth = new THREE.Group();
    moth.add(wing(1), wing(-1), mesh(merge([ball(0.26, 0, 0, 0.7, 0xc6f06a, 1, 14), ball(0.2, 0, 0, 0.25, 0x8fd64a, 1, 12), ball(0.2, 0, 0, -0.15, 0xb7e85c, 1, 12), ball(0.16, 0, 0, -0.5, 0x8fd64a, 1, 12), hoop(0.14, 0.04, 0, 0.27, 0.7, 0xffd23f)]), paint(A.env)));
    moth.position.set(body[0].x, 1, body[0].z);
    A.floor.add(moth);
  }
  return {
    view: { w: 13.2, d: 17.8, tilt: 56 },
    get last() { return fallen ? "Trùm hoá bướm rồi! 🦋" : "Trùm chạy mất rồi!"; },
    get linger() { return fallen ? 3.6 : 2; },
    seat(p, i, n) { const a = (i / n) * TAU + 0.35; Object.assign(p, { x: Math.cos(a) * 5.4, z: Math.sin(a) * 6.8, a: Math.atan2(Math.cos(a), Math.sin(a)) }); p.d.b = 3; p.d.n = 0; },
    begin() { bar = A.h("i"); A.question([A.h("b", {}, "Trùm Sâu Khổng Lồ"), A.h("div", { class: "bar boss" }, bar)]); },
    step(p, inp, dt) {
      A.run(p, { ...inp, act: false }, dt, { speed: 4.6 });
      A.push(p);
      for (const [x, z] of tubs) { const d = Math.hypot(p.x - x, p.z - z); if (d < 1.1) { p.x = x + ((p.x - x) / d) * 1.1; p.z = z + ((p.z - z) / d) * 1.1; } }
      p.mind.fill = Math.max(0, (p.mind.fill ?? 0) - dt);
      if (has(p) < 3 && p.mind.fill <= 0 && tubs.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.55)) { p.d.b = has(p) + 1; p.mind.fill = 0.3; if (p === A.me) A.sound("coin"); }
      if (fallen) return;
      for (const s of body) if (s.m.visible && Math.hypot(s.x - p.x, s.z - p.z) < s.r + 0.3) smack(p, s.x, s.z, 9);
      if (inp.act && p.cool <= 0 && p.stun <= 0) {
        if (has(p) > 0) {
          const soon = place(A.t + 0.75), d = soon.map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.z - p.z) - (i === 0 ? 1.4 : 0) })).sort((a, b) => a.d - b.d)[0], q = soon[d.i], wild = p === A.me ? 0.2 : 1.1;
          shots.throw(p, q.x + (Math.random() - 0.5) * wild, q.z + (Math.random() - 0.5) * wild);
          p.d.b = has(p) - 1;
          p.cool = 0.42;
        } else if (p === A.me && A.t > (p.mind.told ?? 0)) { p.mind.told = A.t + 1.5; A.pop("Hết bóng! Ra chậu nước", p, "blue"); }
      }
    },
    think(p) {
      const m = p.mind, deed = deeds.find((q) => A.t > q.t && A.t < q.t + q.long);
      m.wary ??= 0.4 + Math.random() * 0.5;
      if (deed && (m.saw !== deed ? ((m.saw = deed), (m.flee = Math.random() < m.wary)) : m.flee)) {
        if (deed.kind === "lane") { const c = deed.at * (deed.across ? 5.5 : 3.8), off = deed.across ? p.z - c : p.x - c; if (Math.abs(off) < 1.7) return deed.across ? { x: 0, z: Math.sign(off || 1), act: false } : { x: Math.sign(off || 1), z: 0, act: false }; }
        else { const q = deed.spots.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < 1.35); if (q) { const d = Math.hypot(p.x - q.x, p.z - q.z) || 1; return { x: (p.x - q.x) / d || 1, z: (p.z - q.z) / d, act: false }; } }
      }
      const near = body.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < s.r + 1.5);
      if (near) { const d = Math.hypot(p.x - near.x, p.z - near.z) || 1; return { x: (p.x - near.x) / d, z: (p.z - near.z) / d, act: has(p) > 0 && Math.random() < 0.05 }; }
      if (!m.to || A.t > m.until) { m.until = A.t + 1 + Math.random(); const tub = [...tubs].sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0], a = Math.random() * TAU; m.to = has(p) === 0 ? { x: tub[0] - Math.sign(tub[0]) * 1.2, z: tub[1] - Math.sign(tub[1]) * 0.5 } : { x: clamp(body[0].x + Math.cos(a) * 3.6, -6, 6), z: clamp(body[0].z + Math.sin(a) * 3.8, -8, 8) }; }
      const g = A.toward(p, m.to.x, m.to.z, 0.3);
      return { x: g.x * 0.88, z: g.z * 0.88, act: has(p) > 0 && Math.random() < 0.022 };
    },
    tick(dt) {
      const t = A.t, at = place(t), next = place(t + 0.08);
      body.forEach((s, i) => {
        s.x = at[i].x; s.z = at[i].z;
        s.hit = Math.max(0, s.hit - dt * 3.2);
        const crawl = Math.abs(Math.sin(t * 4.4 - i * 0.8)) * 0.2, puff = 1 + s.hit * 0.14;
        s.m.position.set(s.x, s.r * 0.92 + crawl * (i ? 1 : 0.6) + (i ? 0 : 0.18), s.z);
        s.m.rotation.set(0, Math.atan2(next[i].x - s.x, next[i].z - s.z), Math.sin(t * 4.4 - i) * 0.06);
        s.m.scale.set(s.r * puff, s.r * (2 - puff) , s.r * puff);
      });
      skin.emissive.setRGB(1, 0.5, 0.5).multiplyScalar(Math.max(...body.map((s) => s.hit)) * 0.25);
      const deed = deeds.find((q) => t > q.t && t < q.t + q.long + 0.25);
      rings.forEach((r) => { r.visible = false; });
      berries.forEach((b) => { b.visible = false; });
      lane.visible = false;
      if (deed && !fallen) {
        const u = (t - deed.t) / deed.long;
        if (deed.kind === "rain") deed.spots.forEach((q, i) => {
          if (!rings[i]) return;
          rings[i].visible = u < 1; rings[i].position.set(q.x, 0.05, q.z); rings[i].scale.setScalar(1.12 * (0.55 + 0.45 * Math.min(1, u * 1.6))); rings[i].material.opacity = 0.28 + 0.2 * Math.sin(t * 16);
          berries[i].visible = u > 0.35 && u < 1.1; berries[i].position.set(q.x, Math.max(0.35, 13 * (1 - (u - 0.35) / 0.65)), q.z); berries[i].rotation.set(t * 3, i, 0);
        });
        else {
          const c = deed.at * (deed.across ? 5.5 : 3.8);
          lane.visible = true;
          lane.scale.set(deed.across ? 12.8 : 2.3, 1, deed.across ? 2.3 : 17);
          lane.position.set(deed.across ? 0 : c, 0.05, deed.across ? c : 0);
          lane.material.opacity = u < 1 ? 0.24 + 0.16 * Math.sin(t * 16) : 0.1;
        }
        if (u >= 1 && !deed.done) {
          deed.done = true;
          A.sound("boom");
          const caught = deed.kind === "rain" ? (p) => deed.spots.slice(0, 11).find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.15) : (p) => (Math.abs((deed.across ? p.z : p.x) - deed.at * (deed.across ? 5.5 : 3.8)) < 1.25 ? { x: deed.across ? p.x : 0, z: deed.across ? 0 : p.z } : null);
          if (deed.kind === "rain") for (const q of deed.spots) splash.at(q.x, 0.05, q.z, { tint: 0xff7088, size: 1.3, n: 7 });
          else for (let i = 0; i < 12; i++) { const k = (i / 11 - 0.5) * (deed.across ? 12 : 16), c = deed.at * (deed.across ? 5.5 : 3.8); splash.at(deed.across ? k : c, 0.05, deed.across ? c : k, { tint: 0x9be05c, size: 1.2, n: 8 }); }
          for (const p of A.players) if (p.local) { const q = caught(p); if (q) smack(p, q.x, q.z, 5); }
        }
      }
      shots.update(dt);
      tubs.forEach(([x, z], k) => { for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 0.5 + k; o.position.set(x + Math.cos(a) * 0.4, 0.66 + Math.sin(t * 3 + i * 2) * 0.05, z + Math.sin(a) * 0.4); o.rotation.set(0, a, 0); o.scale.setScalar(0.9); o.updateMatrix(); floats.setMatrixAt(k * 4 + i, o.matrix); } });
      floats.instanceMatrix.needsUpdate = true;
      for (const p of A.players) { const n = has(p); if (p.mind.show !== n) { p.mind.show = n; p.hold.clear(); for (let k = 0; k < n; k++) { const b = new THREE.Mesh(balloonShape(), balloonSkin()); b.position.set(-0.3 + k * 0.3, 1.02 + (k % 2) * 0.12, k === 1 ? -0.32 : -0.22); b.scale.setScalar(0.85); p.hold.add(b); } } }
      if (bar) bar.style.width = `${(left() / FULL) * 100}%`;
      if (left() <= 0 && !fallen && A.running) farewell();
      if (moth) { const u = (moth.age = (moth.age ?? 0) + dt), f = Math.sin(u * 11) * 0.75; moth.children[0].rotation.z = f; moth.children[1].rotation.z = -f; moth.position.y = 1 + u * 1.25; moth.position.x *= Math.exp(-dt * 0.8); moth.position.z *= Math.exp(-dt * 0.8); moth.rotation.y = u * 0.8; if (Math.random() < 0.5) A.fx.burst(moth.position.x, moth.position.y, moth.position.z, 2, 1.4); }
      if (A.me) { A.charge(has(A.me) / 3); A.button({ label: `Ném ×${has(A.me)}` }); }
      splash.update(dt);
    },
    score: (p) => A.whole(p.d.n, 0, 9999),
    text: (p) => `💥${A.whole(p.d.n, 0, 9999)}`,
    over: () => fallen > 0,
  };
}

// ---------------------------------------------------------------- 16. from garden to garden
const IDS = DECOR.map((d) => d.id);
// A neighbour's garden, drawn from the shared number: a plan of places, and what stands there.
function inventYard(d) {
  const rich = d.span(0.35, 1), land = rich > 0.7 ? 1 : 0, L = LANDS[land], list = [], groups = [["stones"], ["daisies", "tulips", "roses", "lavender", "mushrooms", "lamp"], ["bench", "vase", "barrow", "tea", "hive", "house", "bunting"], ["fountain", "cherry", "pond", "swing", "windmill", "balloon", "gnomes", "stall"]];
  const add = (id, x, z, a) => { const room = decorById[id].room; if (list.every((q) => decorById[q.id].flat || Math.hypot(q.x - x, q.z - z) > (room + decorById[q.id].room) * 0.9)) list.push({ id, x, z, a }); };
  const big = d.mix(groups[3]);
  add(big[0], -L.half * 0.58, 4.9, 0); add(big[1], L.half * 0.58, land ? 7.8 : 5.2, 0);
  if (land) { add(big[2], -L.half * 0.6, 9.3, 0); add("arch", 0, 10.6, 0); }
  for (let i = 0; i < 4 + rich * 12; i++) { const s = d() < 0.5 ? -1 : 1; add(d.of(groups[1 + (d() < 0.35 ? 1 : 0)]), s * d.span(1.1, L.half - 0.6), d.span(3.6, L.end - 0.6), d.int(4) * (Math.PI / 2)); }
  const kinds = d.mix(rich > 0.6 ? KINDS.slice(0, 20) : KINDS.slice(0, 6));
  return { land, beds: BEDS.map((_, i) => kinds[(i * (d() < 0.5 ? 1 : 3)) % kinds.length]), list };
}
function show(A) {
  const EACH = 8, splash = splashes(A);
  const pack = () => ({ l: A.rules.s.land, b: A.rules.s.beds.map((b) => EVERY.indexOf(b.kind)), d: A.rules.s.decor.slice(0, 26).map((d) => [IDS.indexOf(d.id), r1(d.x), r1(d.z), r1(d.a)]) });
  const unpack = (y) => {
    if (!y || typeof y !== "object") return null;
    const land = A.whole(y.l, 0, 3), L = LANDS[land];
    return { land, beds: BEDS.map((_, i) => EVERY[A.whole(y.b?.[i], -1, EVERY.length - 1, -1)] ?? null), list: (Array.isArray(y.d) ? y.d.slice(0, 26) : []).filter((d) => Array.isArray(d) && IDS[d[0]]).map((d) => ({ id: IDS[d[0]], x: A.num(d[1], -L.half, L.half), z: A.num(d[2], 2, L.end), a: A.num(d[3], -7, 7) })) };
  };
  const made = new Map(A.players.map((p) => [p, p.real ? null : inventYard(dice(A.seed + p.seat * 4001))]));
  const yardOf = (p) => made.get(p) ?? unpack(p.d.y) ?? inventYard(dice(A.seed + p.seat * 4001));
  const beauty = (p) => { const y = yardOf(p), n = y.list.reduce((s, d) => s + decorById[d.id].beauty, 0) + new Set(y.beds.filter(Boolean)).size * 4; return BEAUTY.filter((v) => n >= v).length - 1 + 0; };
  const vote = voting(A, { from: 1.2, each: EACH, word: "khu vườn" });
  const total = (p) => Math.round((vote.mean(p) / 3) * 70) + clamp(beauty(p), 0, 5) * 6;
  const plot = new THREE.Group();
  A.floor.add(plot);
  const lawn = carpet(13.0, 17.4, 40, (g, w, h, px) => { g.fillStyle = "rgba(188,226,128,.9)"; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, px * 1.1); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = px * 0.14; g.stroke(); g.fillStyle = "rgba(240,214,166,.95)"; g.beginPath(); g.roundRect(w / 2 - px * 0.55, px * 0.5, px * 1.1, h - px, px * 0.5); g.fill(); });
  A.floor.add(lawn);

  let things = [], age = 0;
  function build(p) {
    plot.clear();
    things = [];
    age = 0;
    if (!p) return;
    const y = yardOf(p), L = LANDS[y.land], k = Math.min(1, 12.2 / (2 * L.half), 16.2 / (L.end + 6.6)), mid = (L.end - 6.6) / 2;
    plot.scale.setScalar(k);
    plot.position.set(0, 0, -mid * k);
    const soil = [], frame = [], rows = [];
    BEDS.forEach((b, i) => {
      if (!y.beds[i]) return;
      soil.push(box(b.w - 0.1, 0.16, b.d - 0.1, b.x, 0.12, b.z, 0x6b4427));
      for (const s of [-1, 1]) frame.push(planks(b.w + 0.08, 0.26, 0.1, b.x, 0.13, b.z + (s * b.d) / 2, "x", 1.05), planks(0.1, 0.26, b.d, b.x + (s * b.w) / 2, 0.13, b.z, "z", 1.0));
      for (let c = 0; c < 5; c++) for (let r = 0; r < 3; r++) rows.push({ kind: y.beds[i], x: b.x - 0.92 + c * 0.46, y: 0.17, z: b.z - 0.55 + r * 0.55, ry: c * 2 + r, rx: Math.sin(c * 3 + r) * 0.1, rz: Math.cos(c + r * 2) * 0.1, s: 1.35 });
    });
    const add = (g, x, z, a, wait) => { const w = new THREE.Group(); w.add(g); w.position.set(x, 0, z); w.rotation.y = a; plot.add(w); things.push({ w, wait }); };
    if (soil.length) { const beds = new THREE.Group(); beds.add(mesh(merge(soil), shared("show-soil", () => new THREE.MeshLambertMaterial({ vertexColors: true }))), mesh(merge(frame), timber(A.env)), flock(rows)); add(beds, 0, 0, 0, 0.05); }
    y.list.forEach((d, i) => add(A.decor.piece(d.id), d.x, d.z, d.a, 0.25 + i * 0.06));
    A.sound("whoosh");
  }
  const spot = (i) => { const n = A.players.length, a = Math.PI * (0.08 + (0.84 * i) / (n - 1)); return { x: -Math.cos(a) * 5.4, z: 5.4 + Math.sin(a) * 2.6 }; };
  return {
    view: { w: 13.0, d: 17.6, tilt: 46, h: 2.0, bottom: () => (innerWidth > innerHeight ? 10 : 176), side: 0.34, straight: true },
    last: "Chấm xong!",
    names: "real",
    size: 1.05,
    seat(p, i) { const q = spot(i); Object.assign(p, { x: q.x, z: q.z, a: 0 }); if (p === A.me) p.d.y = pack(); },
    step(p, inp, dt) { A.run(p, { ...inp, act: false }, dt, { speed: 3.6 }); A.push(p); },
    think(p) { // strolls about and looks at things
      const m = p.mind, q = vote.on;
      if (q && q !== p && !p.d.m?.[q.seat]) { m.wait = (m.for === q ? m.wait : 1.6 + Math.random() * 4.5) - 0.016; m.for = q; if (m.wait <= 0) vote.give(p, q.seat, clamp(Math.round(1.1 + beauty(q) * 0.32 + (Math.random() - 0.4)), 1, 3)); }
      if (!m.to || A.t > m.until) { m.until = A.t + 2 + Math.random() * 3; m.to = Math.random() < 0.55 ? { x: (Math.random() - 0.5) * 1, z: -7 + Math.random() * 14 } : spot(p.seat); }
      const g = A.toward(p, m.to.x, m.to.z, 0.3);
      return { x: g.x * 0.55, z: g.z * 0.55, act: false };
    },
    tick(dt) {
      if (A.running) vote.tick((p) => {
        if (vote.at >= A.players.length) return;
        build(p);
        vote.spot = { x: 0, z: 2 };
        if (p) { const n = clamp(beauty(p), 0, 5); A.question([A.h("b", {}, p === A.me ? "Vườn của bạn!" : `Vườn ${A.name(p)}`), A.h("small", {}, `${"★".repeat(n)}${"☆".repeat(5 - n)} · ${vote.at + 1}/${A.players.length}`)]); A.cheer(1); }
      });
      age += dt;
      for (const { w, wait } of things) { const u = clamp((age - wait) * 2.6, 0, 1), s = u < 0.7 ? smoothstep(u / 0.7, 0, 1) * 1.14 : 1.14 - ((u - 0.7) / 0.3) * 0.14; w.scale.setScalar(Math.max(0.001, s)); }
      if (vote.on) for (const { w } of things) w.traverse((q) => { if (q.name === "spin") q.rotation.z = -A.t * 0.9; else if (q.name === "rock") q.rotation.x = Math.sin(A.t * 1.5) * 0.3; else if (q.name === "bob") q.position.y = 1.35 + Math.sin(A.t * 0.8) * 0.09; });
      splash.update(dt);
    },
    score: (p) => (vote.past(p) || !A.running ? total(p) : -1 - p.seat * 0.01),
    text: (p) => (vote.past(p) ? `${total(p)}đ` : vote.on === p ? "👀" : "…"),
    over: () => A.t > 1.2 + A.players.length * EACH,
  };
}

export const VILLAGE = { boss, show };
