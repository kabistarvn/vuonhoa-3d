// Keeps the player going: the step of the story shown on screen, the arrow that leads to it, the
// neighbours' words, the cards for rewards and new flowers, and the bees over beds that could cross.
import * as THREE from "three";
import { h, icon, $ } from "./ui.js";
import { canvasTexture, shared } from "./kit.js";
import { makeAlbum } from "./snap.js";
import { BEDS } from "./areas.js";
import { beeShape } from "./decor.js";
import { neighbourById, flowerName } from "./rules.js";
import { CHAPTERS, crossById, TIERS, tierOf, decorById } from "./catalog.js";

// Where each thing a quest can ask for is done.
const PLACE = {
  sow: "garden", water: "garden", pick: "garden", cross: "garden", sowrare: "garden", decorate: "garden", beauty: "garden", land: "garden", crosses: "garden",
  greet: "square", order: "square", arrange: "square", festival: "square",
  butterfly: "meadow", wild: "meadow", visit: "friends", help: "friends", steal: "friends", gift: "friends",
  game: "fair", race: "fair", podium: "fair", win: "fair", star: "fair",
  arena: "arena", arenatop: "arena", arenawin: "arena",
};
const WAYS = { garden: { square: [0, -6.75], meadow: [0, -6.75], friends: [0, -6.75], fair: [0, -6.75] }, square: { garden: [0, 9], meadow: [4.75, -5.3], friends: [-4.75, -5.3] }, meadow: { any: [0, 10] }, visit: { any: [0, -6.75] } };

export function makeGuide({ rules, sound, snapper, folk, picture, place, open, travel, busy }) {
  const s = rules.s;

  // ---------- a neighbour's face ----------
  const faces = makeAlbum((id) => snapper.face(folk.person({ hue: neighbourById[id].hue, height: 1.6 }).root));
  function face(id) {
    const img = faces.img(id);
    img.className = "face";
    img.style.background = `#${neighbourById[id].tint.toString(16).padStart(6, "0")}`;
    return img;
  }

  // ---------- cards that come up over the game, one after the other ----------
  const queue = [];
  function next() {
    const make = queue[0];
    $("talk").classList.toggle("hidden", !make);
    if (make) $("talkcard").replaceChildren(...make().filter(Boolean));
  }
  function card(make) {
    queue.push(make);
    if (queue.length === 1) next();
  }
  const done = () => { queue.shift(); next(); };
  const go = (label, onclick, look = "") => h("button", { class: `go ${look}`, onclick }, label);
  const rewardOf = (q) => [q.coins ? `${q.coins} xu` : null, q.tickets ? `${q.tickets} phiếu` : null, ...Object.entries(q.decor ?? {}).map(([id, n]) => `${n > 1 ? `${n} ` : ""}${decorById[id].name}`)].filter(Boolean).join(" + ");

  // what the neighbour of this step has to say
  function speak() {
    const step = rules.story();
    if (!step) return;
    s.story.told = s.story.at;
    card(() => [
      step.first ? h("div", { class: "chapter" }, `Chương ${step.ch + 1}: ${CHAPTERS[step.ch]}`) : null,
      h("div", { class: "speech" }, face(step.who), h("div", {}, h("b", {}, neighbourById[step.who].name), h("p", {}, step.say))),
      h("div", { class: "task" }, icon("quest"), h("div", { class: "what" }, step.text, h("small", {}, `Thưởng ${rewardOf(step)}`)), h("b", {}, `${step.n}/${step.need}`)),
      h("div", { class: "row" }, go("Để sau", done, "plain"), go("Đi thôi!", () => { done(); lead(step); }, "pink")),
    ]);
  }
  function claim() {
    const step = rules.claimStory();
    if (!step) return;
    sound.play("win");
    card(() => [
      h("div", { class: "rays" }), h("h2", {}, "Hoàn thành!"), h("p", {}, step.text), h("p", { class: "prize" }, `+ ${step.got}`),
      step.end ? h("p", { class: "end" }, step.end) : null,
      h("div", { class: "row" }, go("Nhận", done, "pink")),
    ]);
    if (rules.story()) speak();
  }
  function reveal({ kind, coins }) {
    const cross = crossById[kind], tier = TIERS[tierOf(kind)];
    sound.play(cross ? "rare" : "good");
    if (!cross) return;
    card(() => [
      h("div", { class: "rays" }), h("div", { class: "chapter" }, "Loài hoa mới!"),
      h("img", { class: "found", alt: "", src: picture(kind) }), h("h2", {}, flowerName(kind)),
      (() => { const t = h("div", { class: "tier" }, tier.name); t.style.background = tier.colour; return t; })(),
      h("p", {}, `${flowerName(cross.of[0])} + ${flowerName(cross.of[1])}`), h("p", { class: "prize" }, `+ ${coins} xu, một bông bán ${tier.price} xu`),
      h("div", { class: "row" }, go("Tuyệt!", done, "pink")),
    ]);
  }

  // ---------- the line at the top of the screen ----------
  let shown = "";
  function track() {
    const step = rules.story();
    const daily = step ? null : rules.quests().find((q) => !rules.questState(q.id).claimed);
    const q = step ?? (daily && { ...daily, n: rules.questState(daily.id).n, ready: rules.questState(daily.id).n >= daily.need });
    const key = q ? `${q.text}|${q.n}|${q.ready}` : "";
    if (key === shown) return;
    shown = key;
    $("tracker").classList.toggle("hidden", !q);
    if (!q) return;
    $("tracker").classList.toggle("ready", q.ready);
    $("tracker").replaceChildren(icon(q.ready ? "gift" : step ? "star" : "quest"), h("span", {}, q.ready ? "Xong! Chạm để nhận quà" : q.text), h("b", {}, q.ready ? "!" : `${q.n}/${q.need}`));
  }
  $("tracker").addEventListener("click", () => {
    const step = rules.story();
    if (!step) return open("quests");
    step.ready ? claim() : speak();
  });

  // ---------- the way there ----------
  function lead(q) {
    const to = PLACE[q.event ?? q.now], here = place();
    if (to === "fair" || to === "arena") return open(to);
    if (to === "friends") return here.where === "visit" ? null : open("friends");
    if (q.event === "decorate" || q.now === "beauty" || q.now === "land") return open("decorate", q.now === "land" ? "land" : undefined);
    if (to !== here.where) travel(to);
  }
  function target() {
    const step = rules.story();
    const q = step && !step.ready ? step : null;
    if (!q) return null;
    const { where, stage, x, z, beds, bodies } = place(), what = q.event ?? q.now, to = PLACE[what];
    const nearest = (list) => list.reduce((best, p) => { const d = Math.hypot(p[0] - x, p[1] - z); return d < best[2] ? [p[0], p[1], d, p[2]] : best; }, [0, 0, 1e9]);
    const inBeds = (ok) => { const at = nearest(beds.map((b, i) => (ok(b, i) ? [BEDS[i].x, BEDS[i].z, 0.9] : null)).filter(Boolean)); return at[2] < 1e9 ? at : null; };
    if (where === "garden" && to === "garden") {
      if (what === "pick") return inBeds((b) => b.stage === 4) ?? inBeds((b) => b.stage && !b.wet);
      if (what === "water") return inBeds((b) => b.stage > 0 && b.stage < 4 && !b.wet) ?? inBeds((b) => !b.stage);
      if (what === "cross" || what === "crosses") {
        const pairs = rules.matches();
        return pairs.length ? inBeds((b, i) => pairs.some((p) => p[0] === i || p[1] === i)) : inBeds((b) => b.stage > 0 && b.stage < 4 && !b.wet) ?? inBeds((b) => !b.stage);
      }
      if (what === "sow" || what === "sowrare") return inBeds((b) => !b.stage) ?? inBeds((b) => b.stage === 4);
      return null;
    }
    if (where === "square") {
      if (what === "order") return [0, -6.3];
      if (what === "arrange") return [6.2, 0];
      if (what === "greet") { const at = nearest(bodies()); return at[2] < 1e9 ? [at[0], at[1], 0, 1.7] : null; }
      if (what === "festival") return [0, 2.4];
      if (to === "fair") return stage.fairAt;
    }
    if (where === "meadow" && to === "meadow") {
      const list = what === "wild" ? stage.patches.map((p) => [p.x, p.z]) : stage.flutter.filter((b) => b.body.visible).map((b) => [b.body.position.x, b.body.position.z, 1.4]);
      const at = nearest(list);
      return at[2] < 1e9 ? at : null;
    }
    if (where === "visit" && to === "friends") {
      if (what === "gift") return [-1.3, 4.3];
      if (what === "help") return inBeds((b) => b.thirsty && !b.wet);
      if (what === "steal") return inBeds((b) => b.stage === 4);
      return null;
    }
    const way = WAYS[where];
    return way?.[to] ?? way?.any ?? null;
  }

  // a golden arrow over it, and three marks on the ground before one's feet
  const arrow = new THREE.Sprite(new THREE.SpriteMaterial({
    depthWrite: false, toneMapped: false, fog: false, map: canvasTexture(128, 128, (g) => {
      g.beginPath();
      g.moveTo(44, 14); g.lineTo(84, 14); g.lineTo(84, 62); g.lineTo(112, 62); g.lineTo(64, 114); g.lineTo(16, 62); g.lineTo(44, 62); g.closePath();
      g.lineJoin = "round"; g.lineWidth = 14; g.strokeStyle = "#fff"; g.stroke();
      const c = g.createLinearGradient(0, 14, 0, 114); c.addColorStop(0, "#ffe27a"); c.addColorStop(1, "#ff9f1c");
      g.fillStyle = c; g.fill();
    }),
  }));
  const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, toneMapped: false, fog: false, map: canvasTexture(64, 64, (g) => {
      g.lineJoin = g.lineCap = "round"; g.lineWidth = 13; g.strokeStyle = "#fff"; g.beginPath(); g.moveTo(14, 42); g.lineTo(32, 20); g.lineTo(50, 42); g.stroke();
      g.lineWidth = 8; g.strokeStyle = "#ffb52e"; g.stroke();
    }),
  }), 3);
  marks.frustumCulled = false;
  marks.renderOrder = 3;
  const O = new THREE.Object3D();
  function update(t, dt, quiet) {
    track();
    const at = quiet ? null : target(), { stage, x, z } = place();
    arrow.visible = marks.visible = !!at;
    if (!at) return;
    if (arrow.parent !== stage.overlay) { stage.overlay.add(arrow); stage.scene.add(marks); }
    const gap = Math.hypot(at[0] - x, at[1] - z);
    arrow.position.set(at[0], (at[3] ?? 1.7) + 0.35 + Math.abs(Math.sin(t * 3.2)) * 0.22, at[1]);
    arrow.scale.setScalar(0.62);
    marks.visible = gap > 2.4;
    if (!marks.visible) return;
    const dx = (at[0] - x) / gap, dz = (at[1] - z) / gap;
    for (let i = 0; i < 3; i++) {
      const u = 0.95 + ((t * 0.9 + i) % 3) * 0.5;
      O.position.set(x + dx * u, 0.09, z + dz * u);
      O.rotation.set(0, Math.atan2(-dx, -dz), 0);
      O.scale.setScalar(0.75 + 0.25 * Math.sin((u - 0.95) * 2.1));
      O.updateMatrix();
      marks.setMatrixAt(i, O.matrix);
    }
    marks.instanceMatrix.needsUpdate = true;
  }

  return {
    update, speak, claim, reveal, track, lead, face,
    get open() { return queue.length > 0; },
    get idle() { return !queue.length && !busy(); },
    card, done, target,
  };
}

// Bees going to and fro between two beds that could give a new flower.
export function makeBees(stage, env) {
  const PER = 4, MOST = 10, NEAR = 2; // hearts only over the pairs closest to the player
  const skin = shared("decor-paint", () => new THREE.MeshStandardMaterial({ map: env.tex.paint.map, normalMap: env.tex.paint.normalMap, vertexColors: true, roughness: 0.55 }));
  const mesh = new THREE.InstancedMesh(beeShape(), skin, PER * MOST);
  mesh.frustumCulled = false;
  mesh.count = 0;
  stage.scene.add(mesh);
  const heart = canvasTexture(128, 128, (g) => {
    const one = (x, y, r, colour) => {
      g.fillStyle = colour;
      g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.9, y - r * 0.3, x - r * 0.8, y - r * 1.5, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.8, y - r * 1.5, x + r * 1.9, y - r * 0.3, x, y + r); g.fill();
    };
    g.shadowColor = "rgba(40,25,10,.45)"; g.shadowBlur = 8; g.shadowOffsetY = 3;
    g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(64, 62, 50, 0, 7); g.fill();
    g.shadowColor = "transparent";
    one(54, 66, 28, "#ff5a86"); one(82, 48, 17, "#ffb02e");
  });
  const signs = Array.from({ length: MOST }, () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: heart, depthWrite: false, toneMapped: false, fog: false })); p.visible = false; stage.overlay.add(p); return p; });
  let pairs = [], nearest = [];
  const O = new THREE.Object3D();
  stage.animators.push((t) => {
    pairs.forEach(([a, b], k) => {
      const A = BEDS[a], B = BEDS[b];
      for (let i = 0; i < PER; i++) {
        const w = t * 0.55 + i * 1.57 + k, u = 0.5 + 0.5 * Math.sin(w), dir = Math.cos(w) > 0 ? 1 : -1;
        O.position.set(A.x + (B.x - A.x) * u + Math.sin(t * 2.3 + i * 2) * 0.22, 0.95 + Math.sin(u * Math.PI) * 0.35 + Math.sin(t * 5 + i) * 0.06, A.z + (B.z - A.z) * u + Math.cos(t * 1.9 + i) * 0.22);
        O.rotation.set(0, Math.atan2(-(B.x - A.x) * dir, -(B.z - A.z) * dir), Math.sin(t * 30 + i) * 0.15);
        O.scale.setScalar(1.7);
        O.updateMatrix();
        mesh.setMatrixAt(k * PER + i, O.matrix);
      }
      signs[k].position.y = 1.62 + Math.sin(t * 2.2 + k) * 0.05;
      signs[k].visible = nearest.includes(k);
    });
    if (pairs.length) mesh.instanceMatrix.needsUpdate = true;
  });
  const middle = ([a, b]) => [(BEDS[a].x + BEDS[b].x) / 2, (BEDS[a].z + BEDS[b].z) / 2];
  return {
    near(x, z, hidden) {
      nearest = hidden ? [] : pairs.map((p, k) => ({ k, d: Math.hypot(middle(p)[0] - x, middle(p)[1] - z) })).filter((p) => p.d < 5).sort((a, b) => a.d - b.d).slice(0, NEAR).map((p) => p.k);
    },
    set(list) {
      nearest = [];
      pairs = list.slice(0, MOST);
      mesh.count = pairs.length * PER;
      signs.forEach((p, k) => {
        p.visible = false;
        if (k >= pairs.length) return;
        const [x, z] = middle(pairs[k]);
        p.position.set(x, 1.62, z);
        p.scale.setScalar(0.42);
      });
    },
  };
}
