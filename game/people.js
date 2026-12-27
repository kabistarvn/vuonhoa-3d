// Everyone who is not the player: neighbours strolling the square, visitors in one's garden, the
// owner of a garden being visited, and real people who have the page open at the same time.
import { between } from "./flora.js";
import { time } from "./gfx.js";
import { NEIGHBOURS, neighbourById, flowerName } from "./rules.js";
import { BEDS } from "./areas.js";
import { num, whole, nameOf } from "./online.js";

export const EMOTES = { wave: "👋", heart: "❤️", flower: "🌸", laugh: "😄" };

// Is there room to stand here?
export function free(stage, x, z, r = 0.24) {
  return stage.inside(x, z) &&
    !stage.obstacles.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + r) &&
    !stage.walls.some(([cx, cz, hw, hd]) => Math.abs(x - cx) < hw + r && Math.abs(z - cz) < hd + r);
}

const POINTS = [[2.6, 2.2], [3.1, 0.4], [-3.1, 1.4], [0, -5.6], [5.4, 0.8], [-5.6, -0.6], [-5.4, 2.4], [2.4, 5.6], [-2.4, 5.6], [3.7, -3.6], [-3.7, -3.6], [-2.6, 2.2]];

export function makePeople({ folk, rules, ui, fx }) {
  const actors = new Map(); // neighbour id -> actor, made when first needed
  const actor = (id) => {
    if (!actors.has(id)) {
      const n = neighbourById[id];
      const person = folk.person({ hue: n.hue, height: n.height });
      actors.set(id, { id, n, person, bubble: "", bubbleFor: 0, task: null, wait: 0, side: Math.random() < 0.5 ? 1 : -1, greeted: -99, stage: null });
    }
    return actors.get(id);
  };
  const say = (a, text, seconds = 3) => {
    a.bubble = text;
    a.bubbleFor = seconds;
  };
  const place = (a, stage, x, z, turn = 0) => {
    stage.scene.add(a.person.root);
    a.stage = stage;
    a.person.position.set(x, 0, z);
    a.person.root.rotation.y = turn;
  };
  const remove = (a) => {
    a.person.root.removeFromParent();
    a.stage = null;
    a.bubble = "";
  };

  const player = { x: 0, z: 0 };
  const gap = (x, z) => Math.hypot(x - player.x, z - player.z);
  // Walk towards (tx, tz), stepping round what is in the way. Returns the distance covered.
  function walkTo(a, tx, tz, speed, dt, strict = true) {
    const p = a.person.position, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.12) return 0;
    const step = Math.min(d, speed * dt), base = Math.atan2(dz, dx);
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
      const angle = base + off * a.side, cx = Math.cos(angle), cz = Math.sin(angle);
      if (strict && !(free(a.stage, p.x + cx * step, p.z + cz * step) && free(a.stage, p.x + cx * 0.45, p.z + cz * 0.45, 0.2))) continue;
      // not into the player (but never stuck behind them for good)
      const next = gap(p.x + cx * 0.3, p.z + cz * 0.3);
      if (next < 0.8 && next < gap(p.x, p.z) && (a.stuck ?? 0) < 2.5) continue;
      p.x += cx * step;
      p.z += cz * step;
      a.stuck = 0;
      a.person.face(Math.atan2(-cx, -cz), dt);
      return step;
    }
    a.stuck = (a.stuck ?? 0) + dt;
    return 0;
  }

  // ---------- where we are ----------
  let here = null; // { name, stage, owner? }
  let visitor = null; // the neighbour walking about in one's own garden
  let nextVisit = 22;
  let guard = null; // the owner's hedgehog in a visited garden

  function enter(name, stage, arg) {
    for (const a of actors.values()) if (a !== visitor?.a) remove(a);
    for (const p of peers.values()) p.person.root.removeFromParent();
    guard?.root.removeFromParent();
    guard = null;
    here = { name, stage };
    if (visitor && visitor.a.stage !== stage) { remove(visitor.a); visitor = null; }
    if (name === "square") {
      NEIGHBOURS.forEach((n, i) => {
        const a = actor(n.id);
        const [x, z] = POINTS[(i * 5 + 2) % POINTS.length];
        place(a, stage, x + between(-0.4, 0.4), z + between(-0.4, 0.4), between(0, 6.3));
        a.task = null;
        a.wait = between(0, 4);
      });
    }
    if (name === "visit") {
      const n = neighbourById[arg], home = Math.random() < 0.65;
      here.owner = arg;
      here.home = home;
      if (home) {
        const a = actor(arg);
        place(a, stage, stage.home.x, stage.home.z, Math.PI);
        a.watching = false;
        a.wait = 3.5;
        say(a, "🎵", 3.5);
      }
      guard = folk.pet(n.tint);
      if (guard) {
        stage.scene.add(guard.root);
        guard.root.position.set(0, 0, -3.6);
      }
    }
    for (const p of peers.values()) if (p.area === name) stage.scene.add(p.person.root);
  }

  // ---------- a neighbour drops by ----------
  function startVisit(garden, news) {
    const n = NEIGHBOURS[Math.floor(Math.random() * NEIGHBOURS.length)];
    const beds = rules.s.beds;
    const thirsty = beds.map((b, i) => i).filter((i) => beds[i].stage > 0 && beds[i].stage < 4 && !beds[i].wet);
    const ripe = beds.map((b, i) => i).filter((i) => beds[i].stage === 4);
    const r = Math.random();
    const stars = rules.beauty().stars, sights = rules.s.decor;
    const kind = thirsty.length && r < 0.35 ? "water" : ripe.length && r < 0.6 ? "steal" : stars && sights.length && r < 0.92 ? "admire" : "gift";
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const bed = kind === "water" ? pick(thirsty) : kind === "steal" ? pick(ripe) : -1;
    const sight = kind === "admire" ? pick(sights) : null;
    const end = sight ? [Math.sign(sight.x) * 0.3, sight.z] : bed < 0 ? [-0.65, 4.3] : [Math.sign(BEDS[bed].x) * 0.62, BEDS[bed].z];
    const a = actor(n.id);
    place(a, garden, 0, garden.exit, 0);
    visitor = { a, kind, bed, sight, path: [[0, end[1]], end], stage: "come", t: 0 };
    say(a, kind === "steal" ? "🤫" : "Mình ghé chơi nè!", 4);
    news(`${n.name} vừa ghé vườn bạn`);
  }

  // What a visitor does while the player is somewhere else: only the kind things.
  function quietVisit(news) {
    const n = NEIGHBOURS[Math.floor(Math.random() * NEIGHBOURS.length)];
    const beds = rules.s.beds;
    const dry = beds.find((b) => b.stage > 0 && b.stage < 4 && !b.wet);
    if (dry && Math.random() < 0.6) {
      dry.wet = true;
      dry.left = 4;
      news(`${n.name} đã tưới giúp vườn bạn`);
    } else if (rules.s.mail.length < 4) {
      rules.s.mail.push({ from: n.id, text: "Tặng bạn chút quà nè", coins: 15, flowers: { [n.likes]: 2 } });
      news(`${n.name} gửi quà vào hòm thư`);
      rules.changed();
    }
  }

  function updateVisitor(dt, changedBeds) {
    const v = visitor, a = v.a, beds = rules.s.beds;
    let walked = 0;
    if (v.stage === "come") {
      const [x, z] = v.path[0];
      walked = walkTo(a, x, z, v.kind === "steal" ? 0.9 : 1.5, dt, false);
      if (Math.hypot(a.person.position.x - x, a.person.position.z - z) < 0.14) {
        v.path.shift();
        if (!v.path.length) {
          v.stage = "do";
          v.t = v.kind === "steal" ? 6 : 1.8;
          if (v.kind === "steal") say(a, "✂️ …", 6);
        }
      }
    } else if (v.stage === "do") {
      if (v.sight) a.person.face(Math.atan2(a.person.position.x - v.sight.x, a.person.position.z - v.sight.z), dt);
      if (v.bed >= 0) a.person.face(Math.atan2(a.person.position.x - BEDS[v.bed].x, a.person.position.z - BEDS[v.bed].z), dt);
      v.t -= dt;
      if (v.t <= 0) {
        const n = a.n;
        if (v.kind === "water" && beds[v.bed].stage > 0 && beds[v.bed].stage < 4) {
          Object.assign(beds[v.bed], { wet: true, left: 4 });
          say(a, "💧 Tưới giúp bạn đó!", 3);
          ui.news(`${n.name} tưới giúp một luống`);
          rules.befriend(n.id, 1);
          changedBeds();
        } else if (v.kind === "steal" && beds[v.bed].stage === 4) {
          const kind = beds[v.bed].kind;
          beds[v.bed].stage = 3;
          say(a, "Hihi, xin mấy bông nha!", 3);
          ui.news(`${n.name} đã hái trộm hoa ${flowerName(kind)} nhà bạn!`);
          fx.burst(BEDS[v.bed].x, 0.45, BEDS[v.bed].z, 12);
          changedBeds();
        } else if (v.kind === "admire") {
          const { stars } = rules.beauty(), left = rules.tip();
          say(a, `Vườn ${"★".repeat(stars)} xinh quá!`, 3.5);
          ui.news(`${n.name} khen vườn đẹp, tặng ${left} xu`);
          fx.burst(a.person.position.x, 1.5, a.person.position.z, 14, 0.35);
          rules.changed();
        } else if (v.kind === "gift") {
          rules.s.mail.push({ from: n.id, text: "Quà cho hàng xóm nè", coins: 20, flowers: { [n.likes]: 3 } });
          say(a, "🎁 Quà trong hòm thư đó", 3);
          rules.changed();
        }
        v.stage = "go";
        v.path = [[0, a.person.position.z], [0, a.stage.exit]];
      }
    } else {
      const [x, z] = v.path[0];
      walked = walkTo(a, x, z, 1.7, dt, false);
      if (Math.hypot(a.person.position.x - x, a.person.position.z - z) < 0.14) {
        v.path.shift();
        if (!v.path.length) {
          remove(a);
          visitor = null;
          return;
        }
      }
    }
    a.person.step(dt, walked);
  }

  function catchThief() {
    const v = visitor;
    if (!v || v.kind !== "steal" || v.stage === "go") return false;
    v.kind = "caught";
    v.stage = "go";
    v.path = [[0, v.a.person.position.z], [0, v.a.stage.exit]];
    say(v.a, "Ối! Xin lỗi nha 🙈", 4);
    rules.s.coins += 20;
    rules.befriend(v.a.id, 1);
    ui.toast(`Bắt quả tang ${v.a.n.name}! Được đền 20 xu`, 3);
    fx.burst(v.a.person.position.x, 1.2, v.a.person.position.z, 16, 0.4);
    return true;
  }

  // ---------- saying hello ----------
  function reply(a, emote) {
    say(a, emote === "wave" ? a.n.lines[Math.floor(Math.random() * a.n.lines.length)] : EMOTES[emote] ?? "❤️", 3.5);
    a.wait = Math.max(a.wait, 3);
    a.lookAt = 3;
    if (time.value - a.greeted > 45) {
      a.greeted = time.value;
      const f = rules.s.friends[a.id], today = new Date().toDateString();
      if (f.visited !== today) {
        f.visited = today;
        rules.befriend(a.id, 1);
      }
      rules.did("greet");
    }
  }
  function greet(id) {
    const a = actors.get(id);
    if (a?.stage) reply(a, "wave");
  }
  function emoteNear(x, z, emote) {
    for (const a of actors.values())
      if (a.stage === here.stage && a !== visitor?.a && Math.hypot(a.person.position.x - x, a.person.position.z - z) < 3.6) reply(a, emote);
  }
  function thank(id, hearts) {
    const a = actors.get(id);
    if (a?.stage) {
      say(a, `Cảm ơn bạn nhiều! ♥+${hearts}`, 4);
      fx.burst(a.person.position.x, 1.4, a.person.position.z, 20, 0.4);
    }
  }

  // ---------- picking in a neighbour's garden ----------
  // Returns who caught the player, or null when the coast was clear.
  function witness(x, z) {
    if (here?.name !== "visit") return null;
    const owner = here.home ? actors.get(here.owner) : null;
    if (owner && owner.watching && Math.hypot(owner.person.position.x - x, owner.person.position.z - z) < 7) return "owner";
    if (guard && Math.hypot(guard.root.position.x - x, guard.root.position.z - z) < 1.35) return "guard";
    return null;
  }
  // what a would-be picker is told: who can see them right now
  function watch(x, z) {
    if (here?.name !== "visit") return null;
    const seen = witness(x, z), name = neighbourById[here.owner].name;
    if (seen === "owner") return { danger: true, text: `👀 ${name} đang nhìn!` };
    if (seen === "guard") return { danger: true, text: "🦔 Nhím canh vườn đang ở gần!" };
    return { danger: false, text: here.home ? `🎵 ${name} đang mải ngắm hoa` : `${name} đi vắng · coi chừng nhím` };
  }
  function scold() {
    const owner = here?.home ? actors.get(here.owner) : null;
    if (owner) say(owner, "Ơ kìa! Bắt quả tang nhé 😤", 3.5);
  }

  // ---------- real people ----------
  const peers = new Map();
  const AREAS = ["square", "meadow"];
  function setPeers(list) {
    const seen = new Set();
    list.forEach(({ id, mine, s }) => {
      const p = { id, mine, area: AREAS.includes(s.area) ? s.area : null, x: num(s.x, -12, 12), z: num(s.z, -12, 12), a: num(s.a, -100, 100), hue: num(s.hue, 0, 1), e: Object.hasOwn(EMOTES, s.e) ? s.e : null, n: whole(s.n, 0, 1e9), nick: s.nick };
      if (!s.area) return; // not told yet
      seen.add(p.id);
      let q = peers.get(p.id);
      if (!q) {
        q = { id: p.id, person: folk.person({ hue: p.hue }), area: null, bubble: "", bubbleFor: 0, n: -1 };
        q.person.position.set(p.x, 0, p.z);
        peers.set(p.id, q);
        ui.news(p.mine ? "Máy khác của bạn vừa vào xóm" : `${nameOf(p.nick)} vừa vào xóm (người thật)`);
      }
      Object.assign(q, { tx: p.x, tz: p.z, a: p.a, name: p.mine ? "Bạn (máy khác)" : nameOf(p.nick) });
      q.person.setHue(p.hue);
      if (q.area !== p.area) {
        q.area = p.area;
        q.person.root.removeFromParent();
        q.person.position.set(p.x, 0, p.z);
        if (here?.name === p.area) here.stage.scene.add(q.person.root);
      }
      if (p.n !== q.n && p.e) {
        if (q.n !== -1) Object.assign(q, { bubble: EMOTES[p.e], bubbleFor: 3.5 });
        q.n = p.n;
      } else if (q.n === -1) q.n = p.n;
    });
    for (const [id, q] of peers)
      if (!seen.has(id)) {
        q.person.root.removeFromParent();
        peers.delete(id);
      }
  }

  // ---------- every frame ----------
  function update(dt, at, changedBeds) {
    player.x = at.x;
    player.z = at.z;
    nextVisit -= dt;
    if (nextVisit <= 0) {
      nextVisit = between(40, 70);
      if (here?.name === "garden" && !visitor) startVisit(here.stage, ui.news);
      else if (here?.name !== "garden") quietVisit(ui.news);
    }
    if (visitor) updateVisitor(dt, changedBeds);

    for (const a of actors.values()) {
      if (a.bubbleFor > 0 && (a.bubbleFor -= dt) <= 0) a.bubble = "";
      if (!a.stage || a === visitor?.a) continue;
      let walked = 0;
      const p = a.person.position;
      const towardPlayer = Math.atan2(p.x - player.x, p.z - player.z);
      if (here.name === "square") {
        if (a.lookAt > 0) {
          a.lookAt -= dt;
          a.person.face(towardPlayer, dt);
        } else if (a.wait > 0) {
          a.wait -= dt;
          if (Math.random() < dt * 0.04 && !a.bubble) say(a, ["🌸", "🎵", "❤️", "😄", a.n.lines[0]][Math.floor(Math.random() * 5)], 2.5);
        } else if (!a.task) {
          const [x, z] = POINTS[Math.floor(Math.random() * POINTS.length)];
          a.task = [x + between(-0.5, 0.5), z + between(-0.5, 0.5)];
          a.stuck = 0;
        } else {
          walked = walkTo(a, a.task[0], a.task[1], 1.15, dt);
          if (Math.hypot(p.x - a.task[0], p.z - a.task[1]) < 0.3 || a.stuck > 1.2) {
            a.task = null;
            a.wait = between(2, 6);
          }
        }
      } else if (here.name === "visit") {
        // the owner potters: mostly looking at the flowers, now and then round at you
        a.wait -= dt;
        if (a.wait <= 0) {
          a.watching = !a.watching;
          a.wait = a.watching ? between(2.2, 3.2) : between(3.5, 5.5);
          say(a, a.watching ? "👀" : "🎵", a.wait);
        }
        a.person.face(a.watching ? towardPlayer : towardPlayer + Math.PI, dt * 0.6);
      }
      // step aside if the player walks into them
      const d = gap(p.x, p.z);
      if (d < 0.75 && d > 0.001) {
        const x = p.x + ((p.x - player.x) / d) * (0.75 - d), z = p.z + ((p.z - player.z) / d) * (0.75 - d);
        if (free(a.stage, x, z, 0.2)) p.set(x, 0, z);
      }
      a.person.step(dt, walked);
    }

    if (guard) {
      const z = -1.6 + Math.sin(time.value * 0.27) * 3.6;
      guard.follow(dt * 0.35, 0.1, z, null);
    }
    for (const q of peers.values()) {
      if (q.bubbleFor > 0 && (q.bubbleFor -= dt) <= 0) q.bubble = "";
      const p = q.person.position, dx = q.tx - p.x, dz = q.tz - p.z, d = Math.hypot(dx, dz);
      const step = d > 3 ? d : Math.min(d, Math.max(d * 6, 1) * dt);
      if (d > 0.01) {
        p.x += (dx / d) * step;
        p.z += (dz / d) * step;
      }
      q.person.face(q.a, dt);
      q.person.step(dt, d > 0.05 ? step : 0);
    }
  }

  // name tags for whoever is in this place
  function tags(open) {
    const out = [];
    for (const a of actors.values()) {
      if (!a.stage || a.stage !== here?.stage) continue;
      const p = a.person.position;
      out.push({
        key: a.id, name: a.n.name, hearts: rules.s.friends[a.id].hearts, bubble: a.bubble,
        at: p.clone().setY(a.n.height + 0.12),
        tap: () => (a === visitor?.a && catchThief()) || open(a.id),
      });
    }
    for (const q of peers.values())
      if (q.area === here?.name) out.push({ key: `peer-${q.id}`, name: q.name, real: true, bubble: q.bubble, at: q.person.position.clone().setY(1.74) });
    return out;
  }

  // who is close enough to talk to
  function near(x, z, reach = 1.5) {
    let best = null, gap = reach;
    for (const a of actors.values()) {
      if (a.stage !== here?.stage) continue;
      const d = Math.hypot(a.person.position.x - x, a.person.position.z - z);
      if (d < gap) { gap = d; best = a; }
    }
    return best && { id: best.id, x: best.person.position.x, z: best.person.position.z, thief: best === visitor?.a && visitor.kind === "steal" && visitor.stage !== "go" };
  }

  return {
    enter, update, tags, near, greet, emoteNear, thank, witness, watch, scold, catchThief, setPeers,
    get owner() { return here?.name === "visit" ? here.owner : null; },
    // for the automated test only
    visitNow: () => { nextVisit = 0; },
    state: () => ({
      visitor: visitor && { id: visitor.a.id, kind: visitor.kind, stage: visitor.stage }, peers: peers.size, home: here?.home,
      at: [...actors.values()].filter((a) => a.stage === here?.stage).map((a) => [a.person.position.x, a.person.position.z]),
    }),
  };
}
