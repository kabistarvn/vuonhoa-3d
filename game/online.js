// The line to other people who have the game open now. Two ways lead to them: the page host's live
// room, or, in the copy on one's own computer, the little server that hands out the pages.
// Either way each page keeps one small object about itself up to date and reads everyone else's.
// No typed text ever travels: a name is three numbers into a list of words. What arrives is only
// ever read through `num`, `word` and the like, never shown or run as it came.
export const num = (v, lo, hi, or = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);
export const whole = (v, lo, hi, or = 0) => Math.round(num(v, lo, hi, or));
export const code = (v) => (typeof v === "string" && /^[\w~.:@/+=-]{1,80}$/.test(v) ? v : null);

const HEAR = 40; // people a page listens to at most

function makeLine(kind) {
  const peers = new Map(); // id -> { id, mine, s, at, behind }
  const listeners = new Set();
  let id = null;
  const line = {
    kind,
    shared: false, // is there a server that keeps everybody's points?
    rounds: null, // rounds one could join, where a server tells; otherwise they are read from the peers
    said: null, // called with what the server says about points
    say: () => {},
    get count() { return 1 + line.peers.filter((p) => p.s.area).length; }, // people here now, oneself included
    get id() { return id; },
    set id(v) { id = v; },
    get peers() { return [...peers.values()]; },
    peer: (key) => peers.get(key) ?? null,
    on: (f) => { listeners.add(f); return () => listeners.delete(f); },
    set: () => {},
    // What a peer's own clock says now, as near as can be told: the quickest message shows the gap.
    clock(key) {
      if (key === id) return Date.now();
      const p = peers.get(key);
      return p && p.behind !== null ? Date.now() - p.behind : Date.now();
    },
    hear(key, state, mine = false) {
      let p = peers.get(key);
      if (!p) {
        if (peers.size >= HEAR) return;
        peers.set(key, (p = { id: key, mine, s: {}, at: 0, behind: null, late: [] }));
      }
      if (p.s === state) return;
      p.s = state && typeof state === "object" ? state : {};
      p.at = performance.now();
      const sent = num(p.s.c, 1e12, 1e14, 0);
      if (sent) {
        p.late.push(Date.now() - sent);
        if (p.late.length > 40) p.late.shift();
        p.behind = Math.min(...p.late);
      }
    },
    gone: (key) => peers.delete(key),
    tell: () => listeners.forEach((f) => f(line.peers)),
  };
  return line;
}

async function room() {
  const host = await window.claude?.use?.("room");
  if (!host) return null;
  const line = makeLine("room");
  host.onPeers(({ peers }) => {
    const here = new Set();
    for (const p of peers) {
      if (p.kind !== "viewer") continue;
      if (p.sameTab) { line.id = String(p.peer); continue; }
      here.add(String(p.peer));
      line.hear(String(p.peer), p.presence, !!p.isMe);
    }
    for (const p of line.peers) if (!here.has(p.id)) line.gone(p.id);
    line.tell();
  }, () => { for (const p of line.peers) line.gone(p.id); line.tell(); });
  line.set = (patch) => { host.presence(patch)?.catch?.(() => {}); };
  return line;
}

function home(path) {
  const line = makeLine("home"), state = {};
  let socket = null, told = new Map(), beat = 0, many = 1;
  Object.defineProperty(line, "count", { get: () => many });
  line.say = (message) => { if (socket?.readyState === 1) socket.send(JSON.stringify(message)); };
  // Only what changed is sent; "I am still here" twice a second is enough for somebody standing still.
  const send = () => {
    if (!line.id || socket?.readyState !== 1) return;
    const patch = {}, now = performance.now();
    for (const k of new Set([...Object.keys(state), ...told.keys()])) {
      const text = k in state ? JSON.stringify(state[k]) : null;
      if (text !== (told.get(k) ?? null)) patch[k] = state[k] ?? null;
    }
    const keys = Object.keys(patch);
    if (!keys.length || (keys.length === 1 && keys[0] === "c" && now - beat < 500)) return;
    for (const k of keys) if (patch[k] === null) told.delete(k); else told.set(k, JSON.stringify(patch[k]));
    beat = now;
    line.say({ t: "s", s: patch });
  };
  const open = () => {
    socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${path}`);
    socket.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === "you" || m.t === "paid" || m.t === "tb") return line.said?.(m);
      if (m.t === "again") { told = new Map(); return send(); }
      if (m.t === "l") {
        many = whole(m.n, 1, 1e5, 1);
        line.rounds = Array.isArray(m.l) ? m.l.filter((r) => code(r?.id) && r.h) : [];
        return line.tell();
      }
      const key = code(m.id);
      if (!key) return;
      if (m.t === "hi") { line.id = key; line.shared = !!m.shared; told = new Map(); send(); line.said?.(m); }
      else if (m.t === "p") line.hear(key, m.s);
      else if (m.t === "d") {
        const next = { ...line.peer(key)?.s };
        for (const [k, v] of Object.entries(m.s ?? {})) if (v === null) delete next[k]; else next[k] = v;
        line.hear(key, next);
      }
      else if (m.t === "x") line.gone(key);
      line.tell();
    };
    socket.onclose = () => {
      line.id = null;
      line.rounds = [];
      for (const p of line.peers) line.gone(p.id);
      line.tell();
      setTimeout(open, 2500);
    };
  };
  open();
  line.set = (patch) => {
    for (const [k, v] of Object.entries(patch)) if (v === null) delete state[k]; else state[k] = v;
    send();
  };
  return line;
}

export async function connect() {
  try {
    const path = document.querySelector('meta[name="same-server"]')?.content;
    return path ? home(path) : await room();
  } catch {
    return null;
  }
}

// ---------- names ----------
// Everybody gets a playful name from these lists; it can be drawn again, never typed.
const WHO = ["Thỏ", "Nhím", "Sóc", "Mèo", "Gấu", "Ong", "Bướm", "Chim Sẻ", "Vịt", "Cáo", "Rùa", "Nai", "Cún", "Ếch", "Heo", "Cú", "Hạt Dẻ", "Mầm Non", "Dâu Tây", "Bí Ngô"];
const HOW = ["Tinh Nghịch", "Mộng Mơ", "Vui Vẻ", "Ngọt Ngào", "Dũng Cảm", "Lém Lỉnh", "Nhanh Nhẹn", "Mít Ướt", "Ham Ăn", "Hay Cười", "Má Hồng", "Bụng Bự", "Tóc Xoăn", "Siêu Tốc", "Mê Hoa", "Ngủ Nướng", "Tốt Bụng", "Láu Cá", "Tí Hon", "Nắng Mai"];
export const newName = () => [Math.floor(Math.random() * WHO.length), Math.floor(Math.random() * HOW.length)];
export const nameOf = (n) => (Array.isArray(n) ? `${WHO[whole(n[0], 0, WHO.length - 1)]} ${HOW[whole(n[1], 0, HOW.length - 1)]}` : "Khách");
