// The game's rules and saved progress. Nothing here touches the screen or the 3D scene.
import { SPECIES, speciesById } from "./flora.js";
import {
  baseOf, OPENS, CROSSES, crossById, crossOf, tierOf, TIERS, BOOK, DECOR, decorById, LANDS, BEAUTY,
  GAMES, gameById, STAR_PAY, CUPS, WHEEL, PRIZES, STORY, DAILY, CHESTS, WEEK,
  JEWELS, CROWN, CONTESTS, PLACE_PAY, RANKS, WEEK_PAY, TRIAL_DAYS, TRIAL_WINS, SEASON_WEEKS,
} from "./catalog.js";
import { nameOf, newName, num, whole, code } from "./online.js";
import { NEIGHBOURS, LOCALS, DAY, weekNow, weekPart, seasonOf, neighbourRows, byPoints, moved, upTo } from "./table.js";
export { NEIGHBOURS, LOCALS, weekNow };

const PRICE = { daisy: 3, tulip: 4, mum: 4, sun: 5, lav: 5, rose: 6 };
export const priceOf = (kind) => PRICE[kind] ?? TIERS[tierOf(kind)].price;
export const PER_BED = 15;
export const flowerName = (id) => crossById[id]?.name ?? speciesById[id]?.name ?? id;
// Every kind there is, the plain ones first.
export const KINDS = [...SPECIES.map((f) => f.id), ...CROSSES.map((c) => c.id)];
// ... and with the jewel flowers, which are not part of the book.
export const EVERY = [...KINDS, ...JEWELS.map((c) => c.id), CROWN.id];
// Beds that touch: across the path, and before and behind.
export const beside = (b) => [b ^ 1, b - 2, b + 2].filter((i) => i >= 0 && i < 8);

export const neighbourById = Object.fromEntries(NEIGHBOURS.map((n) => [n.id, n]));

export const LEVELS = [
  { at: 0, name: "Người quen" },
  { at: 5, name: "Bạn mới" },
  { at: 15, name: "Bạn thân" },
  { at: 35, name: "Tri kỷ" },
];
export const friendLevel = (hearts) => LEVELS.findLastIndex((l) => hearts >= l.at);

export const BUTTERFLIES = [
  { id: "gold", name: "Bướm vàng nghệ", colour: "#ffb12e" },
  { id: "sky", name: "Bướm xanh trời", colour: "#59c9ff" },
  { id: "rose", name: "Bướm hồng đào", colour: "#ff7fb6" },
  { id: "lemon", name: "Bướm chanh", colour: "#ffe04a" },
  { id: "violet", name: "Bướm tím", colour: "#b98bff" },
  { id: "amber", name: "Bướm hổ phách", colour: "#ff8a4a" },
];

// ---------- guild race ----------
export const RACE_SECONDS = 10 * 60;
export const MY_GUILD = { name: "Hội Sương Mai", mates: ["may", "suong", "na"] };
export const RIVALS = [
  { name: "Hội Nắng Vàng", pace: 0.62 },
  { name: "Hội Trăng Non", pace: 0.48 },
  { name: "Hội Lá Xanh", pace: 0.36 },
];
export const MATES_PACE = 0.2;
export const POINTS = { sow: 1, water: 2, pick: 6, help: 5, gift: 8, arrange: 15, order: 20, butterfly: 4, visit: 3, greet: 1, wild: 2, cross: 25, game: 6, star: 4, win: 30, decorate: 3, arena: 8, arenatop: 12, arenawin: 20 };
export const XP = { sow: 2, water: 3, pick: 12, help: 6, gift: 8, arrange: 14, order: 20, butterfly: 5, visit: 4, greet: 1, wild: 3, steal: 2, cross: 25, decorate: 6, arena: 4, arenatop: 6, arenawin: 10 };
export const MILESTONES = [
  { at: 50, coins: 60 },
  { at: 150, coins: 150 },
  { at: 300, coins: 320 },
];

export const xpNeed = (level) => 50 + (level - 1) * 40;

export const PAIRS = [
  { of: ["rose", "daisy"], name: "Tinh Khôi", bonus: 8 },
  { of: ["tulip", "lav"], name: "Mộng Mơ", bonus: 8 },
  { of: ["sun", "mum"], name: "Nắng Ấm", bonus: 8 },
  { of: ["sun", "daisy"], name: "Đồng Nội", bonus: 6 },
  { of: ["rose", "tulip"], name: "Ngọt Ngào", bonus: 6 },
  { of: ["lav", "daisy"], name: "Sương Mai", bonus: 6 },
];
export function judge(stems) {
  const kinds = new Set(stems.map(baseOf)), looks = new Set(stems), rare = stems.reduce((n, k) => n + tierOf(k), 0);
  const pair = PAIRS.filter((p) => p.of.every((k) => kinds.has(k))).sort((a, b) => b.bonus - a.bonus)[0];
  const score = stems.length * 4 + Math.min(3, looks.size) * 5 + (pair?.bonus ?? 0) + (stems.length === 3 || stems.length === 5 ? 4 : 0) + rare * 3;
  const stars = score >= 45 ? 3 : score >= 31 ? 2 : 1;
  const value = Math.round(stems.reduce((s, k) => s + priceOf(k), 0) * 1.4 + score);
  return { score, stars, value, name: `Bó ${pair?.name ?? (looks.size === 1 ? flowerName(stems[0]) : "Vườn Nhà")}` };
}

// ---------- saved state ----------
const KEY = "vuon-suong-mai-2";
const today = () => {
  const d = new Date(), two = (n) => String(n).padStart(2, "0"); // the player's own midnight
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
const pickOf = (list) => list[Math.floor(Math.random() * list.length)];
const drawOf = (list, weight) => {
  let r = Math.random() * list.reduce((t, x) => t + weight(x), 0);
  return list.find((x) => (r -= weight(x)) < 0) ?? list[0];
};
// Two easy ones and three from everything there is.
function todays() {
  const mixed = [...DAILY].sort(() => Math.random() - 0.5), easy = mixed.filter((q) => ["sow", "water", "pick", "greet"].includes(q.id)).slice(0, 2);
  return [...easy, ...mixed.filter((q) => !easy.includes(q)).slice(0, 3)].map((q) => q.id);
}

function fresh() {
  const first = [["tulip", 4], ["daisy", 4], ["rose", 4], ["tulip", 3], ["mum", 4], ["lav", 4], ["sun", 4], [null, 0]];
  return {
    beds: first.map(([kind, stage]) => ({ kind, stage, wet: false, left: 0 })),
    coins: 40, xp: 0, level: 1, seed: "rose", hue: 0, mute: false, bots: true,
    basket: { tulip: 4, daisy: 4, rose: 3, sun: 0, lav: 0, mum: 0 },
    bouquets: [],
    friends: Object.fromEntries(NEIGHBOURS.map((n) => [n.id, { hearts: 0, beds: null, made: 0, stolen: 0, visited: "" }])),
    day: today(), quests: {}, daily: todays(), chests: [],
    story: { at: 0, n: 0 }, week: { n: 0, last: "" },
    seeds: {}, strange: 0, book: {}, bookPaid: [], tries: {},
    tickets: 0, items: {}, land: 0,
    decor: [{ id: "fountain", x: 3.45, z: 4.75, a: 0 }, { id: "bench", x: -3.45, z: 4.7, a: Math.PI / 2 }],
    best: {}, stars: {}, plays: {}, cup: 0, spins: 1,
    butterflies: {},
    mail: [{ from: "suong", text: "Chào mừng em đến xóm hoa!", coins: 30, flowers: { rose: 2 } }],
    orders: [],
    race: null,
    gems: 0, jewels: {}, nick: newName(), key: Math.random().toString(36).slice(2, 10),
    arena: { week: weekNow(), pts: 0, rank: 0, season: 0, crowns: [], played: 0, wins: 0, day: "", dayGems: 0, dayWins: 0, met: {}, games: {}, last: null },
  };
}

export function createRules(hot) {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(KEY) || "null");
  } catch { /* storage may be closed to the page */ }
  const base = fresh();
  const s = { ...base, ...(hot?.beds && hot.basket ? hot : stored ?? {}) };
  s.friends = { ...base.friends, ...s.friends };
  s.arena = { ...base.arena, ...s.arena };
  s.daily = s.daily.filter((id) => DAILY.some((q) => q.id === id));
  // Old saves may have been written while the chosen seed or a growing flower was missing.
  // Heal those records so the garden can always draw its beds again.
  if (!s.seed) s.seed = base.seed;
  for (const bed of s.beds) if (bed.stage > 0 && !bed.kind) bed.kind = "rose";
  s.bots = s.bots !== false;
  const listeners = new Set();
  const tell = (type, data) => listeners.forEach((f) => f(type, data));

  function newDay() {
    newWeek();
    if (s.day === today()) return;
    Object.assign(s, { day: today(), quests: {}, daily: todays(), chests: [], plays: {}, spins: Math.max(s.spins ?? 0, 1 + (placed("balloon") ? 1 : 0)) }); // turns bought and not used stay
    if (placed("house")) {
      s.strange += 1;
      tell("news", "🦔 Nhím đào được một hạt lạ cho bạn!");
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch { /* keep playing without saving */ }
  }
  function gainXp(n) {
    s.xp += n;
    while (s.xp >= xpNeed(s.level)) {
      s.xp -= xpNeed(s.level);
      s.level += 1;
      s.coins += 40 + s.level * 10;
      tell("level", s.level);
    }
  }

  // Everything the player does passes through here: experience, quests and race points.
  function did(event, n = 1) {
    newDay();
    gainXp((XP[event] ?? 0) * n);
    const step = STORY[s.story.at];
    if (step?.event === event && s.story.n < step.need) {
      s.story.n = Math.min(step.need, s.story.n + n);
      if (s.story.n >= step.need) tell("story", step);
    }
    for (const q of quests()) {
      if (q.event !== event) continue;
      const at = (s.quests[q.id] ??= { n: 0, claimed: false });
      if (at.n >= q.need) continue;
      at.n = Math.min(q.need, at.n + n);
      if (at.n >= q.need) tell("quest", q);
    }
    if (s.race && POINTS[event]) s.race.mine += POINTS[event] * n;
    tell("change");
  }

  const count = () => Object.values(s.basket).reduce((a, b) => a + b, 0);
  const add = (flower, n) => (s.basket[flower] = (s.basket[flower] ?? 0) + n);
  const addAll = (flowers) => Object.entries(flowers ?? {}).forEach(([k, n]) => add(k, n));

  // ---------- rewards ----------
  // Hands over anything a list can promise and says what it was.
  function give({ coins = 0, xp = 0, tickets = 0, strange = 0, decor = {}, surprise = 0, flowers = null }) {
    const got = [];
    s.coins += coins;
    s.tickets += tickets;
    s.strange += strange;
    const things = { ...decor };
    for (let i = 0; i < surprise; i++) {
      const d = pickOf(DECOR.filter((x) => x.price && x.price < 450));
      things[d.id] = (things[d.id] ?? 0) + 1;
    }
    for (const [id, n] of Object.entries(things)) s.items[id] = (s.items[id] ?? 0) + n;
    addAll(flowers);
    if (coins) got.push(`${coins} xu`);
    if (tickets) got.push(`${tickets} phiếu`);
    if (strange) got.push(`${strange} hạt lạ`);
    for (const [id, n] of Object.entries(things)) got.push(`${n > 1 ? `${n} ` : ""}${decorById[id].name}`);
    if (xp) gainXp(xp);
    tell("change");
    return got.join(" + ");
  }

  // ---------- quests: the story and five things a day ----------
  const quests = () => s.daily.map((id) => DAILY.find((q) => q.id === id));
  const questState = (id) => s.quests[id] ?? { n: 0, claimed: false };
  const questsDone = () => quests().filter((q) => questState(q.id).claimed).length;
  function claimChest(i) {
    const c = CHESTS[i];
    if (!c || s.chests.includes(i) || questsDone() < c.at) return null;
    s.chests.push(i);
    return give(c);
  }
  const NOW = { beauty: () => beauty().stars, crosses: () => CROSSES.filter((c) => s.book[c.id]).length, land: () => s.land };
  // The step of the story one is at: how far, and whether its reward is waiting. Null once told.
  function story() {
    const step = STORY[s.story.at];
    if (!step) return null;
    const n = Math.min(step.need, step.now ? NOW[step.now]() : s.story.n);
    return { ...step, n, ready: n >= step.need, first: s.story.at === 0 || STORY[s.story.at - 1].ch !== step.ch };
  }
  function claimStory() {
    const step = story();
    if (!step?.ready) return null;
    s.story = { at: s.story.at + 1, n: 0 };
    return { ...step, got: give(step) };
  }
  const canCheckIn = () => s.week.last !== today();
  function checkIn() {
    if (!canCheckIn()) return null;
    const day = WEEK[s.week.n % WEEK.length];
    s.week = { n: s.week.n + 1, last: today() };
    return give(day);
  }

  function claimQuest(id) {
    const q = quests().find((x) => x.id === id), at = s.quests[id];
    if (!q || !at || at.n < q.need || at.claimed) return false;
    at.claimed = true;
    s.coins += q.coins;
    gainXp(q.xp);
    if (s.race) s.race.mine += 10;
    tell("change");
    return true;
  }
  const questsReady = () => quests().filter((q) => questState(q.id).n >= q.need && !questState(q.id).claimed).length +
    CHESTS.filter((c, i) => questsDone() >= c.at && !s.chests.includes(i)).length + (story()?.ready ? 1 : 0) + (canCheckIn() ? 1 : 0);

  // ---------- seeds, crossing and the book of flowers ----------
  const isOpen = (kind) => s.level >= (OPENS[kind] ?? 1);
  // A jewel flower stays once it is one's own; one lent for a few days wilts from the seed bar after.
  const hasJewel = (kind) => s.jewels[kind] === true || s.jewels[kind] > Date.now();
  const canSow = (kind) => (kind === "strange" ? s.strange > 0 : tierOf(kind) > 3 ? hasJewel(kind) : crossById[kind] ? (s.seeds[kind] ?? 0) > 0 : isOpen(kind));
  const plain = () => (canSow(s.plain) ? s.plain : "rose");
  function choose(kind) {
    if (!kind) return;
    s.seed = kind;
    if (!tierOf(kind) && kind !== "strange") s.plain = kind;
    tell("change");
  }
  // A seed nobody can name: any cross at all, more often one not seen yet.
  function strangeKind() {
    const unseen = CROSSES.filter((c) => !s.book[c.id]);
    return drawOf(unseen.length && Math.random() < 0.65 ? unseen : CROSSES, (c) => [0, 70, 24, 6][c.tier]).id;
  }
  function sow(bed) {
    if (!canSow(s.seed)) s.seed = plain();
    const asked = s.seed, mystery = asked === "strange";
    const kind = mystery ? strangeKind() : asked;
    if (mystery) s.strange -= 1;
    else if (tierOf(kind) && tierOf(kind) < 4) s.seeds[kind] -= 1;
    Object.assign(bed, { kind, stage: 1, wet: false, left: 0, mystery });
    if (!canSow(s.seed)) s.seed = plain();
    did("sow");
    if (tierOf(kind)) did("sowrare");
    return { kind, mystery };
  }
  const growTime = (kind) => TIERS[tierOf(kind)].grow ?? 1;
  const growth = (kind) => growTime(kind) * (placed("windmill") ? 0.7 : 1);

  // Which beds in bloom could give a new flower together: [bed, bed, cross].
  function matches(beds = s.beds) {
    const out = [];
    beds.forEach((bed, a) => {
      if (bed.stage !== 4) return;
      for (const b of beside(a)) {
        const cross = b > a && beds[b].stage === 4 && crossOf(bed.kind, beds[b].kind);
        if (cross) out.push([a, b, cross]);
      }
    });
    return out;
  }
  const found = () => KINDS.filter((k) => s.book[k]).length;
  function discover(kind) {
    if (s.book[kind] || tierOf(kind) > 3) return false;
    s.book[kind] = today();
    const coins = [10, 40, 100, 250][tierOf(kind)];
    s.coins += coins;
    tell("discover", { kind, coins });
    return true;
  }
  const chanceOf = (cross) => {
    if (!CROSSES.some((c) => s.book[c.id])) return 1; // the very first always works
    return Math.min(1, TIERS[cross.tier].chance + (placed("hive") ? 0.2 : 0) + (s.tries[cross.id] ?? 0) * 0.15);
  };
  // Picks a bed. The bees may have carried something over from the bed beside it.
  function pick(b, beds = s.beds) {
    const bed = beds[b], kind = bed.kind;
    const pairs = matches(beds).filter(([x, y]) => x === b || y === b).map((m) => m[2]).sort((x, y) => !!s.book[x.id] - !!s.book[y.id] || y.tier - x.tier);
    Object.assign(bed, { kind: null, stage: 0, wet: false, mystery: false });
    add(kind, PER_BED);
    const out = { kind, back: false, cross: null, missed: null };
    // a cross gives a seed of its own now and then
    if (tierOf(kind) && Math.random() < ([0, 0.7, 0.5, 0.35][tierOf(kind)] ?? 0)) {
      s.seeds[kind] = (s.seeds[kind] ?? 0) + 1;
      out.back = true;
    }
    const cross = pairs[0];
    if (cross) {
      if (Math.random() < chanceOf(cross)) {
        s.tries[cross.id] = 0;
        s.seeds[cross.id] = (s.seeds[cross.id] ?? 0) + 1;
        out.cross = cross;
      } else {
        s.tries[cross.id] = (s.tries[cross.id] ?? 0) + 1;
        out.missed = cross;
      }
    }
    did("pick");
    discover(kind);
    if (out.cross) {
      did("cross");
      discover(cross.id);
      choose(cross.id);
    }
    return out;
  }
  function claimBook(i) {
    const m = BOOK[i];
    if (!m || s.bookPaid.includes(i) || found() < m.at) return null;
    s.bookPaid.push(i);
    return give(m);
  }
  const bookReady = () => BOOK.filter((m, i) => found() >= m.at && !s.bookPaid.includes(i)).length;

  // ---------- the garden's own look ----------
  const placed = (id) => s.decor.filter((d) => d.id === id).length;
  function beauty(list = s.decor) {
    const seen = {};
    let points = s.land * 15;
    for (const d of list) {
      const n = (seen[d.id] = (seen[d.id] ?? 0) + 1); // the same thing over and over counts for less
      points += decorById[d.id].beauty * ([1, 0.7, 0.5, 0.35, 0.25][n - 1] ?? 0.12);
    }
    points = Math.round(points);
    const stars = BEAUTY.findLastIndex((at) => points >= at);
    return { points, stars, next: BEAUTY[stars + 1] ?? null, from: BEAUTY[stars] };
  }
  const canBuy = (d) => s.level >= d.level && (d.tickets ? s.tickets >= d.tickets : s.coins >= d.price);
  // Sets a thing down; one from the store room first, else it is paid for now.
  function putDecor(id, x, z, a) {
    const d = decorById[id];
    if (s.items[id] > 0) s.items[id] -= 1;
    else if (canBuy(d)) d.tickets ? (s.tickets -= d.tickets) : (s.coins -= d.price);
    else return false;
    s.decor.push({ id, x, z, a });
    did("decorate");
    return true;
  }
  function storeDecor(i) {
    const [d] = s.decor.splice(i, 1);
    if (d) s.items[d.id] = (s.items[d.id] ?? 0) + 1;
    tell("change");
    return d;
  }
  const nextLand = () => LANDS[s.land + 1] ?? null;
  function buyLand() {
    const next = nextLand();
    if (!next || s.coins < next.price || s.level < next.level) return false;
    s.coins -= next.price;
    s.land += 1;
    gainXp(20);
    tell("change");
    return true;
  }
  // What a visitor leaves for the sight of it.
  function tip() {
    const n = beauty().stars * 4;
    s.coins += n;
    return n;
  }

  // ---------- the fair ----------
  const TICKET_PLAYS = 3; // plays of each game a day that pay tickets
  function finishGame(id, score, { place = 0, cup = 0 } = {}) {
    const g = gameById[id];
    const stars = id === "race" ? Math.max(0, 4 - place) : g.stars.filter((at) => score >= at).length;
    const paid = s.plays[id] ?? 0, record = id === "race" ? false : score > (s.best[id] ?? 0);
    s.plays[id] = paid + 1;
    if (id !== "race") s.best[id] = Math.max(s.best[id] ?? 0, score);
    s.stars[id] = Math.max(s.stars[id] ?? 0, stars);
    const pay = STAR_PAY[stars], coins = id === "race" ? CUPS[cup].pay[place - 1] + Math.round(score / 2) : pay.coins + (record && paid ? 10 : 0);
    let opened = null;
    if (id === "race" && place <= (cup === 0 ? 3 : 1) && s.cup === cup && CUPS[cup + 1]) {
      s.cup = cup + 1;
      opened = CUPS[cup + 1].name;
    }
    const tickets = paid < TICKET_PLAYS ? pay.tickets : 0;
    const got = give({ coins, tickets, xp: pay.xp });
    did(id === "race" ? "race" : "game");
    if (id === "race") did("game");
    if (stars) did("star", stars);
    if (id === "race" && place <= 3) did("podium");
    if (id === "race" && place === 1) did("win");
    return { stars, got, record, opened, tickets, left: Math.max(0, TICKET_PLAYS - paid - 1) };
  }
  const ticketPlays = (id) => Math.max(0, TICKET_PLAYS - (s.plays[id] ?? 0));
  const starsOf = () => GAMES.reduce((n, g) => n + (s.stars[g.id] ?? 0), 0);
  function spin() {
    if (s.spins < 1) return null;
    s.spins -= 1;
    const at = WHEEL.indexOf(drawOf(WHEEL, (w) => w.w));
    tell("change");
    return { at, take: () => give(WHEEL[at]) }; // handed over when the wheel has stopped
  }
  function buyPrize(id) {
    const p = PRIZES.find((x) => x.id === id);
    if (!p || s.tickets < p.tickets) return false;
    s.tickets -= p.tickets;
    if (id === "spin") s.spins += 1;
    else s.strange += 1;
    tell("change");
    return true;
  }

  // ---------- contests ----------
  const A = () => s.arena;
  // The table of the week or of the season. Neighbours played by the game are marked as such;
  // the others are people met in contests, with the points they had when last seen.
  // On a server that keeps everybody's points, the table is the one it sent.
  function table(season = false, week = A().week, part = weekPart()) {
    if (A().shared) return (common[season]?.rows ?? []).map((r) => (r.l === undefined
      ? { n: r.n, pts: r.pts, name: nameOf(r.nick), hue: num(r.hue, 0, 1), who: whole(r.nick?.[0], 0, 99), me: !!r.me, real: !r.me }
      : { ...LOCALS[whole(r.l, 0, LOCALS.length - 1)], n: r.n, pts: r.pts, local: true }));
    const a = A(), rows = [{ me: true, name: nameOf(s.nick), hue: s.hue, who: s.nick[0], pts: season ? a.season + a.pts : a.pts }];
    rows.push(...neighbourRows({ season, week, part, rank: a.rank }));
    for (const [key, m] of Object.entries(a.met)) if (m.week === week) rows.push({ key, name: nameOf(m.nick), hue: m.hue, who: m.nick[0], pts: season ? m.season : m.pts, real: true });
    return byPoints(rows);
  }
  function lend(days = TRIAL_DAYS) {
    const free = JEWELS.filter((j) => !hasJewel(j.id));
    if (!free.length) return null;
    const j = pickOf(free);
    s.jewels[j.id] = Date.now() + days * DAY;
    return j;
  }
  function own(kind) {
    s.jewels[kind] = true;
    return crossById[kind];
  }
  // What the server says about points: how things stand, how weeks ended, what a round was worth.
  const common = {}; // the two tables, by "is it the season's?"
  function server(m) {
    const a = A(), stand = (pts, season, rank) => Object.assign(a, { pts: whole(pts, 0, 1e7), season: whole(season, 0, 1e7), rank: whole(rank, 0, RANKS.length - 1) });
    let closed = false;
    if (m.t === "hi") a.shared = !!m.shared; // the same garden may be opened with and without a common table
    else if (m.t === "you") {
      s.pass = code(m.key) ?? s.pass;
      Object.assign(a, { shared: true, week: whole(m.week, 0, 1e5) });
      stand(m.pts, m.season, m.rank);
      for (const end of Array.isArray(m.ends) ? m.ends.filter(Boolean) : []) {
        const week = whole(end.week, 0, 1e5);
        if (week <= (a.closed ?? -1)) continue; // handed out before
        a.closed = week;
        closeWeek(whole(end.place, 0, 1e6), whole(end.was, 0, RANKS.length - 1), whole(end.rank, 0, RANKS.length - 1), whole(end.crown, 0, 1e5));
        closed = true;
      }
    } else if (m.t === "paid") stand(m.total, m.season, m.rank);
    const seen = m.t === "tb" ? m : m.table;
    if (seen && Array.isArray(seen.rows)) common[!!m.season && m.t === "tb"] = { rows: seen.rows.slice(0, 40), place: whole(seen.place, 0, 1e6), of: whole(seen.of, 0, 1e6), up: whole(seen.up, 0, 1e6) };
    tell("change");
    return closed;
  }
  // The prizes of a week that ended, and of the season if it was won.
  function closeWeek(place, was, rank, crown) {
    const a = A(), pay = place ? WEEK_PAY[place - 1] ?? { gems: 2 } : null, got = pay ? [`${pay.gems} Sương Ngọc`] : [];
    s.gems += pay?.gems ?? 0;
    if (pay?.jewel) {
      const free = JEWELS.filter((j) => s.jewels[j.id] !== true);
      if (free.length) got.push(own(pickOf(free).id).name);
    } else if (pay?.trial) {
      const j = lend();
      if (j) got.push(`${j.name} trồng thử ${TRIAL_DAYS} ngày`);
    }
    a.last = { place, got: got.join(" + "), was, rank };
    if (crown) {
      own(CROWN.id);
      a.crowns.push(crown);
      a.last.crown = crown;
    }
  }
  // How far up one has to be to climb a league, and how long the table is.
  const goal = () => { const of = A().shared ? common[false]?.of ?? 10 : table().length; return { of, up: upTo(of) }; };
  // A new week: the old table is closed, prizes are handed out, the best move up and the last down.
  function newWeek() {
    const a = A(), now = weekNow();
    if (a.shared || a.week === now) return;
    if (a.pts > 0) {
      const rows = table(false, a.week, 1), place = rows.findIndex((r) => r.me) + 1, was = a.rank;
      a.rank = moved(a.rank, place, rows.length);
      closeWeek(place, was, a.rank, 0);
    }
    if (seasonOf(a.week) !== seasonOf(now)) {
      if (a.season + a.pts > 0 && table(true, a.week, 1)[0].me) {
        own(CROWN.id);
        a.crowns.push(seasonOf(a.week) + 1);
        a.last = { ...a.last, crown: seasonOf(a.week) + 1 };
      }
      a.season = 0;
    } else a.season += a.pts;
    Object.assign(a, { week: now, pts: 0, met: {} });
    tell("change");
  }
  function contestDay() {
    const a = A();
    if (a.day !== today()) Object.assign(a, { day: today(), dayGems: 0, dayWins: 0 });
    return a;
  }
  // `real`: how many other people took part. Against neighbours alone the points count once and
  // only a few gems a day can be won; against people everything counts double.
  const LOCAL_GEMS = 5;
  function finishContest({ id, place, real = 0, won = place === 1 }) {
    newWeek();
    const a = contestDay(), pay = PLACE_PAY[Math.min(place, 8) - 1], times = real ? 2 : 1;
    const pts = pay.pts * times, g = (a.games[id] ??= { n: 0, wins: 0 });
    let gems = real ? [4, 2, 1][place - 1] ?? 0 : place === 1 ? 1 : 0;
    if (!real) { gems = Math.min(gems, LOCAL_GEMS - a.dayGems); a.dayGems += gems; }
    if (!a.shared) a.pts += pts; // else the server says what it was worth
    a.played += 1;
    g.n += 1;
    s.gems += gems;
    let lent = null;
    if (won) {
      a.wins += 1;
      g.wins += 1;
      if (++a.dayWins === TRIAL_WINS) lent = lend();
    }
    const got = [give({ coins: pay.coins * times, xp: pay.xp }), gems ? `${gems} Sương Ngọc` : null, lent ? `${lent.name} trồng thử ${TRIAL_DAYS} ngày` : null].filter(Boolean).join(" + ");
    did("arena");
    if (place <= 3) did("arenatop");
    if (won) did("arenawin");
    return { pts: a.shared ? null : pts, gems, got, lent, place: table().findIndex((r) => r.me) + 1, of: table().length, left: Math.max(0, TRIAL_WINS - a.dayWins) };
  }
  // Someone met in a contest: their points, for the table. `key` is a random word of their own.
  function meet(key, { nick, hue, pts, season, week }) {
    const a = A();
    if (a.shared || key === s.key || week !== a.week) return;
    const keys = Object.keys(a.met);
    if (!a.met[key] && keys.length >= 60) delete a.met[keys[0]];
    a.met[key] = { nick, hue, pts, season, week };
  }
  function buyJewel(id) {
    const j = JEWELS.find((x) => x.id === id);
    if (!j || s.jewels[id] === true || s.gems < j.gems) return false;
    s.gems -= j.gems;
    own(id);
    choose(id);
    return true;
  }

  // ---------- shop and orders ----------
  function sell(flower) {
    const n = s.basket[flower] ?? 0;
    if (!n) return 0;
    const got = n * priceOf(flower);
    s.basket[flower] = 0;
    s.coins += got;
    tell("change");
    return got;
  }
  function sellBouquet(i) {
    const [b] = s.bouquets.splice(i, 1);
    if (!b) return 0;
    s.coins += b.value;
    tell("change");
    return b.value;
  }
  function makeOrder() {
    const who = pickOf(NEIGHBOURS).id;
    const known = CROSSES.filter((c) => s.book[c.id]).map((c) => c.id), plainOnes = SPECIES.map((x) => x.id).filter(isOpen);
    const kinds = plainOnes.sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 2));
    if (known.length && Math.random() < 0.4) kinds[0] = pickOf(known);
    const need = Object.fromEntries(kinds.map((k) => [k, 4 + Math.floor(Math.random() * 9)]));
    const pay = Math.round(Object.entries(need).reduce((t, [k, n]) => t + priceOf(k) * n, 0) * 1.8);
    return { who, need, pay };
  }
  const canFill = (o) => Object.entries(o.need).every(([k, n]) => (s.basket[k] ?? 0) >= n);
  function fill(i) {
    const o = s.orders[i];
    if (!o || !canFill(o)) return false;
    for (const [k, n] of Object.entries(o.need)) s.basket[k] -= n;
    s.coins += o.pay;
    s.orders[i] = makeOrder();
    befriend(o.who, 2);
    did("order");
    return true;
  }
  while (s.orders.length < 3) s.orders.push(makeOrder());

  // ---------- friends ----------
  function befriend(id, hearts) {
    const f = s.friends[id];
    const before = friendLevel(f.hearts);
    f.hearts = Math.max(0, f.hearts + hearts);
    const after = friendLevel(f.hearts);
    if (after > before) {
      const n = neighbourById[id];
      s.mail.push({ from: id, text: `Mình thành ${LEVELS[after].name.toLowerCase()} rồi nè!`, coins: 30 * after, flowers: { [n.likes]: 4 * after } });
      tell("friend", { id, level: after });
    }
    tell("change");
  }
  // A neighbour's garden moves on by itself: a new layout every few minutes.
  function gardenOf(id) {
    const f = s.friends[id], n = neighbourById[id];
    if (!f.beds || Date.now() - f.made > 3 * 60_000) {
      f.beds = Array.from({ length: 8 }, (_, i) => {
        const r = Math.random();
        const stage = i < 3 ? 4 : i < 5 ? 2 + (r < 0.5 ? 1 : 0) : r < 0.5 ? 4 : r < 0.8 ? 3 : 2;
        return { kind: n.grows[(i + Math.floor(r * 3)) % n.grows.length], stage, wet: false, left: 0, thirsty: stage < 4 };
      });
      f.made = Date.now();
      f.stolen = 0;
    }
    return f.beds;
  }
  function giveFlowers(id, flower, n = 3) {
    if ((s.basket[flower] ?? 0) < n) return 0;
    s.basket[flower] -= n;
    const hearts = (neighbourById[id].likes === baseOf(flower) ? 3 : 2) + tierOf(flower) * 2;
    befriend(id, hearts);
    did("gift");
    return hearts;
  }
  function giveBouquet(id, i) {
    const [b] = s.bouquets.splice(i, 1);
    if (!b) return 0;
    const hearts = b.stars * 3 + (b.stems.some((k) => baseOf(k) === neighbourById[id].likes) ? 2 : 0);
    befriend(id, hearts);
    did("gift");
    return hearts;
  }
  function claimMail(i) {
    const [m] = s.mail.splice(i, 1);
    if (!m) return null;
    s.coins += m.coins ?? 0;
    addAll(m.flowers);
    tell("change");
    return m;
  }

  // ---------- bouquets and butterflies ----------
  function arrange(stems, wrap) {
    const need = {};
    for (const k of stems) need[k] = (need[k] ?? 0) + 1;
    if (stems.length < 3 || Object.entries(need).some(([k, n]) => (s.basket[k] ?? 0) < n)) return null;
    for (const [k, n] of Object.entries(need)) s.basket[k] -= n;
    const bouquet = { stems: [...stems], wrap, ...judge(stems) };
    s.bouquets.push(bouquet);
    if (s.bouquets.length > 8) s.bouquets.shift();
    did("arrange");
    return bouquet;
  }
  function caught(kind) {
    const first = !s.butterflies[kind];
    s.butterflies[kind] = (s.butterflies[kind] ?? 0) + 1;
    s.coins += first ? 25 : 5;
    did("butterfly");
    return first;
  }

  // ---------- race ----------
  function startRace() {
    s.race = { ends: Date.now() + RACE_SECONDS * 1000, mine: 0, mates: 0, rivals: RIVALS.map(() => 0), claimed: [] };
  }
  if (!s.race) startRace();
  function ranking() {
    const rows = [{ name: MY_GUILD.name, score: Math.round(s.race.mine + s.race.mates), me: true }, ...RIVALS.map((r, i) => ({ name: r.name, score: Math.round(s.race.rivals[i]) }))];
    return rows.sort((a, b) => b.score - a.score);
  }
  function raceTick(dt) {
    const race = s.race;
    // rivals and team mates work in bursts
    if (Math.random() < dt * 0.25) race.mates += (MATES_PACE / 0.25) * (0.4 + Math.random() * 1.2);
    RIVALS.forEach((r, i) => {
      if (Math.random() < dt * 0.25) race.rivals[i] += (r.pace / 0.25) * (0.4 + Math.random() * 1.2);
    });
    if (Date.now() < race.ends) return null;
    const place = ranking().findIndex((r) => r.me) + 1;
    const prize = [400, 250, 150, 80][place - 1];
    s.coins += prize;
    startRace();
    tell("change");
    return { place, prize };
  }
  function claimMilestone(i) {
    const m = MILESTONES[i];
    if (!m || s.race.claimed.includes(i) || s.race.mine < m.at) return false;
    s.race.claimed.push(i);
    s.coins += m.coins;
    tell("change");
    return true;
  }
  const milestonesReady = () => MILESTONES.filter((m, i) => s.race.mine >= m.at && !s.race.claimed.includes(i)).length;

  return {
    s, save, did, newDay, gainXp, add, addAll, count, claimQuest, questsReady, sell, sellBouquet, fill, canFill, befriend, gardenOf,
    giveFlowers, giveBouquet, claimMail, arrange, caught, ranking, raceTick, claimMilestone, milestonesReady,
    give, quests, questState, questsDone, claimChest, story, claimStory, canCheckIn, checkIn,
    isOpen, canSow, choose, sow, growth, matches, pick, found, discover, chanceOf, claimBook, bookReady,
    placed, beauty, canBuy, putDecor, storeDecor, nextLand, buyLand, tip,
    finishGame, ticketPlays, starsOf, spin, buyPrize,
    finishContest, table, meet, server, goal, hasJewel, buyJewel, contestDay, newWeek,
    on: (f) => listeners.add(f),
    changed: () => tell("change"),
  };
}
