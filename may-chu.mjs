// Serves the game and carries word between the people playing it.
//   CHOI-GAME.cmd         this computer alone
//   CHOI-CHUNG-WIFI.cmd   --wifi    every phone and computer on the same wifi, one table for all
//   CHAY-ONLINE.cmd       --online  everybody, through a tunnel that ends on this computer. Listens to
//                                   this computer only; no door of the house is opened.
import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { exec } from "node:child_process";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { makeReferee } from "./trong-tai.mjs";

const root = path.dirname(fileURLToPath(import.meta.url)), port = Number(process.env.PORT || process.env.SERVER_PORT) || 8140, home = `http://127.0.0.1:${port}/game/`;
const hosted = Boolean(process.env.PORT || process.env.SERVER_PORT); // Botkeep (and most hosts) assign the port and require all interfaces
const wifi = process.argv.includes("--wifi"), online = process.argv.includes("--online"), shared = wifi || online;
const open = () => online || process.env.NO_BROWSER || exec(`start "" "${home}"`);

// ---------- the files ----------
// Everything that may be handed out is read once, here. A request only picks from this list, so no
// address, however written, reaches another file of this computer.
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".glb": "model/gltf-binary" };
const CDN = "https://cdn.jsdelivr.net/npm/three@0.188.0/"; // the copy on claude.ai uses this; here three/ is used instead
const RULES = "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const files = new Map();
for (const dir of online ? ["game", "three"] : ["game", "three", "goc-mau"]) {
  let list = [];
  try { list = readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true }); } catch { /* the sample corner may be missing */ }
  for (const f of list) {
    const type = TYPES[path.extname(f.name)];
    if (!f.isFile() || !type) continue;
    const full = path.join(f.parentPath, f.name), name = `/${path.relative(root, full).replaceAll("\\", "/")}`;
    let body = readFileSync(full);
    if (type.startsWith("text/")) body = Buffer.from(body.toString("utf8").replaceAll(CDN, "/three/").replace('name="same-server" content=""', 'name="same-server" content="/noi"'));
    const packed = type.startsWith("text/") ? gzipSync(body) : null;
    files.set(name, { type, body, packed, tag: `"${createHash("sha1").update(body).digest("base64url")}"`, keep: name.startsWith("/three/") ? "public, max-age=604800" : name.endsWith(".glb") ? "public, max-age=86400" : "no-cache" });
  }
}

// Behind the tunnel every caller comes from this computer; the tunnel says who it is for.
const fromOf = (req) => {
  if (online) {
    if (typeof req.headers["cf-connecting-ip"] === "string") return req.headers["cf-connecting-ip"].slice(0, 45);
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string") {
      const first = forwarded.split(",")[0].trim();
      if (first) return first.slice(0, 45);
    }
  }
  return req.socket.remoteAddress ?? "?";
};
const asked = new Map(); // address -> how many requests it may still make
const mayAsk = (from) => {
  const now = Date.now(), b = asked.get(from) ?? { left: 600, at: now };
  b.left = Math.min(600, b.left + ((now - b.at) / 1000) * 20) - 1;
  b.at = now;
  asked.set(from, b);
  return b.left > 0;
};
const server = createServer({ requestTimeout: 20_000, headersTimeout: 10_000, maxHeaderSize: 12_000 }, (req, res) => {
  const say = (status, head = {}, body) => { res.writeHead(status, { "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", ...head }); res.end(body); };
  if (req.method !== "GET" && req.method !== "HEAD") return say(405);
  if (!mayAsk(fromOf(req))) return say(429, { "retry-after": "10" });
  let name = req.url.split("?")[0];
  if (name === "/favicon.ico") return say(204);
  if (name === "/" || name === "/game") return say(302, { location: "/game/" });
  if (name.endsWith("/")) name += "index.html";
  const f = files.get(name);
  if (!f) return say(404, { "content-type": "text/plain" }, "404");
  const head = { "content-type": f.type, "cache-control": f.keep, etag: f.tag, vary: "accept-encoding", ...(f.type.startsWith("text/html") ? { "content-security-policy": RULES } : {}) };
  if (req.headers["if-none-match"]?.replace(/^W\//, "") === f.tag) return say(304, head);
  const packed = f.packed && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
  const body = packed ? f.packed : f.body;
  say(200, { ...head, "content-length": body.length, ...(packed ? { "content-encoding": "gzip" } : {}) }, req.method === "HEAD" ? undefined : body);
});

// ---------- the line between players ----------
// A WebSocket at /noi. Each page keeps one small object about itself here and sends what changed;
// it hears only of the people in the same place: the same round, or the same copy of the square.
const MOST = Number(process.env.MOST) || 200, PER_ADDRESS = online ? 12 : 60, LONGEST = 6000;
const IN_ROUND = 24, IN_COPY = 14; // people in one round, lookers-on included; in one copy of a public place
const STATE = 9000; // letters in all that one player keeps here
const PARTS = new Set(["c", "area", "hue", "nick", "u", "r", "e", "n", "x", "z", "a", "m", "p", "h", "b", "w", "bots"]);
const players = new Map(), places = new Map(); // id -> player; name of a place -> players in it
const referee = shared ? makeReferee({ folder: process.env.DATA || path.join(root, "du-lieu") }) : null;

function frame(text) {
  const body = Buffer.from(text), n = body.length;
  const head = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : null;
  return head && Buffer.concat([head, body]);
}
const tell = (p, message) => { const f = frame(JSON.stringify(message)); if (f) p.socket.write(f); };
const whole = (p) => ({ t: "p", id: p.id, s: p.state });
function spread(p, patch) { // to everybody in the same place
  if (!p.place) return;
  const small = frame(JSON.stringify({ t: "d", id: p.id, s: patch }));
  let full = null;
  for (const q of places.get(p.place)) {
    if (q === p) continue;
    if (q.socket.writableLength > 150_000) { q.behind.add(p.id); continue; } // a slow phone skips words, and is told the whole again later
    if (q.behind.delete(p.id)) q.socket.write((full ??= frame(JSON.stringify(whole(p)))));
    else q.socket.write(small);
  }
}
const code = (v) => typeof v === "string" && /^[\w-]{1,40}$/.test(v);
function placeFor(p) {
  const { area, m } = p.state;
  if (area === "arena" && code(m?.id)) {
    const name = `round ${m.id}`;
    return p.place === name || (places.get(name)?.size ?? 0) < IN_ROUND ? name : null;
  }
  if (area !== "square" && area !== "meadow") return null;
  if (p.place?.startsWith(`${area} `)) return p.place;
  for (let i = 1; ; i++) if ((places.get(`${area} ${i}`)?.size ?? 0) < IN_COPY) return `${area} ${i}`;
}
function move(p, to) {
  if (to === p.place) return false;
  const old = places.get(p.place);
  if (old) {
    old.delete(p);
    for (const q of old) { tell(q, { t: "x", id: p.id }); tell(p, { t: "x", id: q.id }); q.behind.delete(p.id); }
    if (!old.size) places.delete(p.place);
  }
  p.behind.clear();
  p.place = to;
  if (to) {
    if (!places.has(to)) places.set(to, new Set());
    for (const q of places.get(to)) { tell(p, whole(q)); tell(q, whole(p)); }
    places.get(to).add(p);
  }
  return true;
}
// The header of a round, with nothing in it but what belongs there.
const int = (v, lo, hi) => (Number.isFinite(v) ? Math.round(Math.max(lo, Math.min(hi, v))) : lo);
const headOf = (h) => ({
  id: h.id, g: String(h.g).slice(0, 12), n: int(h.n, 0, 1e6), seed: int(h.seed, 1, 2 ** 31), ph: h.ph === "go" ? "go" : "wait", at: int(h.at, 0, 1e14), win: int(h.win, -1, 1),
  who: Array.isArray(h.who) ? h.who.slice(0, 8).map((k) => (/^[\w~-]{1,40}$/.test(k) ? String(k) : "")) : [],
  opts: Array.isArray(h.opts) ? h.opts.slice(0, 3).map((g) => String(g).slice(0, 12)) : null, z: Array.isArray(h.z) ? h.z.slice(0, 8).map((i) => int(i, 0, 7)) : null,
});
function hear(p, m) {
  if (m?.t === "s" && m.s && typeof m.s === "object") {
    const patch = {};
    for (const [k, v] of Object.entries(m.s)) {
      if (!PARTS.has(k)) continue;
      const part = k === "h" && v ? (code(v.id) ? headOf(v) : null) : v;
      patch[k] = part;
      p.sizes.set(k, JSON.stringify(part).length);
      if (part === null) delete p.state[k]; else p.state[k] = part;
    }
    if ([...p.sizes.values()].reduce((a, b) => a + b, 0) > STATE) return p.socket.destroy();
    if (!move(p, placeFor(p))) spread(p, patch);
    if (patch.h && p.place === `round ${patch.h.id}`) referee?.heard(p.id, patch.h, seat);
  } else if (referee && m?.t === "me") {
    const { key, hid } = referee.known(m.key);
    p.hid = hid;
    tell(p, { t: "you", key, ...referee.status(hid) });
  } else if (referee && p.hid && m?.t === "o") referee.told(p.id, m.id, m.n, m.o);
  else if (referee && p.hid && m?.t === "tb") tell(p, { t: "tb", season: !!m.season, ...referee.view(p.hid, !!m.season, !!m.real), champions: referee.champions().slice(-6) });
}
// The player behind a name on the line, if they are in that round and have said who they are.
const seat = (id, round) => {
  const p = players.get(id);
  return p?.hid && p.place === `round ${round}` ? { line: id, hid: p.hid, from: p.from, nick: () => p.state.nick, hue: () => p.state.hue } : null;
};

server.on("upgrade", (req, socket) => {
  const key = req.headers["sec-websocket-key"], from = fromOf(req);
  socket.on("error", () => socket.destroy());
  // only pages this very server handed out may join
  let same = false;
  try { same = new URL(req.headers.origin).host === req.headers.host; } catch { /* no page behind it */ }
  if (req.url !== "/noi" || !key || !same || players.size >= MOST || [...players.values()].filter((q) => q.from === from).length >= PER_ADDRESS) return socket.end("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash("sha1").update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64")}\r\n\r\n`);
  socket.setNoDelay(true);
  socket.setTimeout(0);
  const me = { id: randomBytes(6).toString("hex"), socket, from, hid: null, state: {}, sizes: new Map(), place: null, behind: new Set(), heard: Date.now(), tokens: 60, at: Date.now() };
  players.set(me.id, me);
  tell(me, { t: "hi", id: me.id, shared });
  tell(me, crowd);
  const leave = () => { if (players.delete(me.id)) move(me, null); socket.destroy(); };
  let rest = Buffer.alloc(0), part = null;
  socket.on("data", (chunk) => {
    rest = Buffer.concat([rest, chunk]);
    me.heard = Date.now();
    for (;;) {
      if (rest.length < 2) return;
      const last = rest[0] & 128, op = rest[0] & 15, masked = rest[1] & 128;
      let n = rest[1] & 127, at = 2;
      if (n === 126) { if (rest.length < 4) return; n = rest.readUInt16BE(2); at = 4; }
      if (!masked || n === 127 || n > LONGEST) return leave();
      if (rest.length < at + 4 + n) return;
      const mask = rest.subarray(at, at + 4), body = Buffer.from(rest.subarray(at + 4, at + 4 + n));
      for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
      rest = rest.subarray(at + 4 + n);
      if (op === 8) return leave();
      if (op === 9) { socket.write(Buffer.concat([Buffer.from([0x8a, Math.min(n, 125)]), body.subarray(0, 125)])); continue; }
      if (op !== 1 && op !== 0) continue;
      part = op === 1 ? body : part && Buffer.concat([part, body]);
      if (part?.length > LONGEST) return leave();
      if (!last || !part) continue;
      const text = part.toString("utf8");
      part = null;
      // at most about 30 messages a second from each
      const now = Date.now();
      me.tokens = Math.min(60, me.tokens + ((now - me.at) / 1000) * 30);
      me.at = now;
      if (me.tokens < 1) { me.missed = true; continue; }
      me.tokens -= 1;
      let m;
      try { m = JSON.parse(text); } catch { continue; }
      if (me.missed) { me.missed = false; tell(me, { t: "again" }); } // a word was dropped: the page says everything once more
      hear(me, m);
    }
  });
  socket.on("close", leave);
});

// What everybody is told, wherever they are: how many are here, and which rounds one could join.
let crowd = { t: "l", n: 0, l: [] }, crowdSaid = "";
setInterval(() => {
  const l = [];
  for (const [name, set] of places) {
    if (!name.startsWith("round ") || set.size >= IN_ROUND) continue;
    const id = name.slice(6), h = [...set].find((p) => p.state.h?.id === id)?.state.h;
    if (h && l.length < 24) l.push({ id, people: set.size, h });
  }
  crowd = { t: "l", n: players.size, l };
  const said = JSON.stringify(crowd);
  if (said !== crowdSaid) { crowdSaid = said; const f = frame(said); if (f) for (const p of players.values()) if (p.socket.writableLength < 150_000) p.socket.write(f); }
  for (const r of referee?.settle((id) => players.has(id)) ?? []) { const p = players.get(r.line); if (p) tell(p, { t: "paid", ...r, line: undefined, hid: undefined, table: referee.view(r.hid, false, p.state.bots === false) }); }
}, 1000).unref();
setInterval(() => { // a phone that went out of reach says nothing: ask, and let go after a while
  for (const p of players.values()) if (Date.now() - p.heard > 25_000) p.socket.destroy(); else p.socket.write(Buffer.from([0x89, 0]));
  for (const [from, b] of asked) if (Date.now() - b.at > 60_000) asked.delete(from);
  try { referee?.save(); } catch (e) { console.log(`Khong ghi duoc bang hang: ${e.message}`); }
}, 8000).unref();
if (online) setInterval(() => { if (players.size) console.log(`${new Date().toLocaleTimeString("vi-VN")}  ${players.size} nguoi, ${[...places.keys()].filter((k) => k.startsWith("round ")).length} san dang mo, ${referee.size()} nguoi tren bang`); }, 300_000).unref();
const stop = () => { try { referee?.save(); } finally { process.exit(0); } };
for (const s of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) process.on(s, stop);
process.on("uncaughtException", (e) => { // write down the points, then let the starter open the game again
  console.log(e);
  try { referee?.save(); } finally { process.exit(1); }
});

server.on("error", (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  console.log("Game dang chay san, mo trinh duyet...");
  if (shared) console.log("\nDong cua so game dang chay truoc, roi mo lai file nay.");
  open();
  setTimeout(() => process.exit(0), shared ? 9000 : 1500);
});
server.listen(port, wifi || hosted ? "0.0.0.0" : "127.0.0.1", () => {
  console.log(online ? `Vuon hoa dang chay cho duong ham, cong ${port} (chi may nay goi vao duoc).\nBang hang nam trong thu muc du-lieu.\n` : `Vuon hoa dang chay: ${home}\nGoc mau hoa va cay:  http://127.0.0.1:${port}/goc-mau/\n`);
  if (wifi) {
    const here = Object.values(networkInterfaces()).flat().filter((n) => n.family === "IPv4" && !n.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(n.address)).map((n) => `   http://${n.address}:${port}/`);
    console.log(`CHOI CHUNG WIFI: dien thoai, may khac cung wifi mo mot trong cac dia chi nay:\n${here.join("\n") || "   (khong thay mang wifi)"}\n\nNeu Windows hoi, bam "Allow access" (Cho phep) cho mang Private.\n`);
  }
  console.log("Giu cua so nay mo trong luc choi. Dong cua so la tat game.");
  open();
});
