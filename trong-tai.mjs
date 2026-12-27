// Keeps the points of everybody who plays on this server: who took part in which round, who came
// where, the table of the week and of the season. The players' own pages only show what is said here.
//
// Nobody judges themselves. A page tells how it saw the others end; what the host says of a player
// counts only as far as the other pages saw the same. It does not make cheating impossible (a page
// still moves its own player), but made-up points cannot simply be sent in.
import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { contestById, PLACE_PAY } from "./game/catalog.js";
import { byPoints, moved, neighbourRows, seasonOf, upTo, weekNow, weekPart } from "./game/table.js";

export const FULL = 10; // rows of a table; neighbours played by the game take what people leave empty
const LEAGUE = 1; // how fast those neighbours gather points
const ALONE_A_DAY = 30; // points a day from rounds without another person
const ROUNDS_A_DAY = 80, SAME_A_DAY = 12; // rounds a day that count; and with the very same single opponent
const LEAD = 5600, LEAST = 4000; // from "go" to the first step; no contest is over sooner than this after it
const FORGET = 60 * 864e5; // an account unseen for this long is dropped
const MOST = 20_000;

const whole = (v, lo, hi, or = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.max(lo, Math.min(hi, v))) : or);
const secret = (key) => createHash("sha256").update(key).digest("hex").slice(0, 32);
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const goodNick = (n) => (Array.isArray(n) ? [whole(n[0], 0, 19), whole(n[1], 0, 19)] : [0, 0]);

export function makeReferee({ folder, now = Date.now }) {
  const file = path.join(folder, "bang-hang.json");
  let data = { week: weekNow(now()), people: {}, champions: [] }, dirty = false;
  mkdirSync(folder, { recursive: true });
  for (const from of [file, `${file}.truoc`]) { // the file, or the copy before it if that one is broken
    if (!existsSync(from)) continue;
    try {
      const old = JSON.parse(readFileSync(from, "utf8"));
      if (!old?.people || !Number.isInteger(old.week)) throw new Error("not a table");
      data = { champions: [], ...old };
      break;
    } catch { copyFileSync(from, `${from}.hong`); } // put aside, not written over
  }
  const people = new Map(Object.entries(data.people)); // hidden key -> { id, nick, hue, pts, season, rank, seen, last, day, ... }
  const day = () => { const d = new Date(now()); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

  function save(always = false) {
    if (!dirty && !always) return;
    dirty = false;
    writeFileSync(`${file}.moi`, JSON.stringify({ ...data, people: Object.fromEntries(people) }));
    if (existsSync(file)) copyFileSync(file, `${file}.truoc`);
    renameSync(`${file}.moi`, file);
  }

  // ---------- tables ----------
  let made = new Map(); // tables are worked out at most every few seconds
  function table(season = false, week = data.week, part = weekPart(now())) {
    const live = week === data.week && part < 1, key = `${season}`, old = live && made.get(key);
    if (old && now() - old.at < 4000) return old.rows;
    const rows = [];
    for (const [hid, p] of people) {
      const pts = season ? p.season + p.pts : p.pts;
      if (pts > 0) rows.push({ hid, id: p.id, nick: p.nick, hue: p.hue, pts });
    }
    if (rows.length < FULL) rows.push(...neighbourRows({ season, week, part, rank: LEAGUE, most: FULL - rows.length }).map(({ name, ...r }, i) => ({ ...r, local: i })));
    byPoints(rows);
    if (live) made.set(key, { at: now(), rows });
    return rows;
  }
  // What one player is shown: the top of the table, and the rows around their own.
  function view(hid, season = false, realOnly = false) {
    const rows = table(season);
    if (realOnly) {
      const reals = rows.filter((r) => r.local === undefined), at = reals.findIndex((r) => r.hid === hid);
      let chosen;
      if (reals.length <= 40) chosen = reals.map((r, i) => [r, i]);
      else {
        const keep = new Set([...Array(24).keys()]);
        if (at >= 0) for (let i = Math.max(0, at - 2); i < Math.min(reals.length, at + 3); i++) keep.add(i);
        chosen = [...keep].sort((a, b) => a - b).slice(0, 40).map((i) => [reals[i], i]);
      }
      return {
        rows: chosen.map(([r, i]) => ({ n: i + 1, pts: r.pts, hue: r.hue, nick: r.nick, ...(r.hid === hid ? { me: 1 } : {}) })),
        of: reals.length, place: at + 1, up: upTo(reals.length),
      };
    }
    const at = rows.findIndex((r) => r.hid === hid), near = (i) => i < 20 || (at >= 0 && Math.abs(i - at) < 4);
    const list = rows.map((r, i) => ({ r, i })).filter(({ i }) => near(i)).map(({ r, i }) => ({ n: i + 1, pts: r.pts, hue: r.hue, ...(r.local !== undefined ? { l: r.local } : { nick: r.nick }), ...(r.hid === hid ? { me: 1 } : {}) }));
    return { rows: list, of: rows.length, place: at + 1, up: upTo(rows.length) };
  }

  // ---------- the end of a week ----------
  const note = (p, end) => { p.ends = [...(p.ends ?? []), end].slice(-6); }; // kept until the player comes back for the prizes
  function turn() {
    const week = weekNow(now());
    if (week <= data.week) return; // a clock set back changes nothing
    const old = data.week, end = table(false, old, 1), closes = seasonOf(old) !== seasonOf(week), top = closes ? table(true, old, 1)[0] : null;
    end.forEach((r, i) => {
      const p = people.get(r.hid);
      if (!p) return;
      const was = p.rank;
      p.rank = moved(was, i + 1, end.length);
      note(p, { week: old, place: i + 1, of: end.length, was, rank: p.rank });
    });
    if (top?.hid) {
      const p = people.get(top.hid), last = p.ends.at(-1);
      if (last?.week === old) last.crown = seasonOf(old) + 1;
      else note(p, { week: old, place: 0, of: end.length, was: p.rank, rank: p.rank, crown: seasonOf(old) + 1 }); // led the season, sat out the last week
      data.champions.push({ season: seasonOf(old) + 1, nick: p.nick, pts: top.pts });
    }
    for (const [hid, p] of people) {
      p.season = closes ? 0 : p.season + p.pts;
      p.pts = 0;
      if (now() - p.seen > FORGET) people.delete(hid);
    }
    data.week = week;
    made = new Map();
    dirty = true;
    save();
  }

  // ---------- who somebody is ----------
  // A page keeps a long random word of its own and shows it when it comes back. Nothing else is asked.
  const free = () => randomBytes(18).toString("base64url");
  function known(key) {
    turn();
    const ok = typeof key === "string" && /^[\w-]{24}$/.test(key);
    const word = ok ? key : free();
    return { key: word, hid: secret(word) };
  }
  const account = (hid) => people.get(hid) ?? null;
  function status(hid) {
    turn();
    const p = account(hid);
    return { week: data.week, pts: p?.pts ?? 0, season: p?.season ?? 0, rank: p?.rank ?? 0, ends: p?.ends ?? [] };
  }

  // ---------- rounds ----------
  const rounds = new Map(); // lobby -> what is known of its newest round
  // The host's word about a round, each time it changes. `at` finds the player behind a line's name.
  function heard(from, head, at) {
    if (!head || head.ph !== "go" || !Object.hasOwn(contestById, head.g)) return;
    const round = rounds.get(head.id);
    if (!round || head.n > round.n) {
      if (!head.who.includes(from)) return;
      const seats = head.who.slice(0, 8).map((k) => (typeof k === "string" && !k.startsWith("~") ? at(k, head.id) : null));
      rounds.set(head.id, { n: head.n, g: head.g, since: now(), seats, names: head.who.slice(0, 8), host: from, words: new Map(), closed: 0 });
    } else if (head.n === round.n && round.names.includes(from)) round.host = from; // the host left, the next one keeps it
  }
  // How a page saw a round end: a place for every seat.
  function told(from, id, n, places) {
    const round = rounds.get(id);
    if (!round || round.n !== n || round.done || !Array.isArray(places) || places.length !== round.seats.length) return;
    if (now() - round.since < LEAD + LEAST) return;
    const seat = round.names.indexOf(from);
    if (seat < 0 || !round.seats[seat]) return;
    round.words.set(seat, places.map((v) => whole(v, 1, 8, 8)));
    round.closed ||= now();
  }
  // Rounds that everybody has spoken about, or that have waited long enough, are paid.
  function settle(here) {
    turn();
    const paid = [];
    for (const [id, round] of rounds) {
      if (round.done) { if (now() - round.done > 60_000) rounds.delete(id); continue; }
      if (!round.closed) { if (now() - round.since > 300_000) rounds.delete(id); continue; }
      if (round.seats.some((p, i) => p && !round.words.has(i) && here(p.line)) && now() - round.closed < 4000) continue;
      round.done = now();
      const once = new Set(), spoke = [...round.words.keys()].sort((a, b) => a - b).filter((i) => !once.has(round.seats[i].hid) && once.add(round.seats[i].hid)), hostSeat = round.names.indexOf(round.host), claim = round.words.get(hostSeat) ?? round.words.get(spoke[0]);
      if (!claim) continue;
      for (const seat of spoke) { // who did not see the end is not paid, and nobody is paid twice
        const others = spoke.filter((i) => i !== seat), seen = others.map((i) => round.words.get(i)[seat]);
        const agree = seen.filter((v) => Math.abs(v - claim[seat]) <= 1).length;
        const place = agree * 2 >= others.length ? claim[seat] : median(seen); // the host is believed if at least half of the others saw the same
        const got = pay(round.seats[seat], place, others.map((i) => round.seats[i]));
        if (got) paid.push({ line: round.seats[seat].line, hid: round.seats[seat].hid, id, n: round.n, place, ...got });
      }
    }
    return paid;
  }
  function pay(who, place, others) {
    let p = people.get(who.hid);
    if (!p) {
      if (people.size >= MOST) return null;
      people.set(who.hid, (p = { id: randomBytes(5).toString("hex"), nick: [0, 0], hue: 0, pts: 0, season: 0, rank: 0, seen: now(), ends: [] }));
    }
    if (p.day !== day()) Object.assign(p, { day: day(), rounds: 0, alone: 0, same: {} });
    // Pages behind one address may be one person with two windows: they count as playing alone.
    const strangers = [...new Set(others.filter((o) => o.hid !== who.hid && o.from !== who.from).map((o) => o.hid))];
    if (strangers.length === 1) { const k = strangers[0].slice(0, 8); p.same[k] = (p.same[k] ?? 0) + 1; if (p.same[k] > SAME_A_DAY) strangers.length = 0; }
    const base = PLACE_PAY[Math.max(1, Math.min(8, place)) - 1].pts;
    let pts = strangers.length ? base * 2 : Math.min(base, ALONE_A_DAY - p.alone);
    if (++p.rounds > ROUNDS_A_DAY) pts = 0;
    if (!strangers.length) p.alone += pts;
    p.pts += pts;
    p.nick = goodNick(who.nick());
    p.hue = Math.max(0, Math.min(1, Number(who.hue()) || 0));
    p.seen = now();
    made.clear();
    dirty = true;
    return { pts, total: p.pts, season: p.season, rank: p.rank, real: strangers.length };
  }

  return { known, status, view, heard, told, settle, save, turn, champions: () => data.champions, size: () => people.size, rounds };
}
