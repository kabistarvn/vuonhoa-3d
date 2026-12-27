// Runs whichever game of the fair is on: the card before it, the count-down, the clock and score,
// and the stars and rewards at the end. The games themselves are in games.js and race.js.
import * as THREE from "three";
import { h, icon, $ } from "./ui.js";
import { GAMES, gameById, CUPS } from "./catalog.js";
import { makeEffects } from "./fx.js";
import { buildGreen, memoryGame } from "./games.js";
import { buildRace } from "./race.js";

export function makeFair({ env, folk, rules, sound, pictures, studio, curtain, show, leave, redraw, hue }) {
  const s = rules.s;
  let green = null, race = null, memory = null;
  let now = null; // { id, game, phase, left, all, score, big, wait, options }
  const fx = makeEffects(() => now.game.scene);

  const gameFor = (id) => {
    if (id === "race") return (race ??= buildRace(env, folk));
    if (id === "memory") return (memory ??= memoryGame(studio(), pictures));
    green ??= buildGreen(env, folk);
    return green[id];
  };

  // ---------- on the screen ----------
  const v = new THREE.Vector3();
  function pop(text, at, look = "") {
    let x = innerWidth / 2, y = innerHeight * 0.36;
    if (at) {
      v.copy(at).project(now.game.camera);
      x = THREE.MathUtils.clamp(((v.x + 1) / 2) * innerWidth, 40, innerWidth - 40);
      y = Math.max(90, ((1 - v.y) / 2) * innerHeight);
    }
    const el = h("div", { class: `pop ${look}` }, text);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    $("pops").append(el);
    setTimeout(() => el.remove(), 900);
  }
  const hud = (left, right) => {
    if ($("playtime").textContent !== left) $("playtime").textContent = left;
    if ($("playscore").textContent !== right) $("playscore").textContent = right;
  };
  function big(text) {
    const el = $("playbig");
    el.textContent = text;
    el.classList.remove("beat");
    void el.offsetWidth; // starts the animation again
    el.classList.add("beat");
  }
  const card = (...children) => {
    $("playcard").replaceChildren(...children.filter(Boolean));
    $("playcard").classList.remove("hidden");
  };
  const hideCard = () => $("playcard").classList.add("hidden");
  const go = (label, onclick, look = "") => h("button", { class: `go ${look}`, onclick }, label);
  const starRow = (n) => h("div", { class: "starrow" }, ...[0, 1, 2].map((i) => { const e = icon("star"); e.classList.add(i < n ? "lit" : "dim"); e.style.animationDelay = `${0.15 + i * 0.22}s`; return e; }));

  // what a game may ask for
  const kit = {
    fx, pop, hud, redraw,
    sound: (name) => sound.play(name),
    running: () => now?.phase === "run",
    combo: (n) => { $("combo").textContent = n > 1 ? `×${n}` : ""; },
    add(n, at, text, look) {
      now.score = Math.max(0, now.score + n);
      if (text) pop(text, at, look);
    },
    over(result = {}, wait = 0) {
      if (now.phase !== "run") return;
      now.phase = "end";
      now.wait = wait;
      now.result = { score: now.score, ...result };
    },
    boost(part, ready) {
      $("boost").style.setProperty("--full", `${Math.round(part * 100)}%`);
      $("boost").classList.toggle("ready", ready);
    },
    tray(children) {
      $("tray").classList.toggle("hidden", !children);
      if (children) $("tray").replaceChildren(...children);
    },
  };

  // ---------- before ----------
  function intro() {
    const g = gameById[now.id], best = s.best[now.id] ?? 0;
    let cup = now.options.cup ?? s.cup;
    const draw = () => card(
      h("div", { class: "cardicon" }, icon(g.icon)), h("h2", {}, g.name), h("p", {}, g.tip),
      now.id === "race"
        ? h("div", { class: "cups" }, ...CUPS.map((c, i) => h("button", { class: `tile ${i === cup ? "on" : ""}`, ...(i > s.cup ? { disabled: true } : {}), onclick: () => { cup = i; draw(); } }, icon("trophy"), c.name, h("small", {}, i > s.cup ? "chưa mở" : `nhất ${c.pay[0]} xu`))))
        : h("div", { class: "aims" }, ...g.stars.map((at, i) => h("span", {}, "★".repeat(i + 1), h("b", {}, String(at)))), best ? h("span", {}, "Kỷ lục", h("b", {}, String(best))) : null),
      h("p", { class: "small" }, rules.ticketPlays(now.id) ? `Còn ${rules.ticketPlays(now.id)} lượt nhận phiếu hôm nay` : "Hôm nay hết lượt nhận phiếu, vẫn chơi lấy xu được"),
      h("div", { class: "row" }, go("Thoát", quit, "plain"), go("Bắt đầu", () => { now.options.cup = cup; start(); }, "pink")));
    draw();
  }
  function start() {
    const g = gameById[now.id];
    hideCard();
    $("pops").replaceChildren();
    kit.combo(1);
    now.score = 0;
    now.all = now.left = g.seconds ?? 0;
    now.game.begin(kit, { ...now.options, hue: hue() });
    fx.clear();
    now.phase = "count";
    now.wait = 3;
    now.shown = 4;
    hud(g.seconds ? `${g.seconds}s` : $("playtime").textContent, now.id === "race" ? $("playscore").textContent : "0");
    $("boost").classList.toggle("hidden", now.id !== "race");
    sound.music(true);
  }

  // ---------- after ----------
  function finish() {
    const { score, place, cup } = now.result, id = now.id;
    now.phase = "done";
    now.game.end?.();
    $("boost").classList.add("hidden");
    kit.combo(1);
    sound.music(false);
    const r = rules.finishGame(id, score, { place, cup });
    sound.play(r.stars ? "win" : "tick");
    card(
      h("h2", {}, id === "race" ? (place === 1 ? "Về nhất! 🏆" : `Về thứ ${place}`) : r.stars === 3 ? "Tuyệt vời!" : r.stars ? "Giỏi lắm!" : "Cố thêm chút nữa!"),
      starRow(r.stars),
      h("p", { class: "score" }, id === "race" ? `Mang về ${score} bông hoa` : id === "memory" ? `Nhớ đúng ${score} bó` : `${score} điểm`),
      r.record ? h("p", { class: "record" }, "Kỷ lục mới!") : null,
      h("p", { class: "prize" }, `+ ${r.got}`),
      r.opened ? h("p", { class: "record" }, `Mở khoá ${r.opened}!`) : null,
      r.stars < 3 && id !== "race" ? h("p", { class: "small" }, `Còn ${gameById[id].stars[r.stars] - score} nữa là được ${r.stars + 1} sao`) : null,
      h("div", { class: "row" }, go("Xong", quit, "plain"), go("Chơi lại", intro, "pink")));
  }

  // ---------- coming and going ----------
  async function open(id, options = {}) {
    await curtain(`${gameById[id].name}…`, () => {
      const game = gameFor(id);
      now = { id, game, phase: "intro", left: 0, all: 0, score: 0, options };
      document.body.classList.add("playing");
      $("play").classList.remove("hidden");
      $("playquit").classList.remove("hidden");
      hud(gameById[id].seconds ? `${gameById[id].seconds}s` : "", "");
      kit.tray(null);
      resize();
      game.begin(kit, { ...options, hue: hue() });
      show(game.scene, game.camera, game.stage);
      intro();
    });
  }
  async function quit() {
    if (!now) return;
    sound.music(false);
    await curtain("Về Hội chợ…", () => {
      now.game.end?.();
      fx.clear();
      now = null;
      hideCard();
      kit.tray(null);
      kit.combo(1);
      $("boost").classList.add("hidden");
      $("pops").replaceChildren();
      $("playbig").textContent = "";
      $("play").classList.add("hidden");
      document.body.classList.remove("playing");
      leave();
    });
  }
  function resize() {
    if (now) now.game.fit(innerWidth / Math.max(1, innerHeight));
  }
  $("playquit").append(icon("close"));
  $("playquit").addEventListener("click", quit);
  $("boost").append(h("i"), h("span", {}, "Tăng tốc"));
  $("boost").addEventListener("pointerdown", (e) => { e.preventDefault(); if (now?.phase === "run") now.game.act?.(); });

  function update(dt) {
    const { game } = now;
    if (now.phase === "count") {
      now.wait -= dt;
      const n = Math.ceil(now.wait);
      if (n !== now.shown && n > 0) { now.shown = n; big(String(n)); sound.play("tick"); }
      if (now.wait <= 0) { now.phase = "run"; big("Bắt đầu!"); sound.play("go"); }
    } else if (now.phase === "run" && now.all) {
      now.left = Math.max(0, now.left - dt);
      hud(`${Math.ceil(now.left)}s`, String(now.score));
      $("playtime").classList.toggle("last", now.left < 6);
      if (now.left <= 0) { big("Hết giờ!"); kit.over({}, 1.1); }
    } else if (now.phase === "end" && (now.wait -= dt) <= 0) finish();
    if (now.phase !== "run") $("playtime").classList.remove("last");
    game.update(dt, now.phase === "run", now.left, now.all || 1);
    game.camera.updateMatrixWorld(true);
    fx.update(dt);
  }

  const pass = (name) => (...a) => { if (now?.phase === "run") now.game[name]?.(...a); };
  return {
    open, quit, update, resize,
    get on() { return now !== null; },
    get stage() { return now?.game.stage ?? null; },
    get camera() { return now?.game.camera; },
    down: pass("down"), move: pass("move"),
    up: (...a) => now?.game.up?.(...a),
    key: pass("key"),
    // for the automated test only
    probe: () => now && { id: now.id, phase: now.phase, score: now.score, left: now.left, game: now.game },
    hurry: (seconds) => { now.left = seconds; },
    list: GAMES,
  };
}
