// The game: renderer and cameras, the player, moving between places, and what the hands can do.
import * as THREE from "three";
import { SPECIES, between } from "./flora.js";
import { reach } from "./plants.js";
import { glintPixels } from "./rose.js";
import { loadModels } from "./models.js";
import { time, paintSurfaces, makeSky, makePost } from "./gfx.js";
import { BEDS, buildGarden, buildSquare, buildMeadow, buildStudio } from "./areas.js";
import { makeBeds, PER_BED } from "./beds.js";
import { makeFolk } from "./folk.js";
import { makeEffects } from "./fx.js";
import { createRules, neighbourById, flowerName, BUTTERFLIES } from "./rules.js";
import { CROSSES, CROWN, JEWELS, OPENS, DECOR, LANDS, RANKS, contestById, crossById } from "./catalog.js";
import { makePeople, free, EMOTES } from "./people.js";
import { makeUI, $, h } from "./ui.js";
import { makePanels } from "./panels.js";
import { connect } from "./online.js";
import { makeArena } from "./arena.js";
import { makeSound } from "./sound.js";
import { makeSnapper, makeAlbum } from "./snap.js";
import { makeDecor, makeYard } from "./decor.js";
import { makeBuild } from "./build.js";
import { makeGuide, makeBees } from "./guide.js";
import { makeFair } from "./fair.js";

const GROW_SECONDS = 4;
const BACK = 4.8; // how far behind the player the camera keeps
const PLACES = { garden: "Vườn nhà", square: "Quảng trường hoa", meadow: "Đồng bướm" };

function start(saved, models) {
  // ---------- renderer ----------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  } catch {
    $("load").textContent = "Máy này không mở được đồ họa 3D (WebGL).";
    return;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // shadows change only when a bed or the place changes
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  document.body.prepend(renderer.domElement);

  const env = { renderer, models, tex: paintSurfaces(renderer), sky: makeSky(renderer) };
  const rules = createRules(saved);
  const s = rules.s;
  const folk = makeFolk(env);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 220);

  let where = "garden", current = null, busy = false, line_ = null;
  const stages = new Map();
  const fx = makeEffects(() => current.scene);
  let panels = null, studio = null, inStudio = false;
  const ui = makeUI({ onView: setView, onOpen: (kind) => panels.open(kind), onClose: closeStudio });
  const people = makePeople({ folk, rules, ui, fx });
  const sound = makeSound(() => s.mute);
  const snapper = makeSnapper(renderer, () => current.scene), decor = makeDecor(env);
  // a small picture of each flower's bloom, taken when first asked for
  // (or, asked for as "face:0.45:#ff4f7b:3", of a player: dress, hat and ears)
  const album = makeAlbum((kind) => {
    if (!kind.startsWith("face:")) return snapper.flower(kind);
    const [, hue, hat, who] = kind.split(":");
    return snapper.face(folk.person({ hue: Number(hue), hat: hat || null, who: Number(who) }).root, true);
  }), picture = album.get;
  const open = (kind, arg) => {
    if (kind === "decorate") return decorate(arg);
    if (kind === "race" || kind === "shop" || kind === "quests") rules.newDay?.();
    panels.open(kind, arg);
  };

  // ---------- the player ----------
  const me = folk.person({ hue: s.hue, can: true, shadow: "flat" });
  const pet = folk.pet();
  const hands = folk.hands();
  camera.add(hands.group);
  let bubble = "", bubbleFor = 0, gesture = null, gestureCount = 0;

  // ---------- places ----------
  function stageFor(name, arg) {
    const key = name === "visit" ? `visit:${arg}` : name;
    if (!stages.has(key)) {
      const tools = { go: travel, open };
      const stage = name === "garden" ? buildGarden(env, { ...tools, land: s.land })
        : name === "visit" ? buildGarden(env, { ...tools, guest: neighbourById[arg] })
        : name === "square" ? buildSquare(env, tools)
        : buildMeadow(env, tools);
      if (name === "garden" || name === "visit") stage.beds = makeBeds(env, stage);
      if (name === "visit") stage.start = { x: 0, z: 4.6, a: 0 };
      if (name === "garden") {
        stage.yard = makeYard(env, stage, decor, s.decor);
        stage.bees = makeBees(stage, env);
      }
      stages.set(key, stage);
      thin(stage);
    }
    return stages.get(key);
  }

  let visiting = null;
  const bedList = () => (where === "visit" ? rules.gardenOf(visiting) : s.beds);
  const want = (bed) => {
    if (where === "visit") return bed.stage === 4 ? "steal" : bed.thirsty && !bed.wet ? "water" : null;
    return bed.stage === 0 ? "sow" : bed.stage === 4 ? "pick" : bed.wet ? null : "water";
  };
  function showBeds() {
    current.beds?.show(bedList(), want);
    current.bees?.set(rules.matches());
  }

  function enter(name, arg) {
    const stage = stageFor(name, arg);
    if (current && current !== stage) {
      // a shadow map is large; a place left behind gives its own back
      current.sun.shadow.map?.dispose();
      current.sun.shadow.map = null;
    }
    fx.clear();
    current = stage;
    stage.unsorted = true;
    where = name;
    visiting = name === "visit" ? arg : null;
    stage.scene.add(me.root, camera);
    if (pet) stage.scene.add(pet.root);
    const at = stage.start;
    me.position.set(at.x, 0, at.z);
    yaw = me.root.rotation.y = at.a;
    pitch = view === "first" ? -0.38 : -0.42;
    pet?.root.position.set(at.x + 0.6, 0, at.z + 0.4);
    walkGoal = null;
    armed = false;
    post.show(stage.scene, camera);
    people.enter(name, stage, arg);
    showBeds();
    renderer.shadowMap.needsUpdate = true;
    $("place").textContent = name === "visit" ? `Vườn ${neighbourById[arg].name}` : PLACES[name];
    document.body.classList.toggle("garden", name === "garden");
    document.body.classList.toggle("visit", name === "visit");
    $("seeds").classList.toggle("hidden", name !== "garden");
    const social = name !== "garden";
    $("emote").classList.toggle("hidden", !social);
    $("emotes").classList.add("hidden");
    camera.position.set(at.x + Math.sin(at.a) * 4, 2.6, at.z + Math.cos(at.a) * 4);
    blend.t = 1;
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frameDone = () => new Promise((r) => requestAnimationFrame(() => r()));
  // Does something slow behind a green curtain.
  async function curtain(text, run) {
    if (busy) return;
    busy = true;
    ui.close();
    stickEnd();
    $("veil").textContent = text;
    $("veil").classList.add("show");
    await wait(260);
    try {
      await run();
      if (!playing()) {
        placeCamera(1);
        camera.updateMatrixWorld(true);
      }
      post.render(); // new shaders are built behind the veil
      await frameDone();
    } finally {
      $("veil").classList.remove("show");
      busy = false;
    }
  }
  async function travel(name, arg) {
    if (busy || playing() || (name === where && arg === (visiting ?? undefined))) return;
    build.close();
    await curtain(name === "visit" ? `Sang vườn ${neighbourById[arg].name}…` : `${PLACES[name]}…`, () => {
      enter(name, arg);
      if (name === "visit") {
        const friend = s.friends[arg], today = new Date().toDateString();
        if (friend.seen !== today) {
          friend.seen = today;
          rules.did("visit");
        }
        const who = neighbourById[arg];
        ui.toast(people.state().home ? `${who.name} đang ở nhà. Muốn hái trộm thì đợi lúc 🎵` : `${who.name} đi vắng, coi chừng bé nhím canh vườn`, 3.6);
      }
    });
  }

  // ---------- cameras ----------
  const post = makePost(renderer, new THREE.Scene(), camera);
  let view = "behind";
  let yaw = 0, pitch = -0.42; // yaw 0 looks toward -z
  const blend = { t: 1, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 60 };
  const goal = new THREE.PerspectiveCamera();
  function setView(next) {
    for (const b of $("cammenu").querySelectorAll("[data-view]")) b.classList.toggle("on", b.dataset.view === next);
    if (next === view) return;
    blend.t = 0;
    blend.pos.copy(camera.position);
    blend.quat.copy(camera.quaternion);
    blend.fov = camera.fov;
    view = next;
    $("stick").classList.toggle("hidden", next === "top");
    showHint(next === "top" ? "Chạm vào chỗ muốn đến" : "Vuốt để xoay · cần gạt để đi");
    if (next !== "top") { yaw = me.root.rotation.y; pitch = next === "first" ? -0.38 : -0.42; }
    walkGoal = null;
    stickEnd();
  }
  let hintTimer = 0;
  function showHint(text) {
    $("hint").textContent = text;
    $("hint").classList.remove("hidden");
    hintTimer = 4;
  }

  // Would the camera be inside something tall there?
  const buried = (x, z) =>
    (current.tall ?? []).some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r) ||
    ((where === "square" || where === "meadow") && Math.hypot(x, z) > 10.6);

  function placeCamera(dt) {
    const aspect = camera.aspect;
    const p = me.position;
    if (view === "top") {
      goal.fov = 30;
      const tanV = Math.tan(THREE.MathUtils.degToRad(15)), tilt = THREE.MathUtils.degToRad(52);
      const beds = where === "garden" || where === "visit";
      const dist = beds ? Math.max(29, 4.75 / (tanV * aspect)) : Math.max(21, 5.2 / (tanV * aspect));
      const target = beds ? new THREE.Vector3(0, 0, -2.2) : new THREE.Vector3(THREE.MathUtils.clamp(p.x, -5, 5), 0, THREE.MathUtils.clamp(p.z, -6, 6));
      goal.position.set(target.x, Math.sin(tilt) * dist, target.z + Math.cos(tilt) * dist);
      goal.lookAt(target);
      current.scene.fog.near = 60; current.scene.fog.far = 200;
    } else {
      // keep at least about 40 degrees of width on a narrow phone screen
      const vfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(20)) / aspect));
      goal.fov = THREE.MathUtils.clamp(vfov, 56, view === "first" ? 76 : 68);
      current.scene.fog.near = 18; current.scene.fog.far = 95;
      if (view === "first") {
        goal.position.set(p.x - Math.sin(yaw) * 0.1, 1.42, p.z - Math.cos(yaw) * 0.1);
        goal.rotation.set(pitch, yaw, 0, "YXZ");
      } else {
        let back = BACK;
        while (back > 1.8 && buried(p.x + Math.sin(yaw) * back, p.z + Math.cos(yaw) * back)) back -= 0.25;
        const high = THREE.MathUtils.clamp(2.8 + (-pitch - 0.42) * 3, 1.3, 5.2) + (BACK - back) * 0.6;
        goal.position.set(p.x + Math.sin(yaw) * back, high, p.z + Math.cos(yaw) * back);
        goal.lookAt(p.x - Math.sin(yaw) * 2.2, 0.85, p.z - Math.cos(yaw) * 2.2);
      }
    }
    blend.t = Math.min(1, blend.t + dt / 0.7);
    const u = blend.t * blend.t * (3 - 2 * blend.t);
    camera.position.lerpVectors(blend.pos, goal.position, u);
    camera.quaternion.slerpQuaternions(blend.quat, goal.quaternion, u);
    camera.fov = blend.fov + (goal.fov - blend.fov) * u;
    camera.updateProjectionMatrix();
    me.root.visible = !(view === "first" && u > 0.6);
    hands.group.visible = view === "first" && u > 0.6;
    post.tilt(view === "top" ? u : 1 - u);
  }

  // ---------- movement ----------
  const move = { x: 0, y: 0 };
  const keys = new Set();
  let walkGoal = null; // { x, z, then }
  let stride = 0, armed = true;
  function walk(dt) {
    const p = me.position;
    let dx = 0, dz = 0, speed = 2.5;
    if (view === "top") {
      if (walkGoal && (walkGoal.time = (walkGoal.time ?? 0) + dt) > 6) walkGoal = null;
      if (walkGoal) {
        let { x, z } = walkGoal;
        // in a garden, go along the middle path first, so beds are never in the way
        if ((where === "garden" || where === "visit") && Math.abs(p.z - z) > 0.08) {
          if (Math.abs(p.x) > 0.08) { x = 0; z = p.z; } else x = 0;
        }
        dx = x - p.x;
        dz = z - p.z;
        speed = 6;
        if (Math.hypot(p.x - walkGoal.x, p.z - walkGoal.z) < 0.14) {
          const then = walkGoal.then;
          walkGoal = null;
          dx = dz = 0;
          then?.();
        }
      }
    } else if (!ui.open) {
      const fx_ = move.x + (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
      const fy = move.y + (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
      dx = Math.cos(yaw) * fx_ - Math.sin(yaw) * fy;
      dz = -Math.sin(yaw) * fx_ - Math.cos(yaw) * fy;
      speed *= Math.min(1, Math.hypot(fx_, fy));
    }
    const len = Math.hypot(dx, dz);
    const moving = len > 1e-4 && speed > 0;
    let walked = 0;
    if (moving) {
      let step = Math.min(speed * dt, view === "top" ? len : Infinity);
      const ux = dx / len, uz = dz / len;
      if (view !== "top") {
        const bx = p.x, bz = p.z;
        if (free(current, p.x + ux * step, p.z)) p.x += ux * step;
        if (free(current, p.x, p.z + uz * step)) p.z += uz * step;
        step = Math.hypot(p.x - bx, p.z - bz);
      } else if (where === "garden" || where === "visit" || free(current, p.x + ux * step, p.z + uz * step)) {
        p.x += ux * step;
        p.z += uz * step;
      } else {
        // step round whatever is in the way
        const base = Math.atan2(uz, ux);
        const turn = [0.7, -0.7, 1.4, -1.4].find((o) => free(current, p.x + Math.cos(base + o) * step, p.z + Math.sin(base + o) * step));
        if (turn === undefined) walkGoal = null;
        else {
          p.x += Math.cos(base + turn) * step;
          p.z += Math.sin(base + turn) * step;
        }
      }
      me.face(view === "first" ? yaw : Math.atan2(-dx, -dz), dt);
      walked = step;
      stride += step * 7;
    } else if (view === "first") me.root.rotation.y = yaw;
    me.step(dt, walked);
    const going = walked > 0 ? 1 : 0;
    hands.group.position.set(Math.sin(stride) * 0.008 * going, Math.abs(Math.cos(stride)) * 0.012 * going + Math.sin(time.value * 1.8) * 0.003, 0);
    me.root.updateMatrixWorld(true);
    if (pet) {
      const [side, back] = view === "first" ? [0.45, -1.25] : [0.62, 0.3];
      const a = me.root.rotation.y;
      pet.follow(dt, p.x + Math.cos(a) * side + Math.sin(a) * back, p.z - Math.sin(a) * side + Math.cos(a) * back, camera.position);
    }
    // walking into an arch takes you through it
    const gate = current.spots.find((spot) => spot.portal && Math.hypot(p.x - spot.x, p.z - spot.z) < 0.6);
    if (!gate) armed ||= !current.spots.some((spot) => spot.portal && Math.hypot(p.x - spot.x, p.z - spot.z) < 1.1);
    else if (armed && moving && !busy) {
      armed = false;
      walkGoal = null;
      stickEnd();
      gate.run();
    }
  }

  // ---------- what can be done from here ----------
  // the bed the action button works on: close by and in front
  function targetBed() {
    if (!current.beds) return -1;
    const p = me.position;
    let best = -1, score = Infinity;
    BEDS.forEach((b, i) => {
      const dx = THREE.MathUtils.clamp(p.x, b.x - b.w / 2, b.x + b.w / 2) - p.x;
      const dz = THREE.MathUtils.clamp(p.z, b.z - b.d / 2, b.z + b.d / 2) - p.z;
      const gap = Math.hypot(dx, dz);
      if (gap > 1.3) return;
      const toX = b.x - p.x, toZ = b.z - p.z;
      const facing = (-Math.sin(yaw) * toX - Math.cos(yaw) * toZ) / Math.hypot(toX, toZ);
      const s2 = gap - facing * 0.8;
      if (s2 < score) { score = s2; best = i; }
    });
    return best;
  }
  function bedAction(b) {
    const bed = bedList()[b];
    if (where === "visit") {
      const w = want(bed);
      if (w === "steal") return { icon: "steal", label: "Hái trộm", run: () => actBed(b) };
      if (w === "water") return { icon: "water", label: "Tưới giúp", run: () => actBed(b) };
      return { icon: "wait", label: "Đang lớn", off: true };
    }
    if (bed.stage === 0) return { icon: "sow", label: "Gieo", run: () => actBed(b) };
    if (bed.stage === 4) return { icon: "pick", label: rules.matches().some((m) => m[0] === b || m[1] === b) ? "Hái + lai" : "Hái", run: () => actBed(b) };
    if (!bed.wet) return { icon: "water", label: "Tưới", run: () => actBed(b) };
    return { icon: "wait", label: "Đang lớn", off: true };
  }
  function meadowAction() {
    const p = me.position;
    if (where !== "meadow") return null;
    const bug = current.flutter.find((b) => b.body.visible && Math.hypot(b.body.position.x - p.x, b.body.position.z - p.z) < 1.8);
    if (bug) return { icon: "butterfly", label: "Bắt bướm", run: () => catchBug(bug) };
    const patch = current.patches.find((q) => time.value >= q.away && Math.hypot(q.x - p.x, q.z - p.z) < 1.4);
    if (patch) return { icon: "flower", label: "Hái hoa dại", run: () => gather(patch) };
    return null;
  }
  function action() {
    const p = me.position;
    const person = people.near(p.x, p.z);
    if (person?.thief) return { icon: "steal", label: "Bắt quả tang", run: () => people.catchThief() };
    const wild = meadowAction();
    if (wild) return wild;
    const b = targetBed();
    const bed = b >= 0 ? { ...bedAction(b), bed: b } : null;
    if (bed && !bed.off) return bed;
    // a place one stands at comes before someone strolling past (their name can still be tapped)
    if (where === "square" && rules.story()?.event === "festival" && !rules.story().ready && Math.hypot(p.x, p.z) < 3.4) return { icon: "star", label: "Khai mạc", run: festival };
    const spot = current.spots.find((q) => !(q.portal && where === "garden" && bed) && Math.hypot(q.x - p.x, q.z - p.z) < q.r);
    if (spot) return { icon: spot.icon, label: spot.label, run: spot.run };
    if (person) return { icon: "wave", label: neighbourById[person.id].name, run: () => open("person", person.id) };
    return bed;
  }

  function actBed(b) {
    if (busy) return;
    const beds = bedList(), bed = beds[b], spot = BEDS[b];
    const pourAt = () => {
      const to = new THREE.Vector3(spot.x, 0.25, spot.z);
      if (view !== "first") {
        // pour towards the can's side, where the gardener's own back does not hide it
        to.x = THREE.MathUtils.clamp(to.x - Math.cos(me.root.rotation.y) * 0.75, spot.x - 0.9, spot.x + 0.9);
        to.z = THREE.MathUtils.clamp(to.z + Math.sin(me.root.rotation.y) * 0.75, spot.z - 0.6, spot.z + 0.6);
      }
      if (view === "first") fx.water(to, { can: hands.can, grip: hands.grip, fine: true, origin: me.position });
      else fx.water(to, { can: me.can, origin: me.position });
    };
    const take = (kind, n) => fx.fly(Array.from({ length: n }, (_, i) => current.beds.spots[b][(i * 4 + 1) % PER_BED]), kind, me.position);

    if (where === "visit") {
      const friend = s.friends[visiting];
      if (bed.stage === 4) {
        if (friend.stolen >= 3) return ui.toast("Hái trộm nhiều quá bạn ấy buồn đó, để lần sau");
        const caughtBy = people.witness(me.position.x, me.position.z);
        if (caughtBy) {
          const fine = Math.min(s.coins, caughtBy === "owner" ? 15 : 8);
          s.coins -= fine;
          if (caughtBy === "owner") {
            people.scold();
            rules.befriend(visiting, -1);
            ui.toast(`Bị bắt quả tang! Đền ${fine} xu, mất 1 tim`, 3);
          } else ui.toast(`Nhím canh vườn kêu toáng lên! Đánh rơi ${fine} xu`, 3);
          friend.stolen += 1;
          rules.changed();
        } else {
          friend.stolen += 1;
          rules.add(bed.kind, 3);
          take(bed.kind, 3);
          fx.burst(spot.x, 0.45, spot.z, 10);
          ui.toast(`Hái trộm được 3 bông ${flowerName(bed.kind)} 🤫`);
          Object.assign(bed, { stage: 3, thirsty: false });
          rules.did("steal");
        }
      } else if (bed.thirsty && !bed.wet) {
        Object.assign(bed, { wet: true, left: GROW_SECONDS, thirsty: false });
        pourAt();
        s.coins += 5;
        rules.befriend(visiting, 1);
        rules.did("help");
        ui.toast("Tưới giúp bạn: +5 xu, +1 tim");
      } else return;
    } else if (bed.stage === 0) {
      const { kind, mystery } = rules.sow(bed);
      current.beds.pop(b);
      fx.burst(spot.x, 0.25, spot.z, 10);
      sound.play("pop");
      ui.toast(mystery ? "Đã gieo hạt lạ… nở ra hoa gì đây?" : `Đã gieo ${flowerName(kind)}`);
    } else if (bed.stage === 4) {
      take(bed.kind, 6);
      fx.burst(spot.x, 0.45, spot.z);
      const got = rules.pick(b);
      sound.play(got.cross ? "rare" : "coin");
      ui.toast(got.cross ? `Ong thụ phấn! Được hạt ${got.cross.name} ✨` : got.missed ? `Hái ${PER_BED} bông. Lần này ong chưa thụ phấn, dễ được hơn ở lần sau` : got.back ? `Hái ${PER_BED} bông ${flowerName(got.kind)}, giữ lại được 1 hạt` : `Hái ${PER_BED} bông ${flowerName(got.kind)} vào giỏ`, got.cross || got.missed ? 3.4 : 2);
    } else if (!bed.wet) {
      bed.wet = true;
      bed.left = GROW_SECONDS * rules.growth(bed.kind);
      pourAt();
      rules.did("water");
    } else return ui.toast("Cây đang lớn, chờ chút");
    showBeds();
  }

  function catchBug(bug) {
    const info = BUTTERFLIES.find((x) => x.id === bug.kind);
    bug.away = time.value + 25;
    fx.burst(bug.body.position.x, bug.body.position.y, bug.body.position.z, 18, 0.25);
    const first = rules.caught(bug.kind);
    ui.toast(first ? `Bướm mới! ${info.name}, +25 xu` : `Bắt được ${info.name}, +5 xu`, 2.6);
  }
  function gather(patch) {
    patch.away = time.value + 30;
    const opened = SPECIES.filter((f) => rules.isOpen(f.id)), kind = opened[Math.floor(Math.random() * opened.length)].id, n = 2 + Math.floor(Math.random() * 3);
    fx.fly(Array.from({ length: n }, (_, i) => ({ x: patch.x + between(-0.3, 0.3), y: 0, z: patch.z + between(-0.3, 0.3), turn: i })), kind, me.position);
    fx.burst(patch.x, 0.4, patch.z, 14, 0.35);
    rules.add(kind, n);
    rules.did("wild");
    sound.play("pop");
    // now and then a seed nobody can name lies in the grass
    if (Math.random() < 0.12) {
      s.strange += 1;
      rules.changed();
      ui.toast("Tìm được 1 hạt lạ trong cỏ! 🌱", 3);
    } else ui.toast(`Hái được ${n} bông ${flowerName(kind)}`);
  }

  // The last step of the story: the festival opens over the square.
  let festive = 0, nextShell = 0;
  function festival() {
    festive = 16;
    sound.music(true);
    say("🎉");
    people.emoteNear(me.position.x, me.position.z, "laugh");
    ui.toast("Lễ hội hoa bắt đầu! 🎆", 4);
    rules.did("festival");
  }
  function celebrate(dt) {
    if (festive <= 0) return;
    festive -= dt;
    if ((nextShell -= dt) <= 0 && where === "square") {
      nextShell = between(0.25, 0.6);
      const a = yaw + between(-0.32, 0.32), far = between(8, 11);
      fx.firework(me.position.x - Math.sin(a) * far, between(3.8, 6.4), me.position.z - Math.cos(a) * far, [0xff5a7d, 0xffc52e, 0x55c8ff, 0x9dff70, 0xc79bff, 0xffffff][Math.floor(Math.random() * 6)]);
      sound.play("boom");
    }
    if (festive <= 0) sound.music(false);
  }

  // ---------- decorating ----------
  async function decorate(tab) {
    if (where !== "garden") await travel("garden");
    ui.close();
    stickEnd();
    if (where === "garden") build.open(typeof tab === "string" ? tab : undefined);
  }
  // More land: the garden is laid out again, larger. What the old one held on the card is let go.
  function regrow() {
    curtain("Đang mở đất…", () => {
      const old = stages.get("garden");
      stages.delete("garden");
      build.close();
      enter("garden");
      me.position.set(0, 0, LANDS[s.land].end - 2.6);
      yaw = me.root.rotation.y = 0;
      old.scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        else if (o.isMesh) o.geometry.dispose();
      });
      old.sun.shadow.map?.dispose();
      sound.play("win");
      ui.toast("Vườn rộng thêm rồi! 🎉", 3);
    });
  }

  // ---------- hands for the sheets ----------
  const cheer = () => fx.burst(me.position.x, 1.3, me.position.z, 18, 0.5);
  function say(text) {
    bubble = text;
    bubbleFor = 3;
  }
  function frameStudio() {
    const aspect = innerWidth / Math.max(1, innerHeight);
    if (innerHeight <= 520) studio.frame(aspect, 0, Math.min(0.6, 396 / innerWidth));
    else studio.frame(aspect, 0.46);
  }
  function showStudio(stems, wrap) {
    studio ??= buildStudio(env);
    if (!inStudio) {
      inStudio = true;
      document.body.classList.add("studio");
      post.show(studio.scene, studio.camera);
      post.tilt(0);
    }
    studio.set(stems, wrap);
    frameStudio();
    renderer.shadowMap.needsUpdate = true;
  }
  function closeStudio() {
    if (!inStudio) return;
    inStudio = false;
    document.body.classList.remove("studio");
    post.show(current.scene, camera);
    renderer.shadowMap.needsUpdate = true;
  }
  const steady = () => { showBeds(); renderer.shadowMap.needsUpdate = true; };
  const build = makeBuild({
    rules, ui, sound, decor, snapper, camera, fx, yard: () => current.yard, scene: () => current.scene, redraw: steady, grow: regrow,
    leave: () => {
      // never left standing inside something just set down
      if (!free(current, me.position.x, me.position.z)) me.position.set(0, 0, 3.6);
      blend.t = 0;
      blend.pos.copy(camera.position);
      blend.quat.copy(camera.quaternion);
      blend.fov = camera.fov;
    },
  });
  const fair = makeFair({
    env, folk, rules, sound, pictures: picture, curtain,
    studio: () => (studio ??= buildStudio(env)),
    hue: () => s.hue,
    redraw: () => { renderer.shadowMap.needsUpdate = true; },
    show: (scene, view_, stage) => {
      current.sun.shadow.map?.dispose();
      current.sun.shadow.map = null;
      post.show(scene, view_);
      post.tilt(0);
      ui.labels([], camera);
      if (stage) { thin(stage); view_.updateMatrixWorld(true); stage.sort(view_, true); }
      renderer.shadowMap.needsUpdate = true;
    },
    leave: () => {
      if (fairStage) { fairStage.sun.shadow.map?.dispose(); fairStage.sun.shadow.map = null; }
      post.show(current.scene, camera);
      current.unsorted = true;
      steady();
      hud();
      setTimeout(() => open("fair"), 350);
    },
  });
  let fairStage = null;
  const arena = makeArena({
    env, folk, rules, sound, snapper, album, curtain, ui,
    picture: (kind) => { const img = album.img(kind); if (!img.src) img.src = picture(kind); return img; },
    line: () => line_,
    redraw: () => { renderer.shadowMap.needsUpdate = true; },
    show: (scene, view_, stage) => {
      if (arenaStage && arenaStage !== stage) { arenaStage.sun.shadow.map?.dispose(); arenaStage.sun.shadow.map = null; }
      if (!arenaStage) { current.sun.shadow.map?.dispose(); current.sun.shadow.map = null; ui.labels([], camera); post.tilt(0); }
      if (arenaStage === stage) return;
      arenaStage = stage;
      post.show(scene, view_);
      thin(stage);
      stage.sort?.(view_, true);
      renderer.shadowMap.needsUpdate = true;
    },
    leave: () => {
      if (arenaStage) { arenaStage.sun.shadow.map?.dispose(); arenaStage.sun.shadow.map = null; }
      arenaStage = null;
      post.show(current.scene, camera);
      current.unsorted = true;
      sent = "";
      steady();
      hud();
      setTimeout(() => { if (guide.idle && !playing()) open("arena"); }, 350);
    },
  });
  let arenaStage = null;
  const playing = () => fair.on || arena.on;
  const guide = makeGuide({
    rules, sound, snapper, folk, picture, open, travel,
    busy: () => busy,
    place: () => ({ where, stage: current, x: me.position.x, z: me.position.z, beds: bedList(), bodies: () => people.state().at }),
  });
  panels = makePanels({
    rules, ui, sound, flower: album.img, play: (id) => fair.open(id), decorate, guide, go: travel, cheer, studio: showStudio,
    where: () => where,
    arena: { open: arena.open, lobbies: arena.lobbies, people: () => (line_?.count ?? 1) - 1, face: arena.face, ask: () => askTable() },
    dress: (hue) => me.setHue(hue),
    greet: (id) => { say(EMOTES.wave); people.greet(id); },
    thank: (id, hearts) => { say(EMOTES.flower); people.thank(id, hearts); ui.toast(`Đã tặng ${neighbourById[id].name}: ♥ +${hearts}`); },
  });

  // ---------- seed bar, with a picture of each flower ----------
  let seedsShown = "";
  function seedBar() {
    const owned = [...(s.strange ? ["strange"] : []), ...[CROWN, ...JEWELS].map((c) => c.id).filter(rules.hasJewel), ...CROSSES.map((c) => c.id).filter((id) => s.seeds[id] > 0)];
    const key = JSON.stringify([s.seed, s.strange, owned.map((id) => s.seeds[id]), owned, s.level]);
    if (key === seedsShown) return;
    seedsShown = key;
    const make = (id, name, img, count) => h("button", {
      class: `${id === s.seed ? "on" : ""} ${rules.canSow(id) ? "" : "locked"}`, "data-seed": id, onclick: () => {
        if (!rules.canSow(id)) return ui.toast(`${name} mở ở cấp ${OPENS[id]}`);
        rules.choose(id);
        ui.toast(id === "strange" ? "Chọn hạt lạ. Gieo xem nở ra gì!" : `Chọn hạt ${name}. Đến luống trống để gieo`);
      },
    }, img, h("span", {}, rules.canSow(id) ? name : `Cấp ${OPENS[id]}`), count ? h("i", { class: "badge" }, String(count)) : null);
    const pic = (id) => h("img", { alt: "", src: picture(id) });
    const at = $("seeds").scrollLeft;
    $("seeds").replaceChildren(
      ...owned.map((id) => (id === "strange" ? make(id, "Hạt lạ", (() => { const i = ui.icon("seed"); i.classList.add("odd"); return i; })(), s.strange) : make(id, crossById[id].name.replace(/^(Tulip|Hồng|Cúc|Hướng Dương|Oải Hương|Mâm Xôi) /, ""), pic(id), s.seeds[id]))),
      ...SPECIES.map((f) => make(f.id, f.name, pic(f.id))));
    $("seeds").scrollLeft = at;
  }
  $("deco").append(ui.icon("hammer"), h("small", {}, "Trang trí"));
  $("deco").addEventListener("click", () => decorate());

  // ---------- gestures ----------
  for (const [key, emoji] of Object.entries(EMOTES))
    $("emotes").append(h("button", {
      onclick: () => {
        $("emotes").classList.add("hidden");
        say(emoji);
        gesture = key;
        gestureCount = (gestureCount + 1) % 1e6;
        people.emoteNear(me.position.x, me.position.z, key);
      },
    }, emoji));
  $("emote").addEventListener("click", () => $("emotes").classList.toggle("hidden"));

  // ---------- input ----------
  const canvas = renderer.domElement;
  const ray = new THREE.Raycaster(), ball = new THREE.Sphere(), hit = new THREE.Vector3();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // the nearest thing under the finger
  function under(px, py) {
    ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), camera);
    let best = null, near = Infinity;
    const offer = (point, thing) => {
      const d = point.distanceTo(ray.ray.origin);
      if (d < near) { near = d; best = thing; }
    };
    current.beds?.boxes.forEach((box, i) => { if (ray.ray.intersectBox(box, hit)) offer(hit, { bed: i }); });
    const around = (x, y, z, r) => ray.ray.intersectSphere(ball.set(new THREE.Vector3(x, y, z), r), hit);
    if (where === "meadow") {
      for (const bug of current.flutter) if (bug.body.visible && around(bug.body.position.x, bug.body.position.y, bug.body.position.z, 0.55)) offer(hit, { bug });
      for (const patch of current.patches) if (time.value >= patch.away && around(patch.x, 0.3, patch.z, 0.6)) offer(hit, { patch });
    }
    for (const spot of current.spots) if (around(spot.x, 0.9, spot.z, 0.9)) offer(hit, { spot });
    return best ?? (ray.ray.intersectPlane(ground, hit) ? { ground: hit.clone() } : null);
  }
  function tap(px, py) {
    if (ui.open) return ui.close();
    $("cammenu").classList.add("hidden");
    $("emotes").classList.add("hidden");
    const thing = under(px, py);
    if (!thing) return;
    const p = me.position;
    const reach = (x, z, r, run, goalX = x, goalZ = z) => {
      if (view === "top") walkGoal = { x: goalX, z: goalZ, then: run };
      else if (Math.hypot(x - p.x, z - p.z) < r) run?.();
      else ui.toast("Lại gần hơn chút nhé");
    };
    if (thing.bed !== undefined) {
      const b = BEDS[thing.bed];
      reach(b.x, b.z, 3.4, () => {
        me.root.rotation.y = view === "top" ? (b.x < 0 ? Math.PI / 2 - 0.5 : -Math.PI / 2 - 0.2) : me.root.rotation.y;
        me.root.updateMatrixWorld(true);
        const a = bedAction(thing.bed);
        a.off ? ui.toast("Cây đang lớn, chờ chút") : a.run();
      }, Math.sign(b.x) * 0.6, b.z);
      current.beds.mark(thing.bed);
    } else if (thing.bug) reach(thing.bug.body.position.x, thing.bug.body.position.z, 3, () => catchBug(thing.bug));
    else if (thing.patch) reach(thing.patch.x, thing.patch.z, 2.2, () => time.value >= thing.patch.away && gather(thing.patch));
    else if (thing.spot) reach(thing.spot.x, thing.spot.z, 3.2, thing.spot.run);
    else if (view === "top" && thing.ground) {
      // past a fence or onto a wall: go as far that way as there is room
      for (let t = 1; t > 0.05; t -= 0.05) {
        const x = p.x + (thing.ground.x - p.x) * t, z = p.z + (thing.ground.z - p.z) * t;
        if (free(current, x, z)) { walkGoal = { x, z }; break; }
      }
    }
  }
  const touches = new Map();
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    if (arena.on) return arena.down(e.clientX, e.clientY, e.pointerId);
    if (fair.on) return fair.down(e.clientX, e.clientY);
    if (build.on) return build.down(e.clientX, e.clientY);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, at: performance.now() });
  });
  canvas.addEventListener("pointermove", (e) => {
    if (arena.on) return arena.move(e.clientX, e.clientY, e.pointerId);
    if (fair.on) return fair.move(e.clientX, e.clientY);
    if (build.on) return build.move(e.clientX, e.clientY);
    const t = touches.get(e.pointerId);
    if (!t) return;
    if (view !== "top" && !inStudio) {
      yaw += ((e.clientX - t.x) / innerWidth) * 3.2;
      pitch = THREE.MathUtils.clamp(pitch + ((e.clientY - t.y) / innerHeight) * 2.2, -1.15, 0.35);
    }
    t.x = e.clientX; t.y = e.clientY;
  });
  const release = (e) => {
    if (arena.on) return arena.up(e.clientX, e.clientY, e.pointerId);
    if (fair.on) return fair.up(e.clientX, e.clientY);
    if (build.on) return build.up(e.clientX, e.clientY);
    const t = touches.get(e.pointerId);
    touches.delete(e.pointerId);
    if (!t || e.type !== "pointerup" || inStudio) return;
    if (Math.hypot(e.clientX - t.sx, e.clientY - t.sy) > 12 || performance.now() - t.at > 450) return;
    tap(e.clientX, e.clientY);
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  const stick = $("stick"), knob = $("knob");
  let stickId = null;
  function stickMove(e) {
    const r = stick.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / 44, y = (e.clientY - r.top - r.height / 2) / 44;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    move.x = x; move.y = -y;
    knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`;
  }
  function stickEnd() {
    stickId = null;
    move.x = move.y = 0;
    knob.style.transform = "";
  }
  stick.addEventListener("pointerdown", (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); stickMove(e); });
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) stickMove(e); });
  stick.addEventListener("pointerup", stickEnd);
  stick.addEventListener("pointercancel", stickEnd);
  let doNow = null;
  $("act").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (!doNow?.off) doNow?.run?.();
  });
  addEventListener("keydown", (e) => {
    if (arena.on) return arena.key(e.code, true);
    if (fair.on) return fair.key(e.code, true);
    if (build.on) return e.code === "Escape" && build.close();
    keys.add(e.code);
    if (e.code === "Digit1") setView("behind");
    if (e.code === "Digit2") setView("first");
    if (e.code === "Digit3") setView("top");
    if (e.code === "Space" && view !== "top" && !doNow?.off) doNow?.run?.();
    if (e.code === "Escape") ui.close();
  });
  addEventListener("keyup", (e) => { keys.delete(e.code); if (arena.on) arena.key(e.code, false); else if (fair.on) fair.key(e.code, false); });
  addEventListener("blur", () => { keys.clear(); arena.calm(); });

  function resize() {
    post.setSize(innerWidth, Math.max(1, innerHeight));
    glintPixels.value = renderer.domElement.height;
    camera.aspect = innerWidth / Math.max(1, innerHeight);
    camera.updateProjectionMatrix();
    if (inStudio) frameStudio();
    fair.resize();
    arena.resize();
  }
  addEventListener("resize", resize);
  resize();

  // ---------- numbers on screen ----------
  function hud() {
    $("coins").textContent = s.coins;
    $("picked").textContent = rules.count();
    $("level").textContent = s.level;
    $("xp").firstChild.style.width = `${(s.xp / (50 + (s.level - 1) * 40)) * 100}%`;
    ui.badge("quests", rules.questsReady());
    ui.badge("friends", s.mail.length);
    ui.badge("arena", rules.milestonesReady());
    ui.badge("book", rules.bookReady());
    ui.badge("fair", s.spins);
    seedBar();
    guide.track();
  }
  rules.on((type, data) => {
    if (type === "quest") { ui.news(`Xong nhiệm vụ: ${data.text}`); sound.play("good"); }
    if (type === "story") sound.play("rare");
    if (type === "news") ui.news(data);
    if (type === "discover") guide.reveal(data);
    if (type === "level") {
      const opened = [...SPECIES.filter((f) => OPENS[f.id] === data).map((f) => f.name), ...DECOR.filter((d) => d.level === data && data > 1).map((d) => d.name), ...(LANDS[s.land + 1]?.level === data ? ["mở đất"] : [])];
      ui.toast(`Lên cấp ${data}! 🎉${opened.length ? ` Mở khoá: ${opened.slice(0, 4).join(", ")}` : ""}`, 4);
      sound.play("win");
    }
    if (type === "friend") ui.news(`${neighbourById[data.id].name} gửi quà thân thiết vào hòm thư`);
    if (type === "change") {
      hud();
      if (ui.open) ui.refresh();
    }
  });

  // ---------- picture quality ----------
  const thinned = [0.5, 0.75, 1];
  function thin(stage) {
    if (stage.lawn) stage.lawn.share = thinned[post.quality];
    stage.unsorted = true;
  }
  function lighten(q) {
    post.setQuality(q);
    reach.value = [0.75, 0.9, 1][post.quality];
    glintPixels.value = renderer.domElement.height;
    stages.forEach(thin);
  }

  // A phone short of graphics memory can take the picture away from a page. What was painted at
  // the start is gone then, so: save, open again, and stay on the light picture this time.
  let stopped = false;
  const LIGHT = "vuon-light";
  const lightOnly = (() => { try { return sessionStorage.getItem(LIGHT) === "1"; } catch { return false; } })();
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    if (stopped) return;
    stopped = true;
    rules.save();
    try { sessionStorage.setItem(LIGHT, "1"); } catch { /* private mode: opens again all the same */ }
    $("loadtext").textContent = "Đang mở lại hình ảnh… (chạm nếu chờ lâu)";
    $("load").classList.remove("hidden");
    $("load").addEventListener("click", () => location.reload());
    setTimeout(() => location.reload(), 600);
  });

  // ---------- sound ----------
  const showMute = () => ($("mute").textContent = s.mute ? "Bật tiếng" : "Tắt tiếng");
  $("mute").addEventListener("click", () => {
    s.mute = !s.mute;
    showMute();
    sound.wake();
    rules.save();
  });
  showMute();

  // ---------- real people ----------
  let sent = "", sendWait = 0, called = "", calledAt = -99;
  connect().then((l) => {
    line_ = l;
    if (l) l.said = heard;
    l?.on((peers) => {
      if (!arena.on) people.setPeers(peers);
      peers.forEach(arena.greetPeer);
      invite();
    });
  });
  // Where a server keeps the points of everybody, it says how things stand, and the page shows it.
  let settled = false; // the first moments are over, a card may be shown
  const askTable = () => {
    if (!line_?.shared) return;
    line_.say({ t: "me", key: s.pass ?? null });
    for (const season of [false, true]) line_.say({ t: "tb", season, real: s.bots === false });
  };
  function heard(m) {
    rules.server(m);
    if (m.t === "hi") return askTable();
    if (m.t === "paid") arena.paidBy(m);
    if (s.arena.last && settled && guide.idle && !ui.open && !playing() && !busy && !build.on) weekNews();
    if (m.t !== "paid" && ui.open) ui.refresh();
  }
  // Real people are waiting for a contest: say so, and offer the way in.
  function invite() {
    const rounds = playing() || busy ? [] : arena.lobbies(), wait = rounds.find((l) => l.ph === "wait"), key = rounds.map((l) => `${l.id}${l.ph}${l.people}`).join();
    $("invite").classList.toggle("hidden", !wait);
    if (wait) {
      $("invite").replaceChildren(ui.icon(contestById[wait.g].icon), h("span", {}, `${wait.people} người thật đang chờ thi ${contestById[wait.g].name}`), h("b", {}, "Vào cùng"));
      $("invite").onclick = () => { $("invite").classList.add("hidden"); arena.open(wait.g, wait.id); };
    }
    if (key === called) return;
    if (wait && !called.includes(wait.id) && clock - calledAt > 20) { calledAt = clock; sound.play("good"); }
    called = key;
    if (ui.open) ui.refresh();
  }
  function share(dt) {
    if (!line_ || (sendWait -= dt) > 0) return;
    sendWait = 0.15;
    const round = (v) => Math.round(v * 100) / 100;
    const a = s.arena, state = { nick: s.nick, u: s.key, r: [a.pts, a.season + a.pts, a.week, a.rank], area: where, x: round(me.position.x), z: round(me.position.z), a: round(me.root.rotation.y), hue: s.hue, e: gesture, n: gestureCount, bots: s.bots !== false };
    const text = JSON.stringify(state);
    if (text !== sent) line_.set(state);
    sent = text;
  }

  // ---------- loop ----------
  let sortWait = 0;
  let last = performance.now(), frames = 0, since = last, clock = 0, slow = 0, quick = 0, raised = false, second = 0, drawn = { calls: 0, triangles: 0 }, fps = 0;
  renderer.info.autoReset = false;
  function tick(now) {
    if (stopped) return;
    // A frame's time stamp can be older than the end of a long setup: never step backwards.
    const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.1); // a slow phone keeps real time down to 10 frames a second
    last = Math.max(last, now);
    clock += dt;
    time.value = clock;

    // plants grow, at home and in the garden being visited
    let changed = false;
    const grow = (list, shown) => list.forEach((bed, b) => {
      if (!bed.wet) return;
      bed.left -= dt;
      if (bed.left > 0) return;
      bed.wet = false;
      bed.stage += 1;
      if (!shown) return;
      current.beds.pop(b);
      changed = true;
      fx.burst(BEDS[b].x, 0.35, BEDS[b].z, 14);
      if (bed.stage !== 4 || where !== "garden") return;
      if (bed.mystery) rules.discover(bed.kind);
      ui.toast(`${flowerName(bed.kind)} đã nở!`);
    });
    grow(s.beds, where === "garden" && !playing());
    if (where === "visit") grow(rules.gardenOf(visiting), true);
    if (changed) showBeds();
    if (arena.on) return contest(now, dt);
    if (fair.on) return play(now, dt);

    if (!build.on) walk(dt);
    if (build.on) build.update(dt);
    else if (!inStudio) placeCamera(dt);
    me.root.visible &&= !build.on;
    guide.update(clock, dt, ui.open || build.on || inStudio || guide.open);
    celebrate(dt);
    camera.updateMatrixWorld(true);
    people.update(dt, me.position, showBeds);
    current.animate();
    sound.listen(inStudio ? null : current.sounds, me.position.x, me.position.z, view === "top" ? 0 : yaw);
    current.beds?.animate(clock, dt, camera);
    // which plants are near, far or out of sight; ten times a second is enough
    if ((sortWait -= dt) < 0 || current.unsorted) {
      sortWait = 0.1;
      current.sort(camera, current.unsorted);
      current.unsorted = false;
      current.bees?.near(me.position.x, me.position.z, build.on);
    }
    fx.update(dt);
    share(dt);

    doNow = build.on ? null : action();
    if (view === "top") {
      ui.action(null);
      if (!walkGoal) current.beds?.mark(-1);
    } else {
      ui.action(doNow); // nothing in reach, no button
      current.beds?.mark(doNow?.bed ?? -1);
    }
    const eyes = people.watch(me.position.x, me.position.z);
    $("watch").classList.toggle("hidden", !eyes);
    if (eyes) {
      if ($("watch").textContent !== eyes.text) $("watch").textContent = eyes.text;
      $("watch").classList.toggle("danger", eyes.danger);
    }
    // wild flowers ready to pick twinkle now and then
    if (where === "meadow" && Math.random() < dt * 2.5) {
      const patch = current.patches[Math.floor(Math.random() * current.patches.length)];
      if (clock >= patch.away) fx.burst(patch.x, 0.3, patch.z, 2, 0.3);
    }
    if (hintTimer > 0 && (hintTimer -= dt) <= 0) $("hint").classList.add("hidden");
    if (bubbleFor > 0 && (bubbleFor -= dt) <= 0) bubble = "";
    if ((second += dt) > 1) {
      second = 0;
      rules.newDay?.();
      const won = rules.raceTick(1);
      if (won) ui.toast(`Đua hội kết thúc: hạng ${won.place}, thưởng ${won.prize} xu`, 4);
      hud();
      rules.save();
    }

    renderer.info.reset();
    post.render();
    if (!inStudio) {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(current.overlay, camera);
      renderer.autoClear = true;
      const tags = build.on ? [] : people.tags((id) => open("person", id));
      if (bubble && view !== "first" && !build.on) tags.push({ key: "me", bubble, at: me.position.clone().setY(1.75) });
      ui.labels(tags, camera);
    }
    measure(now);
    requestAnimationFrame(tick);
  }

  // One frame of a game of the fair, in place of the garden.
  function play(now, dt) {
    fair.update(dt);
    if (!fair.on) return requestAnimationFrame(tick);
    fairStage = fair.stage;
    fairStage?.animate();
    if (fairStage && (sortWait -= dt) < 0) { sortWait = 0.1; fairStage.sort(fair.camera); }
    if ((second += dt) > 1) { second = 0; rules.raceTick(1); rules.save(); }
    sound.listen(null, 0, 0, 0);
    renderer.info.reset();
    post.render();
    measure(now);
    requestAnimationFrame(tick);
  }

  // One frame of a contest.
  function contest(now, dt) {
    arena.update(dt);
    if (!arena.on) return requestAnimationFrame(tick);
    const stage = arena.stage;
    stage.animate?.();
    if (stage.sort && ((sortWait -= dt) < 0 || stage.unsorted)) { sortWait = 0.15; stage.sort(arena.camera, stage.unsorted); stage.unsorted = false; }
    if ((second += dt) > 1) { second = 0; rules.raceTick(1); rules.save(); }
    sound.listen(null, 0, 0, 0);
    renderer.info.reset();
    post.render();
    measure(now);
    requestAnimationFrame(tick);
  }

  function measure(now) {
    drawn = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    frames++;
    if (now - since > 1000) {
      fps = Math.round((frames * 1000) / (now - since));
      // Start in the middle: a phone with room to spare gets the finest picture (tried once),
      // one that cannot keep up gets a lighter picture instead of a jerky one.
      slow = clock > 5 && fps < 40 ? slow + 1 : 0;
      quick = clock > 5 && fps > 56 ? quick + 1 : 0;
      if (quick >= 4 && !raised && !lightOnly && post.quality < 2) {
        raised = true;
        lighten(post.quality + 1);
        quick = 0;
      }
      if (slow >= 3 && post.quality > 0) {
        lighten(post.quality - 1);
        slow = 0;
      }
      frames = 0;
      since = now;
    }
  }

  if (lightOnly) lighten(0);
  enter("garden");
  $("stick").classList.remove("hidden");
  showHint("Vuốt để xoay · cần gạt để đi · cổng hoa để ra phố");
  hintTimer = 9;
  rules.newDay(); // a save from yesterday starts today at once
  rules.newWeek();
  hud();
  placeCamera(1);
  camera.updateMatrixWorld(true);
  current.sort(camera, true);
  post.render(); // shaders are built while the loading picture is still up
  last = performance.now();
  requestAnimationFrame(tick);
  $("load").classList.add("hidden");
  // how last week's table ended
  function weekNews() {
    const l = s.arena.last;
    if (!l) return false;
    s.arena.last = null;
    sound.play("win");
    guide.card(() => [
      h("div", { class: "rays" }), h("div", { class: "chapter" }, l.crown ? `Quán quân mùa ${l.crown}!` : "Bảng thi đấu tuần trước"),
      l.crown ? h("img", { class: "found", alt: "", src: picture(CROWN.id) }) : (() => { const i = ui.icon("trophy"); i.classList.add("found"); return i; })(),
      l.place ? h("h2", {}, `Bạn đứng thứ ${l.place}`) : null, l.got ? h("p", { class: "prize" }, `+ ${l.got}`) : null,
      l.crown ? h("p", {}, "Hồng Vương Miện đã nằm trong túi hạt. Chỉ quán quân mới có!") : null,
      l.rank > l.was ? h("p", {}, `Lên hạng ${RANKS[l.rank].name}!`) : l.rank < l.was ? h("p", {}, `Xuống hạng ${RANKS[l.rank].name}. Tuần này gỡ lại nhé`) : null,
      h("div", { class: "row" }, h("button", { class: "go pink", onclick: guide.done }, "Nhận")),
    ]);
    return true;
  }

  // the first words of the story, or the day's present for someone who knows the way
  setTimeout(() => {
    settled = true;
    if (!guide.idle || ui.open || playing() || build.on) return;
    if (weekNews()) return;
    if (s.story.at > 1 && rules.canCheckIn()) open("week");
    else if (s.story.told !== s.story.at && !rules.story()?.ready) guide.speak();
  }, 1600);
  addEventListener("pagehide", () => rules.save());
  document.addEventListener("visibilitychange", () => document.hidden && rules.save());
  window.claude?.hot?.snapshot(() => JSON.parse(JSON.stringify(s)));

  // for the automated test only
  window.garden = {
    state: s, rules, people, travel, open,
    go: (x, z, a) => { me.position.set(x, 0, z); yaw = me.root.rotation.y = a; pet?.root.position.set(x + 0.5, 0, z + 0.5); },
    info: () => ({ ...drawn, fps, quality: post.quality, view, where, x: me.position.x, z: me.position.z, action: doNow && `${doNow.label}${doNow.off ? " (off)" : ""}` }),
    act: () => !doNow?.off && doNow?.run?.(),
    screen: (i) => { const p = new THREE.Vector3(BEDS[i].x, 0.3, BEDS[i].z).project(camera); return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight]; },
    quality: lighten, renderer, camera, clock: time,
    stage: () => current, me, sound: () => sound.state, fair, arena, build, guide, picture, post,
    line: () => line_,
  };
}

async function boot(saved) {
  const models = await loadModels((done, all) => ($("loadtext").textContent = `Đang tải mô hình 3D… ${done}/${all}`));
  $("loadtext").textContent = "Đang trồng vườn…";
  await new Promise((r) => setTimeout(r, 30));
  start(saved, models);
}
if (window.claude?.hot?.ready) window.claude.hot.ready((d) => boot(d ?? {}));
else boot(window.claude?.hot?.data ?? {});
