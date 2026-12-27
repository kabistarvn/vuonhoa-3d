// The table of a week, without a picture or a page: the game reads this, and so does the server that
// keeps the points of everybody (may-chu.mjs). Neighbours played by the game fill a short table.
import { RANKS, SEASON_WEEKS } from "./catalog.js";

// Neighbours played by the game. `hue` turns the colours of the outfit.
export const NEIGHBOURS = [
  { id: "may", name: "Bé Mây", hue: 0.62, height: 1.45, tint: 0xbfd8ff, likes: "daisy", grows: ["daisy", "lav", "tulip"], lines: ["Chào bạn nha!", "Hôm nay trời đẹp ghê", "Vườn mình mới nở cúc đó"] },
  { id: "dao", name: "Chị Đào", hue: 0.9, height: 1.66, tint: 0xffd0dc, likes: "rose", grows: ["rose", "tulip", "mum"], lines: ["Hoa hồng thơm lắm em", "Ghé vườn chị chơi nhé", "Đua hội cố lên!"] },
  { id: "na", name: "Bé Na", hue: 0.3, height: 1.34, tint: 0xfff0b0, likes: "sun", grows: ["sun", "daisy", "mum"], lines: ["Na thích hướng dương!", "Cho Na một bông đi", "Đừng hái trộm nha"] },
  { id: "suong", name: "Cô Sương", hue: 0.74, height: 1.6, tint: 0xd9ccff, likes: "lav", grows: ["lav", "rose", "daisy"], lines: ["Oải hương giúp ngủ ngon", "Bó hoa đẹp nằm ở cách phối", "Cần gì cứ hỏi cô"] },
  { id: "com", name: "Cốm", hue: 0.16, height: 1.5, tint: 0xd8f0b8, likes: "mum", grows: ["mum", "sun", "tulip"], lines: ["Đi bắt bướm không?", "Cốm mới bắt được bướm xanh", "Hihi"] },
  { id: "miu", name: "Miu Miu", hue: 0.48, height: 1.4, tint: 0xffc9b0, likes: "tulip", grows: ["tulip", "daisy", "rose"], lines: ["Meo~", "Tặng tim nè", "Vườn bạn xinh quá"] },
];
// Who plays along in contests when places are left over, and what each wears (see wear.js).
export const LOCALS = [...NEIGHBOURS.map((n, i) => ({ name: n.name, hue: n.hue, height: n.height, who: [6, 18, 5, 0, 17, 3][i] })), { name: "Bống", hue: 0.55, height: 1.42, who: 8 }, { name: "Tí", hue: 0.05, height: 1.38, who: 13 }, { name: "Bà Lụa", hue: 0.8, height: 1.6, who: 15 }];

// Weeks run from Monday to Sunday on the calendar of whoever asks; four of them make a season.
export const DAY = 864e5;
const MONDAY = new Date(2026, 0, 5).getTime();
export const weekNow = (now = Date.now()) => Math.floor((now - MONDAY + 36e5) / (7 * DAY));
export const seasonOf = (week) => Math.floor(week / SEASON_WEEKS);
// How far the week has gone, 0..1: the neighbours gather their points little by little.
export const weekPart = (now = Date.now()) => Math.min(1, Math.max(0, ((now - MONDAY + 36e5) / (7 * DAY)) % 1));

const steady = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export function neighbourRows({ season = false, week, part, rank, most = LOCALS.length }) {
  const of = (i, w, p) => Math.round(RANKS[rank].pace * (0.35 + 1.05 * steady(w * 13 + i * 7 + 1)) * p ** (0.7 + 0.6 * steady(i + w)));
  return LOCALS.slice(0, most).map(({ name, hue, who }, i) => {
    let pts = of(i, week, part);
    if (season) for (let w = seasonOf(week) * SEASON_WEEKS; w < week; w++) pts += of(i, w, 1);
    return { name, hue, who, pts, local: true };
  });
}
export const byPoints = (rows) => rows.sort((x, y) => y.pts - x.pts || !!y.me - !!x.me || !!x.local - !!y.local);

// Who goes up a league when the week ends, and who goes down: a fifth of the table each way,
// but never fewer than three up and two down.
export const upTo = (of) => Math.max(3, Math.ceil(of * 0.2));
export const downFrom = (of) => of - Math.max(2, Math.floor(of * 0.2));
export const moved = (rank, place, of) => Math.max(0, Math.min(RANKS.length - 1, rank + (place <= upTo(of) ? 1 : place > downFrom(of) ? -1 : 0)));
