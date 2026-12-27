// The fair's small games: shooing caterpillars, catching falling flowers, throwing flower rings and
// remembering a bouquet. The first three stand side by side on one green.
import * as THREE from "three";
import { mergeGeometries, between, rand } from "./flora.js";
import { makeStage, paintColor, canvasTexture, shared, plankUV } from "./kit.js";
import { board, bunting } from "./areas.js";
import { worldUV } from "./gfx.js";
import { soilGeometry } from "./beds.js";
import { cut } from "./plants.js";
import { stand } from "./models.js";
import { h } from "./ui.js";
import { SPECIES } from "./flora.js";
import { CROSSES } from "./catalog.js";

const AT = { bugs: -14, catch: 0, rings: 14 };
const TAU = Math.PI * 2;
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const solid = (g, colour, x = 0, y = 0, z = 0) => paintColor(worldUV((g.index ? g.toNonIndexed() : g).translate(x, y, z), 1), colour);
const ball = (r, x, y, z, colour, sy = 1, n = 16) => solid(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(1, sy, 1), colour, x, y, z);

// Opens the lens until `half` metres to each side fit at that distance.
const fit = (camera, aspect, half, dist, min = 36, max = 76) => {
  camera.aspect = aspect;
  camera.fov = clamp(2 * THREE.MathUtils.radToDeg(Math.atan(half / dist / aspect)), min, max);
  camera.updateProjectionMatrix();
};

export function buildGreen(env, folk) {
  const stage = makeStage(env, { name: "fair", area: { x0: -21, x1: 21, z0: -11, z1: 9 }, flat: { x0: -24, x1: 24, z0: -13, z1: 14 } });
  Object.assign(stage.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 80 });
  stage.ground({ rects: [[AT.bugs, 0.1, 2.75, 3.3]], circles: [[AT.catch, 1.2, 2.6], [AT.rings, 3.6, 1.1]] });
  const skin = shared("fair-skin", () => new THREE.MeshStandardMaterial({ map: env.tex.paint.map, normalMap: env.tex.paint.normalMap, vertexColors: true, roughness: 0.6 }));

  // ---------- the green ----------
  for (const [x, text, back] of [[AT.bugs, "Đuổi Sâu", -4.4], [AT.catch, "Hứng Hoa Rơi", -4.6], [AT.rings, "Ném Vòng Hoa", -7.4]]) {
    for (const s of [-1, 1]) stage.plank(0.12, 3.2, 0.12, x + s * 2.3, 1.6, back, "y");
    board(stage, text, x, 2.75, back + 0.05, 0, 3.0);
    bunting(stage, [[x - 5.4, 3.0, back + 1.2], [x - 2.3, 3.15, back], [x + 2.3, 3.15, back], [x + 5.4, 3.0, back + 1.2]]);
    stage.fence([[x - 6, back - 0.7], [x + 6, back - 0.7]], x < 0 ? 0xffd9e4 : x > 0 ? 0xd9ecff : 0xffffff);
    for (let i = -5; i <= 5; i++) stage.clump(x + i * 1.02, back - 0.35, 4, 0.22, 0.85);
    for (let i = -4; i <= 4; i++) stage.bush(x + i * 1.35, back - 1.7 + between(-0.2, 0.2), between(0.5, 0.8), rand() < 0.4);
    for (const s of [-1, 1]) stage.tree(x + s * 4.4, back - 3, s * x >= 0, 1.35);
    stage.tree(x + 0.6, back - 5.4, x === 0, 1.6);
  }
  for (const x of [-7, 7]) { // hedges between the booths
    for (let z = -6; z < 5; z += 0.95) stage.bush(x + between(-0.2, 0.2), z, between(0.5, 0.75), rand() < 0.35);
    for (let z = -5.5; z < 5; z += 0.8) for (const s of [-1, 1]) stage.clump(x + s * 0.95, z, 3, 0.2, 0.75);
  }
  stage.prop("stall", { x: AT.bugs - 4.2, z: -2.6, height: 3.0, turn: 0.5 });
  stage.prop("stall", { x: AT.rings + 4.4, z: -4.6, height: 3.0, turn: -0.5 });
  stage.prop("barrow", { x: AT.catch + 3.6, z: -2.2, height: 0.95, turn: 1.2 });
  stage.prop("bench", { x: AT.catch - 3.7, z: -1.9, width: 1.6, turn: 0.5 });
  // the tree the flowers fall from
  stage.tree(AT.catch - 4.4, -5.6, true, 2.0);
  stage.tree(AT.catch + 4.6, -5.8, true, 1.9);

  const patch = { x: AT.bugs, z: 0.1, w: 4.5, d: 5.7 };
  stage.frame(patch);
  stage.free = (x, z) => !(Math.abs(x - patch.x) < patch.w / 2 + 0.05 && Math.abs(z - patch.z) < patch.d / 2 + 0.05);
  for (const x of Object.values(AT)) for (let i = 0; i < 1150; i++) stage.tuft(x + between(-6.5, 6.5), between(-8, 7), 3, 0.07, between(0.09, 0.14));

  const soil = new THREE.Mesh(soilGeometry(patch, env.tex.soil.tile), new THREE.MeshStandardMaterial({ map: env.tex.soil.map, normalMap: env.tex.soil.normalMap, roughness: 0.95, color: new THREE.Color(1.6, 1.36, 1.12) }));
  soil.receiveShadow = true;
  stage.scene.add(soil);
  stage.finish();
  stage.petals([[AT.catch - 4.4, -4.6], [AT.catch + 4.6, -4.8], [AT.bugs + 4.4, -7], [AT.rings - 4.4, -9]], 90);

  return { stage, skin, bugs: bugsGame(env, stage, skin), catch: catchGame(env, stage, skin, folk), rings: ringsGame(env, stage, skin) };
}

// ---------------------------------------------------------------- Đuổi sâu
function bugsGame(env, stage, skin) {
  const face = (y, z, r, brow = 0) => [
    ball(r * 0.17, -r * 0.42, y + r * 0.18, z + r * 0.8, 0x2a1a14, 1.25, 10), ball(r * 0.17, r * 0.42, y + r * 0.18, z + r * 0.8, 0x2a1a14, 1.25, 10),
    ball(r * 0.06, -r * 0.38, y + r * 0.3, z + r * 0.95, 0xffffff, 1, 6), ball(r * 0.06, r * 0.46, y + r * 0.3, z + r * 0.95, 0xffffff, 1, 6),
    ball(r * 0.15, -r * 0.66, y - r * 0.14, z + r * 0.62, 0xff8fa8, 0.7, 8), ball(r * 0.15, r * 0.66, y - r * 0.14, z + r * 0.62, 0xff8fa8, 0.7, 8),
    solid(new THREE.TorusGeometry(r * 0.17, r * 0.035, 6, 12, Math.PI).rotateZ(Math.PI + brow), 0x5a2a20, 0, y - r * 0.12, z + r * 0.93),
  ];
  const caterpillar = (main, belly, tip) => mergeGeometries([
    ball(0.21, 0, 0.0, 0, main), ball(0.215, 0, 0.17, 0.02, belly), ball(0.22, 0, 0.35, 0, main), ball(0.275, 0, 0.62, 0.02, main, 0.95, 20), ...face(0.62, 0.02, 0.275),
    ...[-1, 1].flatMap((s) => [solid(new THREE.CylinderGeometry(0.014, 0.018, 0.2, 6).rotateZ(-s * 0.4), 0x4c7a26, s * 0.13, 0.95, 0), ball(0.05, s * 0.17, 1.05, 0, tip, 1, 10)]),
    ...[-1, 1].flatMap((s) => [ball(0.05, s * 0.21, 0.3, 0.1, belly, 1, 8), ball(0.05, s * 0.2, 0.13, 0.11, belly, 1, 8)]),
  ]);
  const bee = mergeGeometries([
    ball(0.26, 0, 0.55, 0, 0xffc935, 0.92, 20), solid(new THREE.TorusGeometry(0.255, 0.035, 8, 24).rotateX(Math.PI / 2), 0x3a2418, 0, 0.47, 0), solid(new THREE.TorusGeometry(0.215, 0.035, 8, 24).rotateX(Math.PI / 2), 0x3a2418, 0, 0.37, 0),
    ...face(0.6, 0.02, 0.26, 0), ...[-1, 1].flatMap((s) => [solid(new THREE.SphereGeometry(0.19, 12, 8).scale(1, 0.62, 0.2).rotateZ(s * 0.5), 0xeaf7ff, s * 0.33, 0.72, -0.1), solid(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 6).rotateZ(-s * 0.45), 0x3a2418, s * 0.1, 0.85, 0), ball(0.035, s * 0.14, 0.93, 0, 0x3a2418, 1, 8)]),
  ]);
  const SHAPES = { green: caterpillar(0x8fd447, 0xc2ec7c, 0xff7fa8), gold: caterpillar(0xffc52e, 0xffe58a, 0xff5a7d), bee };
  const hill = mergeGeometries([solid(new THREE.TorusGeometry(0.36, 0.12, 8, 26).rotateX(Math.PI / 2).scale(1, 0.75, 1), 0x9a6238), solid(new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2), 0x24140c, 0, 0.022, 0)]);
  const holes = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
    const x = AT.bugs + (i - 1) * 1.36, z = 0.1 + (j - 1.5) * 1.3;
    const mound = new THREE.Mesh(hill, skin);
    mound.position.set(x, 0.215, z);
    mound.receiveShadow = true;
    stage.scene.add(mound);
    const body = {};
    for (const k of Object.keys(SHAPES)) {
      body[k] = new THREE.Mesh(SHAPES[k], skin);
      body[k].visible = false;
      stage.scene.add(body[k]);
    }
    holes.push({ x, z, body, kind: null, t: 0, stay: 1, up: 0, hit: 0 });
  }
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 160);
  const v = new THREE.Vector3();
  let api, clock = 0, wait = 0, streak = 0, stung = 0;
  const times = () => (streak >= 18 ? 3 : streak >= 7 ? 2 : 1);
  return {
    stage, scene: stage.scene, camera,
    fit(aspect) {
      camera.position.set(AT.bugs, 8.3, 6.6);
      camera.lookAt(AT.bugs, 0.1, -0.4);
      fit(camera, aspect, 2.65, 10.1);
      camera.updateMatrixWorld(true);
    },
    begin(kit) {
      api = kit;
      clock = streak = stung = 0;
      wait = 0.2;
      for (const o of holes) { o.kind = null; o.up = 0; Object.values(o.body).forEach((b) => (b.visible = false)); }
    },
    update(dt, running, left, all) {
      if (running) {
        clock += dt;
        stung = Math.max(0, stung - dt);
        const u = 1 - left / all; // it gets livelier
        if ((wait -= dt) <= 0) {
          wait = lerp(0.8, 0.33, u) * between(0.75, 1.25);
          const empty = holes.filter((o) => !o.kind);
          if (empty.length > 5) {
            const o = empty[Math.floor(Math.random() * empty.length)], r = Math.random();
            Object.assign(o, { kind: clock > 4 && r < 0.2 ? "bee" : clock > 3 && r > 0.91 ? "gold" : "green", t: 0, hit: 0, stay: lerp(1.35, 0.8, u) });
            if (o.kind === "gold") o.stay *= 0.75;
            o.body[o.kind].visible = true;
          }
        }
      }
      for (const o of holes) {
        if (!o.kind) continue;
        const b = o.body[o.kind];
        o.t += dt;
        if (o.hit) { // off it goes
          o.hit += dt;
          b.position.y += (5.5 - o.hit * 9) * dt;
          b.rotation.set(o.hit * 9, 0, o.hit * 6);
          b.scale.setScalar(Math.max(0.01, 1 - o.hit * 1.7));
          if (o.hit > 0.6) { o.kind = null; b.visible = false; }
          continue;
        }
        const rise = clamp(o.t / 0.16, 0, 1), sink = clamp((o.t - 0.16 - o.stay) / 0.16, 0, 1);
        o.up = rise * (1 - sink);
        b.position.set(o.x, 0.2 - 1.12 * (1 - o.up) + (o.kind === "bee" ? 0.12 + Math.sin(o.t * 9) * 0.05 : 0), o.z);
        b.rotation.set(-0.25, Math.sin(o.t * 6) * 0.25, Math.sin(o.t * 8) * 0.06);
        b.scale.setScalar(0.92 + 0.08 * Math.sin(o.t * 12));
        if (sink >= 1) { o.kind = null; b.visible = false; if (running && b === o.body.green) streak = Math.max(0, streak - 2); }
      }
    },
    down(px, py) {
      if (stung > 0) return;
      let best = null, near = 74;
      for (const o of holes) {
        if (!o.kind || o.hit || o.up < 0.3) continue;
        v.set(o.x, 0.62, o.z).project(camera);
        const d = Math.hypot(((v.x + 1) / 2) * innerWidth - px, ((1 - v.y) / 2) * innerHeight - py);
        if (d < near) { near = d; best = o; }
      }
      if (!best) { streak = 0; api.combo(1); return; }
      best.hit = 0.001;
      const top = new THREE.Vector3(best.x, 1.0, best.z);
      if (best.kind === "bee") {
        streak = 0;
        stung = 0.55;
        api.add(-3, top, "Ong đốt! −3", "red");
        api.sound("bad");
      } else {
        streak += 1;
        const n = (best.kind === "gold" ? 5 : 1) * times();
        api.add(n, top, `+${n}`, best.kind === "gold" ? "gold" : "");
        api.sound(best.kind === "gold" ? "coin" : "pop");
        api.fx.burst(best.x, 0.7, best.z, best.kind === "gold" ? 16 : 7, 0.35);
      }
      api.combo(times());
    },
    // for the automated test only
    probe: () => holes.map((o) => { v.set(o.x, 0.62, o.z).project(camera); return { kind: o.hit ? null : o.kind, up: o.up, x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }),
  };
}

// ---------------------------------------------------------------- Hứng hoa rơi
export function basketMesh(env) {
  const wood = shared("basket-skin", () => new THREE.MeshStandardMaterial({ map: env.tex.wood.map, normalMap: env.tex.wood.normalMap, vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
  const parts = [];
  const weave = (g, k) => paintColor(plankUV(g, "x", 1), new THREE.Color().setRGB(1.25 * k, 1.05 * k, 0.75 * k));
  for (let i = 0; i < 6; i++) parts.push(weave(new THREE.TorusGeometry(0.2 + i * 0.018, 0.03, 7, 28).rotateX(Math.PI / 2).translate(0, 0.03 + i * 0.048, 0), i % 2 ? 0.85 : 1.1));
  parts.push(weave(new THREE.CylinderGeometry(0.2, 0.19, 0.03, 24).translate(0, 0.02, 0), 0.8), weave(new THREE.TorusGeometry(0.29, 0.022, 7, 26, Math.PI).translate(0, 0.27, 0), 1));
  return new THREE.Mesh(mergeGeometries(parts), wood);
}

function catchGame(env, stage, skin, folk) {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 160), DIST = 7.7, HALF = 2.35, Z = 1.3;
  const cone = mergeGeometries(Array.from({ length: 6 }, (_, i) => solid(new THREE.ConeGeometry(0.17 - i * 0.022, 0.13, 9).rotateY(i), i % 2 ? 0x8a5630 : 0xa56a3c, 0, i * 0.065, 0)));
  const RICH = ["rose.rainbow", "sun.gold", "rose.blue"], items = [];
  // a soft light behind each thing, so it stands out against leaves and sky
  const halo = (name, colour) => shared(`halo-${name}`, () => new THREE.SpriteMaterial({ depthWrite: false, fog: false, toneMapped: false, map: canvasTexture(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 3, 32, 32, 31);
    r.addColorStop(0, colour.replace("A", ".85")); r.addColorStop(0.55, colour.replace("A", ".3")); r.addColorStop(1, colour.replace("A", "0"));
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }) }));
  const HALOS = { flower: halo("white", "rgba(255,255,255,A)"), rich: halo("gold", "rgba(255,214,60,A)"), cone: halo("red", "rgba(255,90,70,A)") };
  let api, girl = null, hold = null, goal = 0, wait = 0, streak = 0, dizzy = 0, caught = 0, clock = 0, sky = 6.4;
  const x = () => girl.position.x - AT.catch;
  function drop(u) {
    const r = Math.random(), kind = r < 0.14 ? "cone" : r > 0.93 ? "rich" : "flower";
    const name = kind === "rich" ? RICH[Math.floor(Math.random() * RICH.length)] : SPECIES[Math.floor(Math.random() * 6)].id;
    const mesh = kind === "cone" ? new THREE.Mesh(cone, skin) : cut(name, undefined, 1);
    mesh.scale.setScalar(kind === "cone" ? 1.7 : name.startsWith("sun") ? 1.35 : 2.1);
    mesh.position.set(AT.catch + between(-1.95, 1.95), sky, Z - 0.1);
    const light = new THREE.Sprite(HALOS[kind]);
    light.scale.setScalar(kind === "rich" ? 1.5 : 1.15);
    stage.scene.add(mesh, light);
    items.push({ mesh, light, kind, v: lerp(2.6, 4.6, u) * between(0.85, 1.15), k: Math.random() * 6, y: sky, x0: mesh.position.x });
  }
  const gone = (i) => { i.mesh.removeFromParent(); i.light.removeFromParent(); };
  const clear = () => items.splice(0).forEach(gone);
  function fill() { // the basket shows how it is going
    const n = Math.min(8, Math.floor(caught / 4));
    while (hold.children.length > n + 1) hold.remove(hold.children.at(-1));
    while (hold.children.length < n + 1) {
      const i = hold.children.length, g = cut(SPECIES[i % 6].id, undefined, 1);
      g.position.set(Math.cos(i * 2.4) * 0.12, -0.06, Math.sin(i * 2.4) * 0.12);
      g.rotation.set(Math.sin(i * 2.4) * 0.5, 0, -Math.cos(i * 2.4) * 0.5);
      hold.add(g);
    }
  }
  return {
    stage, scene: stage.scene, camera,
    fit(aspect) {
      fit(camera, aspect, HALF, DIST, 40, 72);
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * DIST, y = half * 0.76; // her feet near the foot of the picture
      sky = y + half + 0.4;
      camera.position.set(AT.catch, y, Z + DIST);
      camera.lookAt(AT.catch, y, 0);
      camera.updateMatrixWorld(true);
    },
    begin(kit, { hue = 0 } = {}) {
      api = kit;
      if (!girl) {
        girl = folk.person({ hue });
        girl.root.rotation.y = Math.PI;
        hold = new THREE.Group();
        hold.add(basketMesh(env));
        hold.scale.setScalar(0.85);
        hold.position.set(0, 0.42, -0.5);
        girl.root.add(hold);
        stage.scene.add(girl.root);
      }
      girl.setHue(hue);
      girl.position.set(AT.catch, 0, Z);
      clear();
      goal = streak = dizzy = caught = clock = 0;
      wait = 0.1;
      fill();
    },
    update(dt, running, left, all) {
      clock += dt;
      dizzy = Math.max(0, dizzy - dt);
      const u = 1 - left / all;
      if (running && (wait -= dt) <= 0) {
        wait = lerp(0.78, 0.36, u) * between(0.8, 1.2);
        drop(u);
      }
      const step = dizzy > 0 ? 0 : clamp(goal - x(), -7.5 * dt, 7.5 * dt);
      girl.position.x += step;
      girl.root.rotation.y = Math.PI + (dizzy > 0 ? Math.sin(clock * 16) * 0.35 : clamp(step / (dt + 1e-6) / 7.5, -1, 1) * 0.5);
      girl.step(dt, Math.abs(step) * 0.6);
      hold.position.y = 0.42 + Math.sin(clock * 5) * 0.01;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y -= it.v * dt;
        it.mesh.position.set(it.x0 + Math.sin(clock * 1.7 + it.k) * 0.16, it.y, Z - 0.1);
        it.mesh.rotation.set(Math.sin(clock * 2 + it.k) * 0.5, clock * 1.6 + it.k, Math.sin(clock * 1.4 + it.k) * 0.5);
        it.light.position.set(it.mesh.position.x, it.y + (it.kind === "cone" ? 0.3 : 0.55), Z - 0.3);
        const gap = Math.abs(it.mesh.position.x - girl.position.x);
        if (running && dizzy <= 0 && it.y < 0.95 && it.y > 0.35 && gap < 0.5) {
          const top = it.mesh.position.clone().setY(1.75);
          if (it.kind === "cone") {
            streak = 0;
            dizzy = 0.8;
            api.add(-3, top, "Cộp! −3", "red");
            api.sound("bad");
          } else {
            streak += 1;
            caught += 1;
            const n = (it.kind === "rich" ? 5 : 1) * (streak >= 12 ? 2 : 1);
            api.add(n, top, `+${n}`, it.kind === "rich" ? "gold" : "");
            api.sound(it.kind === "rich" ? "coin" : "pop");
            api.fx.burst(top.x, 1.1, Z, it.kind === "rich" ? 16 : 5, 0.25);
            fill();
          }
          api.combo(streak >= 12 ? 2 : 1);
          gone(it);
          items.splice(i, 1);
        } else if (it.y < 0.02) {
          if (it.kind !== "cone" && running) { streak = 0; api.combo(1); }
          api.fx.burst(it.mesh.position.x, 0.1, Z, 3, 0.2);
          gone(it);
          items.splice(i, 1);
        }
      }
    },
    down(px) { this.move(px); },
    move(px) { goal = clamp(((px / innerWidth) * 2 - 1) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * DIST, -2.05, 2.05); },
    key(code, on) { if (on && (code === "KeyA" || code === "ArrowLeft")) goal = clamp(goal - 0.7, -2.05, 2.05); if (on && (code === "KeyD" || code === "ArrowRight")) goal = clamp(goal + 0.7, -2.05, 2.05); },
    end: clear,
    // for the automated test only
    probe: () => ({ me: x(), items: items.map((i) => ({ kind: i.kind, x: i.mesh.position.x - AT.catch, y: i.y, v: i.v })), px: (gx) => 0, edge: Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect * DIST }),
  };
}

// ---------------------------------------------------------------- Ném vòng hoa
function ringsGame(env, stage, skin) {
  const X = AT.rings, camera = new THREE.PerspectiveCamera(55, 1, 0.1, 160);
  const number = (n) => shared(`peg-${n}`, () => new THREE.SpriteMaterial({
    depthWrite: false, fog: false, toneMapped: false,
    map: canvasTexture(128, 80, (g) => {
      g.fillStyle = "#fffaf0"; g.strokeStyle = { 10: "#5cb85a", 20: "#3c9be8", 30: "#f08a2c", 50: "#e8455f" }[n]; g.lineWidth = 8;
      g.beginPath(); g.roundRect(8, 8, 112, 64, 30); g.fill(); g.stroke();
      g.fillStyle = g.strokeStyle; g.font = "900 46px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(n, 64, 43);
    }),
  }));
  const pole = (colour, k) => mergeGeometries([
    solid(new THREE.CylinderGeometry(0.2 * k, 0.24 * k, 0.09, 20), 0xffffff, 0, 0.045, 0), solid(new THREE.CylinderGeometry(0.05 * k, 0.065 * k, 0.62 * k, 14), colour, 0, 0.36 * k, 0),
    ball(0.095 * k, 0, 0.72 * k, 0, 0xffd23f), ...[0.2, 0.42].map((y) => solid(new THREE.TorusGeometry(0.06 * k, 0.018 * k, 6, 16).rotateX(Math.PI / 2), 0xffffff, 0, y * k, 0)),
  ]);
  const pegs = [];
  const peg = (points, x, z, k, colour, swing, speed) => {
    const root = new THREE.Group();
    if (colour === null && env.models.hedgehog) root.add(stand(env.models.hedgehog, { height: 0.5, turn: 0 }));
    else {
      const m = new THREE.Mesh(pole(colour ?? 0xf08a2c, k), skin);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    }
    const tag = new THREE.Sprite(number(points));
    tag.scale.set(0.62, 0.39, 1);
    tag.position.y = colour === null ? 0.92 : 1.08 * k;
    root.add(tag);
    stage.scene.add(root);
    root.position.set(X + x, 0, z);
    pegs.push({ root, points, x, z, swing, speed, k: Math.random() * 6, r: colour === null ? 0.42 : 0.34, walks: colour === null });
  };
  for (const x of [-0.95, 0, 0.95]) peg(10, x, 1.0, 1, 0x5cb85a, 0, 0);
  peg(20, -0.95, -1.2, 1.05, 0x3c9be8, 0.55, 0.9);
  peg(20, 0.95, -1.2, 1.05, 0x3c9be8, 0.55, 0.9);
  peg(30, 0, -2.9, 1, null, 1.5, 0.75);
  peg(50, 0, -5.0, 1.2, 0xe8455f, 1.35, 1.15);

  const COLOURS = [0xff7fa8, 0xffc52e, 0xffffff, 0xb48cff, 0xff8a4a, 0x59c9ff];
  const hoop = mergeGeometries([solid(new THREE.TorusGeometry(0.27, 0.036, 8, 30).rotateX(Math.PI / 2), 0x4f9a35), ...Array.from({ length: 16 }, (_, i) => ball(0.056, Math.cos((i / 16) * TAU) * 0.27, 0.015 + 0.02 * (i % 2), Math.sin((i / 16) * TAU) * 0.27, COLOURS[i % 6], 0.75, 8))]);
  const hand = new THREE.Vector3(X, 0.95, 3.7), rings = [];
  const held = new THREE.Mesh(hoop, skin);
  stage.scene.add(held);
  held.visible = false;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff3b0, toneMapped: false, fog: false }), 14);
  dots.frustumCulled = false;
  dots.visible = false;
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.32, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false, fog: false }));
  spot.visible = false;
  stage.scene.add(dots, spot);

  const O = new THREE.Object3D(), to = new THREE.Vector3();
  let api, clock = 0, from = null, power = 0, ready = 0, streak = 0;
  const path = (k, far, end, out) => out.lerpVectors(hand, end, k).setY(lerp(hand.y, 0.1, k) + Math.sin(k * Math.PI) * (0.9 + far * 1.5));
  function point(px, py) {
    power = clamp((from.y - py) / (innerHeight * 0.3), 0, 1);
    const z = lerp(2.3, -6.0, power), side = clamp((px - from.x) / (Math.min(innerWidth, 560) * 0.34), -1, 1);
    to.set(X + side * (0.35 + (hand.z - z) * 0.27), 0.1, z);
  }
  function preview(on) {
    dots.visible = spot.visible = on && power > 0.05;
    if (!dots.visible) return;
    for (let i = 0; i < 14; i++) {
      path((i + 1) / 15, power, to, O.position);
      O.scale.setScalar(1 + i * 0.05);
      O.updateMatrix();
      dots.setMatrixAt(i, O.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
    spot.position.set(to.x, 0.13, to.z);
  }
  const clear = () => { for (const r of rings.splice(0)) r.mesh.removeFromParent(); };
  return {
    stage, scene: stage.scene, camera,
    fit(aspect) {
      camera.position.set(X, 3.1, 7.3);
      camera.lookAt(X, 0.35, -0.6);
      fit(camera, aspect, 1.95, 7.2, 40, 68);
      camera.updateMatrixWorld(true);
    },
    begin(kit) { api = kit; clear(); clock = ready = streak = 0; from = null; held.visible = true; preview(false); },
    update(dt, running) {
      clock += dt;
      for (const p of pegs) {
        const a = clock * p.speed + p.k, before = p.root.position.x;
        p.root.position.set(X + p.x + Math.sin(a) * p.swing, p.walks ? Math.abs(Math.sin(clock * 9)) * 0.05 : 0, p.z);
        if (p.walks) p.root.rotation.y = p.root.position.x > before ? Math.PI / 2 : -Math.PI / 2;
      }
      ready = Math.max(0, ready - dt);
      held.visible = running && ready <= 0;
      held.position.copy(hand);
      if (from) { held.position.z += power * 0.45; held.position.y -= power * 0.12; }
      held.rotation.set(0.35, clock * 0.8, 0);
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.t += dt;
        if (r.t < r.long) {
          path(r.t / r.long, r.far, r.to, r.mesh.position);
          r.mesh.rotation.set(0.25 * Math.sin(r.t * 9), r.t * 9, 0.2 * Math.cos(r.t * 8));
          continue;
        }
        if (!r.landed) {
          r.landed = true;
          const p = pegs.filter((q) => Math.hypot(q.root.position.x - r.to.x, q.z - r.to.z) < q.r).sort((a, b) => b.points - a.points)[0];
          r.peg = p;
          if (p && api.running()) {
            const bonus = Math.min(4, streak) * 5;
            streak += 1;
            api.add(p.points + bonus, new THREE.Vector3(p.root.position.x, 1.35, p.z), `+${p.points + bonus}${bonus ? " liên hoàn!" : ""}`, p.points >= 30 ? "gold" : "");
            api.sound(p.points >= 30 ? "rare" : "good");
            api.fx.burst(p.root.position.x, 0.6, p.z, 16, 0.4);
          } else streak = 0;
        }
        r.mesh.rotation.set(0, r.mesh.rotation.y, 0);
        if (r.peg) r.mesh.position.set(r.peg.root.position.x, Math.max(0.14, r.peg.root.position.y + 0.72 - (r.t - r.long) * 3), r.peg.z);
        else r.mesh.position.set(r.to.x, 0.1, r.to.z);
        const gone = r.t - r.long - 1.1;
        if (gone > 0) r.mesh.scale.setScalar(Math.max(0.01, 1 - gone * 4));
        if (gone > 0.25) { r.mesh.removeFromParent(); rings.splice(i, 1); }
      }
    },
    down(px, py) { if (ready <= 0) { from = { x: px, y: py }; power = 0; } },
    move(px, py) { if (from) { point(px, py); preview(true); } },
    up(px, py) {
      if (!from) return;
      point(px, py);
      from = null;
      preview(false);
      if (power < 0.05 || ready > 0) return;
      const mesh = new THREE.Mesh(hoop, skin);
      mesh.castShadow = false;
      mesh.position.copy(hand);
      stage.scene.add(mesh);
      rings.push({ mesh, to: to.clone(), far: power, long: 0.5 + power * 0.32, t: 0 });
      ready = 0.32;
      api.sound("whoosh");
    },
    end() { held.visible = false; preview(false); from = null; },
    // for the automated test only: where the finger must go for a ring to meet a peg
    probe: () => pegs.map((p) => {
      const need = (2.3 - p.z) / 8.3, fly = 0.5 + need * 0.32, x = p.x + Math.sin((clock + fly) * p.speed + p.k) * p.swing;
      return { points: p.points, dx: (x / (0.35 + (hand.z - p.z) * 0.27)) * Math.min(innerWidth, 560) * 0.34, dy: -need * innerHeight * 0.3 };
    }),
  };
}

// ---------------------------------------------------------------- Nhớ bó hoa
// Played at the arranging table, with the flowers to choose from in a tray below.
export function memoryGame(studio, pictures) {
  let api, round = 0, lives = 3, want = [], chosen = [], tiles = [], phase = "", t = 0;
  const all = [...SPECIES.map((f) => f.id), ...CROSSES.map((c) => c.id)];
  const count = () => Math.min(5, 2 + Math.floor((round + 1) / 2));
  const size = () => Math.min(9, 6 + Math.floor(round / 3) * 3);
  const shuffle = (list) => [...list].sort(() => Math.random() - 0.5);
  function tray() {
    api.tray(phase === "look" ? [h("div", { class: "note" }, `Nhớ kỹ ${want.length} bông này!`)] : [
      h("div", { class: "note" }, phase === "pick" ? `Chọn lại ${want.length} bông vừa thấy (${chosen.length}/${want.length})  ${"❤️".repeat(lives)}` : phase === "right" ? "Đúng rồi! 🎉" : "Sai mất rồi, đây mới là bó mẫu"),
      h("div", { class: "grid" }, ...tiles.map((k) => {
        const on = chosen.includes(k);
        return h("button", { class: `tile ${on ? "on" : ""}`, "data-kind": k, onclick: () => tap(k) }, h("img", { alt: "", src: pictures(k) }));
      })),
    ]);
  }
  function deal() {
    // later rounds ask for flowers that look alike
    const like = shuffle(all.filter((k) => k.split(".")[0] === ["rose", "tulip", "mum", "daisy", "sun"][round % 5]));
    const pool = round < 2 ? shuffle(all.slice(0, 6)) : [...like.slice(0, Math.min(like.length, 2 + Math.floor(round / 2))), ...shuffle(all).filter((k) => !like.includes(k))];
    tiles = shuffle(pool.slice(0, size()));
    want = shuffle(tiles).slice(0, count());
    chosen = [];
    phase = "look";
    t = Math.max(1.1, 2.6 - round * 0.16) + want.length * 0.12;
    studio.set(want, 0);
    api.redraw();
    tray();
  }
  function tap(k) {
    if (phase !== "pick" || !api.running()) return;
    if (chosen.includes(k)) chosen = chosen.filter((x) => x !== k);
    else if (chosen.length < want.length) chosen.push(k);
    api.sound("tick");
    studio.set(chosen, 0);
    api.redraw();
    if (chosen.length === want.length) {
      const right = want.every((x) => chosen.includes(x));
      phase = right ? "right" : "wrong";
      t = right ? 0.8 : 1.7;
      if (right) {
        api.add(1, null, "Chính xác!", "gold");
        api.sound("rare");
        api.fx.burst(0, 0.6, 0.2, 24, 0.35);
      } else {
        lives -= 1;
        api.sound("bad");
        studio.set(want, 0);
        api.redraw();
      }
    }
    tray();
  }
  return {
    scene: studio.scene, camera: studio.camera, studio,
    fit(aspect) { if (innerHeight <= 520) studio.frame(aspect, 0, Math.min(0.6, 396 / innerWidth)); else studio.frame(aspect, 0.3); },
    begin(kit) { api = kit; round = 0; lives = 3; phase = ""; studio.set([], 0); api.tray([h("div", { class: "note" }, "Chuẩn bị nhìn thật kỹ…")]); },
    update(dt, running) {
      if (!running) return;
      if (!phase) return deal();
      if (phase === "pick") return;
      if ((t -= dt) > 0) return;
      if (phase === "look") { phase = "pick"; studio.set([], 0); api.redraw(); tray(); }
      else if (phase === "right") { round += 1; deal(); }
      else if (lives <= 0) api.over({}, 0.2);
      else deal();
    },
    end() { api?.tray(null); },
    // for the automated test only
    probe: () => ({ phase, want, chosen, lives }),
  };
}
