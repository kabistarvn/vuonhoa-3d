// Đua xe hoa: pushing a barrow of flowers round the village against three neighbours. The way is a
// closed curve; every runner is a distance along it and a step to the side.
import * as THREE from "three";
import { mergeGeometries, between, rand } from "./flora.js";
import { makeStage, paintColor, canvasTexture, shared } from "./kit.js";
import { board, bunting } from "./areas.js";
import { worldUV, patch } from "./gfx.js";
import { stand } from "./models.js";
import { cut } from "./plants.js";
import { NEIGHBOURS } from "./rules.js";
import { CUPS } from "./catalog.js";

const PATH = [[0, 19], [13, 17], [23, 12], [25, 2], [17, -4], [20, -13], [10, -18], [1, -12], [-8, -17], [-19, -15], [-25, -5], [-16, 2], [-22, 11], [-12, 18]];
const WIDE = 2.45; // half the width of the road
const N = 720;
const SPEED = 6.9;

export function buildRace(env, folk) {
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
  curve.arcLengthDivisions = 1200;
  const LONG = curve.getLength(), pts = curve.getSpacedPoints(N);
  const dir = pts.map((p, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N]; return new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize(); });
  // The place at distance s along the road and `off` to its right; `out.a` is the way one faces there.
  function at(s, off, out) {
    const u = (((s % LONG) + LONG) % LONG) / LONG * N, i = Math.floor(u) % N, j = (i + 1) % N, f = u - Math.floor(u);
    const tx = dir[i].x + (dir[j].x - dir[i].x) * f, tz = dir[i].z + (dir[j].z - dir[i].z) * f;
    out.x = pts[i].x + (pts[j].x - pts[i].x) * f - tz * off;
    out.z = pts[i].z + (pts[j].z - pts[i].z) * f + tx * off;
    out.a = Math.atan2(-tx, -tz);
    return out;
  }
  const here = { x: 0, z: 0, a: 0 }, there = { x: 0, z: 0, a: 0 };
  const toRoad = (x, z) => { let d = 1e9; for (let i = 0; i < N; i += 3) d = Math.min(d, (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2); return Math.sqrt(d); };

  // ---------- the village lane ----------
  const flat = { x0: -33, x1: 33, z0: -27, z1: 28 };
  const stage = makeStage(env, { name: "race", area: flat, flat });
  stage.sun.target.position.set(0, 0, 0);
  stage.sun.position.set(0, 0, 0).add(new THREE.Vector3(0.62, 0.72, -0.5).normalize().multiplyScalar(60));
  Object.assign(stage.sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 5, far: 120 });
  stage.sun.shadow.radius = 2;
  stage.ground({});
  {
    const pos = [], uv = [], col = [], idx = [], ACROSS = [[-WIDE - 0.55, 0], [-WIDE, 1], [0, 1], [WIDE, 1], [WIDE + 0.55, 0]];
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * LONG;
      ACROSS.forEach(([o, a]) => {
        const ragged = a ? 0 : 0.25 * Math.sin(s * 1.9 + o) + 0.15 * Math.sin(s * 4.3);
        at(s, o + ragged * Math.sign(o), here);
        pos.push(here.x, 0.014, here.z);
        uv.push(o / 2, s / 2);
        const k = o === 0 ? 0.9 : 1.05;
        col.push(k, k, k * 0.96, a);
      });
      if (i) for (let j = 0; j < 4; j++) { const p = i * 5 + j, q = p - 5; idx.push(q, q + 1, p, q + 1, p + 1, p); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
    // the painted surfaces keep something else in their alpha, so only the colour is taken
    const earth = patch(new THREE.MeshLambertMaterial({ map: env.tex.dirt.map, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, color: new THREE.Color(1.75, 1.62, 1.45) }), "road", (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "diffuseColor.rgb *= min(texture2D(map, vMapUv).rgb, vec3(0.36, 0.3, 0.22));");
    });
    const road = new THREE.Mesh(g, earth);
    road.receiveShadow = true;
    road.frustumCulled = false;
    stage.scene.add(road);
  }
  const line = (from, to, off, step = 1.6) => { const out = []; for (let s = from; s <= to; s += step) { at(s, off, here); out.push([here.x, here.z]); } return out; };
  stage.fence(line(-6, 34, 3.5));
  stage.fence(line(-6, 26, -3.5));
  stage.fence(line(LONG * 0.36, LONG * 0.36 + 22, -3.5), 0xffd9e4);
  stage.fence(line(LONG * 0.62, LONG * 0.62 + 24, 3.5), 0xd9ecff);
  const kinds = ["tulip", "daisy", "rose", "lav", "mum", "sun"];
  for (let s = 0; s < LONG; s += 1.25) {
    const kind = kinds[Math.floor((s / LONG) * 18) % 6];
    for (const o of [-1, 1]) {
      at(s + between(-0.4, 0.4), o * between(3.05, 3.3), here);
      stage.clump(here.x, here.z, 3, 0.2, 0.8, kind);
      if (rand() < 0.4) { at(s, o * between(4, 6), here); if (toRoad(here.x, here.z) > 3.4) stage.clump(here.x, here.z, 4, 0.4, 0.85); }
    }
  }
  for (let i = 0, placed = 0; i < 700 && placed < 62; i++) {
    const x = between(-34, 34), z = between(-28, 29);
    if (toRoad(x, z) < 5.4) continue;
    stage.tree(x + Math.sign(x) * 0.01, z, i % 3 === 0, between(1.05, 1.6));
    placed++;
  }
  for (let i = 0, placed = 0; i < 700 && placed < 74; i++) {
    const x = between(-33, 33), z = between(-27, 28), d = toRoad(x, z);
    if (d < 4 || d > 8) continue;
    stage.bush(x, z, between(0.45, 0.8), rand() < 0.4);
    placed++;
  }
  // the start: two posts, a sign and flags
  for (const o of [-3.05, 3.05]) { at(0, o, here); stage.plank(0.18, 4.1, 0.18, here.x, 2.05, here.z, "y"); }
  at(0, 0, here);
  board(stage, "XUẤT PHÁT", here.x, 3.6, here.z, here.a, 4.2);
  {
    const post = [];
    for (const [s, o] of [[0, -3.05], [7, -3.3], [14, -3.3]]) { at(s, o, there); post.push([there.x, s ? 2.4 : 4, there.z]); if (s) stage.plank(0.1, 2.5, 0.1, there.x, 1.25, there.z, "y"); }
    const other = [];
    for (const [s, o] of [[0, 3.05], [7, 3.3], [14, 3.3]]) { at(s, o, there); other.push([there.x, s ? 2.4 : 4, there.z]); if (s) stage.plank(0.1, 2.5, 0.1, there.x, 1.25, there.z, "y"); }
    bunting(stage, post);
    bunting(stage, other);
    const chess = canvasTexture(256, 64, (g) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#3a2a20" : "#fffaf0"; g.fillRect(i * 16, j * 16, 16, 16); } });
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(WIDE * 2, 1.2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: chess, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    mark.position.set(here.x, 0.022, here.z);
    mark.rotation.y = here.a;
    mark.receiveShadow = true;
    stage.scene.add(mark);
  }
  at(-5, 5.4, there);
  stage.prop("stall", { x: there.x, z: there.z, height: 3.3, turn: there.a - Math.PI / 2 });
  at(LONG * 0.5, -5.2, there);
  stage.prop("stall", { x: there.x, z: there.z, height: 3.3, turn: there.a + Math.PI / 2 });

  stage.free = (x, z) => toRoad(x, z) > WIDE + 0.25;
  for (let i = 0; i < 4200; i++) {
    at(rand() * LONG, (rand() < 0.5 ? -1 : 1) * between(2.6, 7), here);
    stage.tuft(here.x, here.z, 3, 0.1, between(0.12, 0.2));
  }
  stage.finish();
  stage.petals(Array.from({ length: 6 }, (_, i) => { at((i / 6) * LONG, i % 2 ? 4 : -4, here); return [here.x, here.z]; }), 110);

  // ---------- things on the road ----------
  const skin = shared("race-skin", () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, normalMap: env.tex.paint.normalMap, map: env.tex.paint.map }));
  const solid = (g, colour) => paintColor(worldUV(g, 1), colour);
  const hay = mergeGeometries([
    solid(new THREE.CylinderGeometry(0.46, 0.46, 0.84, 20).rotateZ(Math.PI / 2).translate(0, 0.46, 0), 0xe9b84a),
    ...[-0.26, 0.26].map((x) => solid(new THREE.TorusGeometry(0.465, 0.022, 5, 24).rotateY(Math.PI / 2).translate(x, 0.46, 0), 0xb5792a)),
    ...[-0.425, 0.425].map((x) => solid(new THREE.TorusGeometry(0.24, 0.05, 5, 20).rotateY(Math.PI / 2).translate(x, 0.46, 0), 0xc99a35)),
  ]);
  const puddleSkin = new THREE.MeshStandardMaterial({ color: 0x5f7f86, roughness: 0.05, metalness: 0.75, transparent: true, opacity: 0.82, envMapIntensity: 1.2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const puddle = (() => { const s = new THREE.Shape(); for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, r = 0.62 + 0.1 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r * 1.2); } return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); })();
  const dew = new THREE.SphereGeometry(0.17, 14, 10), dewSkin = new THREE.MeshStandardMaterial({ color: 0x9fe4ff, emissive: 0x2a9fe0, emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.2 });

  const things = []; // { s, off, kind, mesh, gone }
  const heads = ["rose", "tulip", "daisy", "mum", "rose.blue", "sun.violet"];
  function lay(seedling) {
    for (const t of things) t.mesh.removeFromParent();
    things.length = 0;
    const put = (kind, s, off, mesh, y = 0) => {
      at(s, off, here);
      mesh.position.set(here.x, y, here.z);
      mesh.rotation.y = here.a;
      stage.scene.add(mesh);
      things.push({ kind, s, off, mesh, gone: 0, y });
    };
    const mesh = (g, m, shadow) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = shadow; return o; };
    const step = 9.2 - seedling * 0.9;
    let side = 1;
    for (let s = 20, i = 0; s < LONG - 6; s += step, i++) {
      const lane = [-1.45, 0, 1.45][Math.floor(rand() * 3)];
      if (i % 5 === 1) put("puddle", s, lane, mesh(puddle, puddleSkin, false), 0.03);
      else if (i % 5 !== 3) {
        put("hay", s, lane, mesh(hay, skin, true));
        if (seedling && i % 4 === 0) put("hay", s, lane > 0 ? lane - 1.5 : lane + 1.5, mesh(hay, skin, true));
      }
      const way = lane === 0 ? side * 1.4 : lane > 0 ? -1.1 : 1.1;
      side = -side;
      const kind = heads[i % heads.length];
      for (let k = 0; k < 3; k++) {
        const g = cut(kind, undefined, 1);
        g.traverse((o) => { o.castShadow = false; }); // shadows are drawn once, and these get picked up
        g.scale.setScalar(kind.startsWith("sun") ? 1.2 : 1.7);
        put("flower", s - 1.3 + k * 1.3, way, g, 0.1);
      }
      if (i % 3 === 2) put("dew", s + step / 2, side * 0.8, mesh(dew, dewSkin, false), 0.6);
    }
  }

  // ---------- runners ----------
  function runner(hue, height) {
    const p = folk.person({ hue, height });
    if (env.models.barrow) {
      const b = stand(env.models.barrow, { height: 0.86, z: -1.02, y: 0, turn: Math.PI / 2, shadow: false });
      p.root.add(b);
      p.barrow = b;
    }
    p.load = new THREE.Group();
    p.load.position.set(0, 0.5, -1.05);
    p.root.add(p.load);
    stage.scene.add(p.root);
    return { p, s: 0, off: 0, v: 0, lap: 0, done: 0, want: 0, think: 0, lean: 0 };
  }
  // everyone is made once and kept for the next race
  const cast = new Map(), actor = (n) => { if (!cast.has(n.id)) cast.set(n.id, runner(n.hue, n.height)); return cast.get(n.id); };
  let me = null, rivals = [], fans = [];

  const camera = new THREE.PerspectiveCamera(66, 1, 0.05, 220);
  const look = new THREE.Vector3();
  let api = null, cup = 0, steer = 0, startX = null, clock = 0, slow = 0, slip = 0, boost = 0, power = 0, flowers = 0, shake = 0, order = 0, ended = false;
  const keys = new Set();
  const dist = (r) => r.s;
  const laps = () => CUPS[cup].laps;

  function pose(r, dt, walked) {
    at(r.s, r.off, here);
    r.p.root.position.set(here.x, 0, here.z);
    r.p.root.rotation.y = here.a - r.lean * 0.4;
    r.p.step(dt, walked);
    if (r.p.barrow) r.p.barrow.position.y = Math.abs(Math.sin(r.s * 3.1)) * 0.03;
  }
  let lagOff = 0, away = 5, way = 0;
  function follow(k) {
    // behind her along the way the road goes, so a bend never carries her out of the picture
    lagOff += (me.off - lagOff) * k;
    away += ((boost > 0 ? 5.9 : 5.0) - away) * k * 0.4;
    at(me.s + 1.2, 0, there);
    way += Math.atan2(Math.sin(there.a - way), Math.cos(there.a - way)) * Math.min(1, k * 0.7);
    at(me.s, me.off, here);
    const sin = Math.sin(way), cos = Math.cos(way), side = (lagOff - me.off) * 0.6;
    const x = here.x + cos * side, z = here.z - sin * side;
    camera.position.set(x + sin * away, 2.7, z + cos * away);
    look.set(x - sin * 2.5, 1.45, z - cos * 2.5);
    camera.lookAt(look);
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake * 0.25; camera.position.y += (Math.random() - 0.5) * shake * 0.2; }
  }
  // what one has gathered shows in the barrow
  function pile() {
    const show = Math.min(7, Math.ceil(flowers / 3));
    while (me.p.load.children.length > show) me.p.load.remove(me.p.load.children.at(-1));
    while (me.p.load.children.length < show) {
      const i = me.p.load.children.length, g = cut(heads[i % heads.length], undefined, 1);
      g.position.set(Math.sin(i * 2.4) * 0.16, 0, Math.cos(i * 2.4) * 0.2);
      g.rotation.set(Math.cos(i * 2.4) * 0.35, 0, -Math.sin(i * 2.4) * 0.35);
      me.p.load.add(g);
    }
  }
  const spray = (n, y = 0.7) => { at(me.s + 1, me.off, here); api.fx.burst(here.x, y, here.z, n, 0.4); };
  const above = () => { at(me.s + 0.9, me.off, here); return new THREE.Vector3(here.x, 1.5, here.z); };

  return {
    stage, scene: stage.scene, camera,
    fit(aspect) {
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? 70 : 52;
      camera.updateProjectionMatrix();
    },
    begin(kit, options = {}) {
      api = kit;
      cup = options.cup ?? 0;
      me ??= runner(options.hue ?? 0, 1.6);
      me.p.setHue(options.hue ?? 0);
      const who = [...NEIGHBOURS].sort(() => Math.random() - 0.5);
      rivals = who.slice(0, 3).map(actor);
      fans = who.slice(3, 5).map((n, i) => { // two cheer from behind the fence
        const f = actor(n).p;
        at(3 + i * 2.2, 4.3, here);
        f.root.position.set(here.x, 0, here.z);
        f.root.rotation.y = here.a + Math.PI / 2;
        return f;
      });
      for (const r of cast.values()) {
        const racing = rivals.includes(r);
        r.p.root.visible = racing || fans.includes(r.p);
        if (r.p.barrow) r.p.barrow.visible = racing;
      }
      lay(cup);
      [me, ...rivals].forEach((r, i) => {
        Object.assign(r, { s: [-2.2, -0.9, -2.0, -0.7][i], off: [0.65, -0.75, -1.9, 1.9][i], v: 0, done: 0, lean: 0, think: 0 });
        r.want = r.off;
        pose(r, 0, 0);
      });
      slow = slip = boost = flowers = shake = order = clock = steer = 0;
      power = 0.5;
      ended = false;
      startX = null;
      pile();
      lagOff = me.off;
      follow(1);
      api.boost(power, false);
      api.hud(`Vòng 1/${laps()}`, "Hạng 4 · 🌸 0");
    },
    update(dt, running) {
      clock += dt;
      for (const f of fans) { f.step(dt, 0); f.hop(clock * 0.8 + f.root.id); }
      for (const t of things) if (!t.gone && (t.kind === "flower" || t.kind === "dew")) {
        t.mesh.rotation.y += dt * 1.8;
        t.mesh.position.y = t.y + Math.sin(clock * 3 + t.s) * 0.05;
      }
      if (!running && !ended) { for (const r of [me, ...rivals]) pose(r, dt, 0); follow(1); return; }

      // ---------- the player ----------
      const turn = ended ? 0 : THREE.MathUtils.clamp(steer + (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0), -1, 1);
      slow = Math.max(0, slow - dt);
      slip = Math.max(0, slip - dt);
      boost = Math.max(0, boost - dt);
      shake = Math.max(0, shake - dt * 2.5);
      const grass = Math.abs(me.off) > WIDE ? 0.68 : 1;
      const top = ended ? 2.2 : SPEED * (boost > 0 ? 1.5 : 1) * (slow > 0 ? 0.5 : 1) * grass * (1 + Math.min(12, flowers) * 0.004);
      me.v += (top - me.v) * Math.min(1, dt * (boost > 0 ? 5 : 2));
      const side = (slip > 0 ? Math.sin(clock * 14) * 0.8 : turn) * 3.9 * Math.min(1, me.v / 4);
      me.lean += (side / 3.9 - me.lean) * Math.min(1, dt * 9);
      me.off = THREE.MathUtils.clamp(me.off + side * dt, -WIDE - 0.55, WIDE + 0.55);
      me.s += me.v * dt;
      pose(me, dt, me.v * dt * 0.55);

      // ---------- what lies on the road ----------
      const lapAt = Math.floor(me.s / LONG);
      if (!ended) for (const t of things) {
        if (t.gone) {
          if (t.gone <= lapAt) { t.gone = 0; t.mesh.visible = true; if (t.kind === "hay") api.redraw(); }
          else continue;
        }
        const ds = t.s + lapAt * LONG - me.s - 0.95; // the barrow goes ahead
        const long = t.kind === "hay" ? 0.75 : 0.7;
        if (Math.abs(ds) > long || Math.abs(t.off - me.off) > (t.kind === "hay" ? 0.72 : t.kind === "puddle" ? 0.62 : 0.75)) continue;
        const away = () => { t.gone = lapAt + 1; t.mesh.visible = false; };
        if (t.kind === "flower") {
          away();
          flowers += 1;
          api.sound("pop");
          spray(3);
          pile();
        } else if (t.kind === "dew") {
          away();
          power = Math.min(1, power + 0.34);
          api.sound("coin");
          api.pop("💧 +sương", above(), "blue");
        } else if (t.kind === "hay" && slow <= 0.2) {
          away();
          api.redraw();
          const lost = Math.min(flowers, 3);
          flowers -= lost;
          me.v *= 0.25;
          slow = 0.9;
          boost = 0;
          shake = 1;
          api.sound("bad");
          api.pop(lost ? `Rơi ${lost} bông!` : "Ối!", above(), "red");
          spray(16);
          pile();
        } else if (t.kind === "puddle" && slip <= 0) {
          slip = 0.7;
          me.v *= 0.7;
          api.sound("whoosh");
          api.pop("Trượt!", above(), "blue");
          t.gone = 0;
        }
      }

      // ---------- the others ----------
      const pace = CUPS[cup].pace;
      rivals.forEach((r, i) => {
        r.think -= dt;
        if (r.think <= 0) {
          r.think = 0.35;
          if (Math.random() < 0.16) r.want = between(-1.7, 1.7);
          const lap = Math.floor(r.s / LONG);
          for (const t of things) {
            const ahead = t.s + lap * LONG - r.s;
            if ((t.kind === "hay" || t.kind === "puddle") && !t.gone && ahead > 0 && ahead < 7 && Math.abs(t.off - r.want) < 0.95) r.want = t.off > 0 ? t.off - 1.5 : t.off + 1.5;
          }
        }
        const gap = r.s - me.s;
        // nobody is ever hopelessly behind or out of reach
        const band = gap > 9 ? 0.93 + cup * 0.01 : 1 + Math.min(0.2 + cup * 0.05, Math.max(0, -gap - 7) * 0.012);
        const top2 = SPEED * pace * band * (1 + 0.05 * Math.sin(clock * 0.7 + i * 2.1) - i * 0.012) * (r.done ? 0.4 : 1);
        r.v += (top2 - r.v) * Math.min(1, dt * 1.8);
        const step = THREE.MathUtils.clamp(r.want - r.off, -2.6 * dt, 2.6 * dt);
        r.lean += (step / (2.6 * dt + 1e-6) - r.lean) * Math.min(1, dt * 6);
        r.off += step;
        r.s += r.v * dt;
        // shoulder to shoulder
        if (!ended && Math.abs(gap) < 1.5 && Math.abs(r.off - me.off) < 0.85) {
          const push = Math.sign(me.off - r.off || 1);
          me.off += push * dt * 2.4;
          r.off -= push * dt * 1.6;
        }
        if (!r.done && r.s >= laps() * LONG) r.done = ++order;
        pose(r, dt, r.v * dt * 0.55);
      });

      const place = 1 + rivals.filter((r) => (r.done ? !ended || r.done < me.done : dist(r) > dist(me))).length;
      if (!ended) {
        api.hud(`Vòng ${Math.min(laps(), Math.max(1, lapAt + 1))}/${laps()}`, `Hạng ${place} · 🌸 ${flowers}`);
        api.boost(power, power >= 0.5 && boost <= 0);
        if (me.s >= laps() * LONG) {
          me.done = ++order;
          ended = true;
          const finish = 1 + rivals.filter((r) => r.done && r.done < me.done).length;
          api.fx.burst(me.p.position.x, 1.6, me.p.position.z, 40, 1.2);
          api.over({ score: flowers, place: finish, cup }, 1.4);
        }
      }
      follow(Math.min(1, dt * (boost > 0 ? 6 : 8)));
    },
    down(x) { startX = x; },
    move(x) { if (startX !== null) steer = THREE.MathUtils.clamp((x - startX) / 60, -1, 1); },
    up() { startX = null; steer = 0; },
    key(code, on) { on ? keys.add(code) : keys.delete(code); if (on && code === "Space") this.act(); },
    act() {
      if (power < 0.5 || boost > 0 || ended) return;
      power -= 0.5;
      boost = 1.7;
      api.sound("whoosh");
      spray(14, 0.4);
    },
    // for the automated test only
    probe: () => ({ s: me.s, off: me.off, v: me.v, long: LONG, laps: laps(), flowers, power, rivals: rivals.map((r) => r.s), things: things.filter((t) => !t.gone).map((t) => [t.kind, t.s, t.off]) }),
    steer: (v) => { steer = v; },
  };
}
