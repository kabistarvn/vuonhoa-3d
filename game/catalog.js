// What there is to find, buy, play and do. Lists only: no rules, no 3D.

// ---------------------------------------------------------------- flowers
// A kind is a species ("rose") or a cross of it ("rose.blue").
export const baseOf = (kind) => kind.split(".")[0];

// The six one can sow without a seed, and the level that opens each.
export const OPENS = { tulip: 1, rose: 1, daisy: 1, mum: 2, lav: 3, sun: 4 };

// Crosses. `of`: the two flowers that must bloom side by side. `low` and `high`: petal colour at
// the foot and the tip; `rim` the very edge; `heart` the middle. `rainbow` turns with the petal.
export const CROSSES = [
  { id: "tulip.queen", name: "Tulip Nữ Hoàng", of: ["tulip", "rose"], tier: 1, low: [0.42, 0.01, 0.2], high: [0.78, 0.04, 0.42], rim: [1, 0.86, 0.92] },
  { id: "tulip.mint", name: "Tulip Bạc Hà", of: ["tulip", "daisy"], tier: 1, low: [0.08, 0.5, 0.2], high: [0.4, 0.95, 0.56], rim: [1, 1, 1] },
  { id: "tulip.flame", name: "Tulip Lửa", of: ["tulip", "sun"], tier: 1, low: [0.95, 0.5, 0.02], high: [0.9, 0.05, 0.02], rim: [1, 0.74, 0.04] },
  { id: "tulip.sky", name: "Tulip Trời Xanh", of: ["tulip", "lav"], tier: 1, low: [0.7, 0.86, 1], high: [0.1, 0.34, 0.95], rim: [0.6, 0.82, 1] },
  { id: "mum.pink", name: "Mâm Xôi Hồng Phấn", of: ["tulip", "mum"], tier: 1, low: [0.86, 0.06, 0.3], high: [1, 0.52, 0.72] },
  { id: "rose.snow", name: "Hồng Tuyết", of: ["rose", "daisy"], tier: 1, low: [0.86, 0.9, 0.72], high: [0.97, 0.95, 0.93] },
  { id: "rose.gold", name: "Hồng Nắng Vàng", of: ["rose", "sun"], tier: 1, low: [1, 0.42, 0.02], high: [1, 0.76, 0.1] },
  { id: "rose.blue", name: "Hồng Biển Xanh", of: ["rose", "lav"], tier: 1, low: [0.01, 0.04, 0.45], high: [0.06, 0.2, 0.92] },
  { id: "mum.red", name: "Mâm Xôi Rượu Vang", of: ["rose", "mum"], tier: 1, low: [0.32, 0.01, 0.05], high: [0.74, 0.04, 0.1] },
  { id: "daisy.sun", name: "Cúc Mặt Trời", of: ["daisy", "sun"], tier: 1, low: [1, 0.3, 0.02], high: [1, 0.55, 0.06], heart: [0.3, 0.1, 0.03] },
  { id: "daisy.violet", name: "Cúc Tím Mộng", of: ["daisy", "lav"], tier: 1, low: [0.2, 0.04, 0.6], high: [0.38, 0.13, 0.95] },
  { id: "mum.snow", name: "Mâm Xôi Bạch Ngọc", of: ["daisy", "mum"], tier: 1, low: [0.72, 0.86, 0.5], high: [1, 0.99, 0.94] },
  { id: "sun.violet", name: "Hướng Dương Tím", of: ["sun", "lav"], tier: 1, low: [0.14, 0.01, 0.4], high: [0.36, 0.06, 0.85] },
  { id: "sun.red", name: "Hướng Dương Hoàng Hôn", of: ["sun", "mum"], tier: 1, low: [0.36, 0.01, 0.01], high: [1, 0.3, 0.02] },
  { id: "lav.pink", name: "Oải Hương Hồng Đào", of: ["lav", "mum"], tier: 1, low: [0.72, 0.1, 0.36], high: [1, 0.5, 0.72] },
  { id: "lav.blue", name: "Oải Hương Biển Sâu", of: ["rose.blue", "tulip.sky"], tier: 2, low: [0.01, 0.12, 0.5], high: [0.08, 0.6, 1] },
  { id: "daisy.ice", name: "Cúc Băng", of: ["rose.snow", "daisy.violet"], tier: 2, low: [0.06, 0.4, 1], high: [0.34, 0.8, 1], heart: [0.7, 0.95, 1] },
  { id: "mum.fire", name: "Mâm Xôi Lửa Hồng", of: ["rose.gold", "tulip.flame"], tier: 2, low: [1, 0.62, 0.04], high: [1, 0.12, 0.02] },
  { id: "rose.jade", name: "Hồng Ngọc Bích", of: ["tulip.mint", "mum.snow"], tier: 2, low: [0.005, 0.25, 0.1], high: [0.05, 0.62, 0.26] },
  { id: "tulip.night", name: "Tulip Nhung Đêm", of: ["sun.violet", "sun.red"], tier: 2, low: [0.05, 0.005, 0.06], high: [0.14, 0.01, 0.13], rim: [0.6, 0.12, 0.5] },
  { id: "rose.rainbow", name: "Hồng Cầu Vồng", of: ["rose.blue", "rose.gold"], tier: 3, rainbow: 1, low: [1, 1, 1], high: [1, 1, 1] },
  { id: "tulip.moon", name: "Tulip Ánh Trăng", of: ["daisy.ice", "tulip.sky"], tier: 3, shine: 0.5, low: [0.12, 0.4, 1], high: [0.42, 0.74, 1] },
  { id: "lav.star", name: "Oải Hương Sao Đêm", of: ["lav.blue", "daisy.ice"], tier: 3, shine: 0.75, low: [0.1, 0.08, 1], high: [0.22, 0.42, 1] },
  { id: "mum.galaxy", name: "Mâm Xôi Ngân Hà", of: ["rose.jade", "mum.fire"], tier: 3, shine: 0.45, rainbow: 0.75, low: [0.3, 0.08, 1], high: [0.45, 0.2, 1] },
  { id: "sun.gold", name: "Hướng Dương Vàng Ròng", of: ["tulip.night", "daisy.sun"], tier: 3, shine: 0.6, low: [1, 0.36, 0.01], high: [1, 0.62, 0.04] },
];
// Jewel flowers: never sown from a bee's gift. They are won in contests, or taken for morning-dew
// gems. Looks only: nothing about them helps to win.
export const JEWELS = [
  { id: "tulip.ruby", name: "Tulip Hồng Ngọc", gems: 25, tier: 4, shine: 0.6, low: [0.4, 0.0, 0.05], high: [1, 0.02, 0.14], rim: [1, 0.78, 0.4] },
  { id: "daisy.sapphire", name: "Cúc Lam Ngọc", gems: 25, tier: 4, shine: 0.7, low: [0.0, 0.05, 0.75], high: [0.04, 0.3, 1], heart: [1, 0.82, 0.25] },
  { id: "mum.amethyst", name: "Mâm Xôi Thạch Anh", gems: 35, tier: 4, shine: 0.6, low: [0.3, 0.0, 0.7], high: [0.78, 0.3, 1] },
  { id: "rose.emerald", name: "Hồng Lục Bảo", gems: 35, tier: 4, shine: 0.7, low: [0.0, 0.4, 0.16], high: [0.0, 0.95, 0.42] },
  { id: "sun.topaz", name: "Hướng Dương Hoàng Ngọc", gems: 45, tier: 4, shine: 0.8, low: [1, 0.25, 0.0], high: [1, 0.72, 0.02], heart: [0.25, 0.5, 1] },
  { id: "tulip.opal", name: "Tulip Mắt Mèo", gems: 45, tier: 4, shine: 0.7, rainbow: 0.55, low: [0.7, 0.9, 1], high: [1, 0.92, 1], rim: [1, 1, 1] },
  { id: "lav.aurora", name: "Oải Hương Cực Quang", gems: 60, tier: 4, shine: 0.9, rainbow: 0.8, low: [0.0, 1, 0.6], high: [0.4, 0.3, 1] },
  { id: "rose.diamond", name: "Hồng Kim Cương", gems: 80, tier: 4, shine: 1, low: [0.42, 0.78, 1], high: [0.94, 0.98, 1] },
];
// Only the champion of a season holds one of these, and it is never for sale.
export const CROWN = { id: "rose.crown", name: "Hồng Vương Miện", tier: 5, shine: 1, low: [1, 0.36, 0.0], high: [1, 0.74, 0.08] };
export const crossById = Object.fromEntries([...CROSSES, ...JEWELS, CROWN].map((c) => [c.id, c]));
export const TIERS = [
  { name: "Quen thuộc", colour: "#7ab648" },
  { name: "Lai đẹp", colour: "#3c9be8", chance: 0.55, price: 12, grow: 1.4 },
  { name: "Hiếm", colour: "#9a5be0", chance: 0.4, price: 26, grow: 1.9 },
  { name: "Huyền thoại", colour: "#f0a020", chance: 0.28, price: 60, grow: 2.6 },
  { name: "Hoa Ngọc", colour: "#12a7b8", price: 40, grow: 2 },
  { name: "Hoa Vương Miện", colour: "#d4860c", price: 100, grow: 2 },
];
export const tierOf = (kind) => crossById[kind]?.tier ?? 0;
export const crossOf = (a, b) => (a === b ? null : CROSSES.find((c) => c.of.includes(a) && c.of.includes(b)) ?? null);

// Kinds found in all, and what the book pays for that many.
export const BOOK = [
  { at: 5, coins: 60, tickets: 1 }, { at: 8, coins: 120, strange: 1 }, { at: 12, coins: 250, tickets: 4 },
  { at: 17, coins: 400, strange: 2 }, { at: 23, coins: 800, tickets: 10 }, { at: 31, coins: 3000, tickets: 20 },
];

// ---------------------------------------------------------------- things for the garden
// `room`: how much ground it needs, a radius in metres. `flat`: may lie on the path and under things.
// `gives`: what it does besides looking nice. `tickets`: only from the fair's prize stall.
export const DECOR = [
  { id: "stones", name: "Đá bước", price: 15, level: 1, beauty: 2, room: 0.4, flat: true },
  { id: "daisies", name: "Khóm cúc", price: 40, level: 1, beauty: 5, room: 0.4 },
  { id: "tulips", name: "Khóm tulip", price: 45, level: 1, beauty: 6, room: 0.4 },
  { id: "roses", name: "Khóm hồng", price: 60, level: 1, beauty: 7, room: 0.45 },
  { id: "mushrooms", name: "Nấm đỏ", price: 60, level: 1, beauty: 7, room: 0.4 },
  { id: "lamp", name: "Đèn vườn", price: 90, level: 1, beauty: 10, room: 0.35 },
  { id: "vase", name: "Bình gốm hoa", price: 130, level: 1, beauty: 11, room: 0.45 },
  { id: "signpost", name: "Bảng chỉ đường", price: 110, level: 1, beauty: 9, room: 0.45 },
  { id: "lavender", name: "Khóm oải hương", price: 70, level: 2, beauty: 8, room: 0.4 },
  { id: "bench", name: "Ghế dài", price: 180, level: 2, beauty: 14, room: 0.85 },
  { id: "bunting", name: "Dây cờ", price: 190, level: 2, beauty: 14, room: 1.0 },
  { id: "house", name: "Nhà nhím", price: 380, level: 2, beauty: 22, room: 0.85, gives: "Mỗi ngày nhím đào được một hạt lạ" },
  { id: "barrow", name: "Xe cút kít hoa", price: 320, level: 2, beauty: 17, room: 0.75 },
  { id: "tea", name: "Bàn trà", price: 420, level: 3, beauty: 20, room: 0.95 },
  { id: "hive", name: "Tổ ong", price: 520, level: 3, beauty: 20, room: 0.55, gives: "Ong chăm hơn: dễ lai ra hoa mới" },
  { id: "arch", name: "Cổng hồng leo", price: 620, level: 3, beauty: 28, room: 1.05, flat: true },
  { id: "cherry", name: "Cây anh đào", price: 700, level: 3, beauty: 30, room: 0.9 },
  { id: "pond", name: "Ao sen", price: 950, level: 4, beauty: 36, room: 1.35 },
  { id: "swing", name: "Xích đu", price: 1100, level: 4, beauty: 38, room: 1.15 },
  { id: "windmill", name: "Cối xay gió", price: 1500, level: 5, beauty: 46, room: 0.95, gives: "Hoa lớn nhanh hơn" },
  { id: "fountain", name: "Đài phun nước", price: 1900, level: 5, beauty: 55, room: 1.1 },
  { id: "stall", name: "Quầy hoa", price: 1700, level: 6, beauty: 48, room: 1.4 },
  { id: "gnomes", name: "Bộ ba nhím gốm", tickets: 12, level: 1, beauty: 26, room: 0.6 },
  { id: "balloon", name: "Khinh khí cầu", tickets: 30, level: 1, beauty: 70, room: 0.9, gives: "Thêm một lượt vòng quay mỗi ngày" },
];
export const decorById = Object.fromEntries(DECOR.map((d) => [d.id, d]));

// The yard in front of the beds: where it ends, how wide it is, what opening it costs.
export const LANDS = [
  { end: 7.3, half: 4.36 },
  { end: 11.4, half: 6.4, price: 300, level: 2 },
  { end: 15.2, half: 7.6, price: 1200, level: 4 },
  { end: 19.0, half: 8.8, price: 3000, level: 6 },
];
export const BEAUTY = [0, 50, 110, 200, 330, 500]; // points for 0..5 stars

// ---------------------------------------------------------------- the fair
export const GAMES = [
  { id: "race", name: "Đua xe hoa", icon: "race", tip: "Gạt cần sang hai bên để lái. Né bụi rơm, nhặt hoa, gom sương để tăng tốc!", stars: [1, 2, 3] },
  { id: "bugs", name: "Đuổi sâu", icon: "bug", tip: "Chạm vào sâu khi nó ló đầu. Đừng chạm ong mật!", seconds: 35, stars: [20, 45, 75] },
  { id: "catch", name: "Hứng hoa rơi", icon: "basket", tip: "Kéo ngón tay sang hai bên để đưa giỏ. Tránh quả thông!", seconds: 40, stars: [18, 40, 70] },
  { id: "rings", name: "Ném vòng hoa", icon: "ring", tip: "Đặt ngón tay rồi vuốt lên để ngắm, thả tay để ném", seconds: 40, stars: [60, 160, 300] },
  { id: "memory", name: "Nhớ bó hoa", icon: "bouquet", tip: "Nhìn kỹ bó hoa mẫu, rồi chọn đúng những bông ấy", seconds: 70, stars: [3, 5, 8] },
];
export const gameById = Object.fromEntries(GAMES.map((g) => [g.id, g]));
export const STAR_PAY = [{ coins: 8, tickets: 0, xp: 4 }, { coins: 20, tickets: 1, xp: 10 }, { coins: 40, tickets: 2, xp: 16 }, { coins: 70, tickets: 3, xp: 24 }];
export const CUPS = [
  { name: "Cúp Nụ Non", pace: 0.92, laps: 2, pay: [120, 70, 40, 20] },
  { name: "Cúp Nở Rộ", pace: 0.98, laps: 2, pay: [180, 100, 60, 30] },
  { name: "Cúp Sương Mai", pace: 1.03, laps: 3, pay: [280, 150, 90, 45] },
];
// ---------------------------------------------------------------- contests: up to eight on one ground
// `teams`: two sides; `button`: what the round button does.
export const CONTESTS = [
  { id: "lily", name: "Đảo sen chìm", icon: "c_lily", kind: "run", seconds: 75, tip: "Lá sen đứng lâu là chìm! Nhảy sang lá khác, ai trụ cuối cùng thì thắng.", button: "Nhảy" },
  { id: "chairs", name: "Nhạc dừng", icon: "c_chairs", kind: "run", seconds: 90, tip: "Nhạc tắt là chạy ngay vào vòng hoa. Vòng luôn thiếu chỗ!", button: "Lướt" },
  { id: "climb", name: "Leo giàn hoa", icon: "c_climb", kind: "run", seconds: 75, tip: "Bạn tự nhún. Gạt cần sang hai bên để đáp xuống bông hoa cao hơn.", button: "Bật cao" },
  { id: "carts", name: "Đua xe hoa", icon: "race", kind: "run", seconds: 130, tip: "Tám xe một đường. Nhặt túi phấn rồi ném vào người chạy trước!", button: "Ném phấn" },
  { id: "relay", name: "Tiếp sức giao hoa", icon: "c_relay", kind: "run", seconds: 80, teams: 2, tip: "Hai đội chạy tiếp sức. Tới lượt thì né rào, chưa tới lượt thì bấm cổ vũ!", button: "Nhảy" },
  { id: "paint", name: "Tô màu đồng hoa", icon: "c_paint", kind: "grab", seconds: 60, teams: 2, tip: "Chạy tới đâu hoa nở màu đội mình tới đó. Phủ nhiều hơn là thắng!", button: "Lướt" },
  { id: "loot", name: "Cướp hoa về chậu", icon: "c_loot", kind: "grab", seconds: 75, tip: "Ôm hoa về chậu mình, và lấy trộm từ chậu người khác!", button: "Húc" },
  { id: "crown", name: "Giữ vương miện", icon: "c_crown", kind: "grab", seconds: 60, tip: "Đội vương miện càng lâu càng nhiều điểm. Chạm vào người đội để giành lấy!", button: "Lướt" },
  { id: "splash", name: "Ném bóng nước", icon: "c_splash", kind: "grab", seconds: 80, teams: 2, tip: "Nhặt bóng nước, ném sang sân bên kia. Ướt 3 lần là ra ngoài!", button: "Ném" },
  { id: "hide", name: "Trốn tìm", icon: "c_hide", kind: "grab", seconds: 84, teams: 2, tip: "Đội trốn biến thành chậu cây, đứng yên cho khéo. Đội tìm bấm soi!", button: "Soi" },
  { id: "tug", name: "Kéo co", icon: "c_tug", kind: "grab", seconds: 60, teams: 2, tip: "Bấm đúng lúc vòng tròn khít vào nhau. Cả đội cùng nhịp thì kéo rất khoẻ!", button: "Kéo" },
  { id: "vase", name: "Cắm hoa đối đầu", icon: "bouquet", kind: "craft", seconds: 78, tip: "Cùng một đề, cắm bó đẹp nhất trong 45 giây, rồi cả sân chấm hoa cho nhau.", button: null },
  { id: "pairs", name: "Nối hoa đấu", icon: "c_pairs", kind: "craft", seconds: 80, tip: "Vuốt đổi chỗ để nối 3 bông. Nối nhiều thì cỏ dại mọc sang vườn đối thủ!", button: null },
  { id: "quiz", name: "Đố hoa nhanh tay", icon: "c_quiz", kind: "craft", seconds: 82, tip: "Chạy lên bông hoa có câu trả lời đúng. Hai bông kia sẽ chìm!", button: "Nhảy" },
  { id: "boss", name: "Trùm sâu khổng lồ", icon: "bug", kind: "village", seconds: 85, tip: "Cả sân cùng ném bóng nước đánh trùm. Né vệt đỏ, ai góp nhiều công nhất đứng đầu!", button: "Ném" },
  { id: "show", name: "Thi vườn đẹp", icon: "c_show", kind: "village", seconds: 66, tip: "Cả đoàn đi thăm từng khu vườn và chấm hoa. Vườn của bạn cũng lên sân khấu!", button: null },
];
export const contestById = Object.fromEntries(CONTESTS.map((c) => [c.id, c]));
export const CONTEST_KINDS = [["run", "Chạy nhảy"], ["grab", "Tranh giành"], ["craft", "Khéo tay, trí nhớ"], ["village", "Cả xóm cùng chơi"]];
export const PLACE_PAY = [
  { pts: 12, coins: 60, xp: 24 }, { pts: 8, coins: 45, xp: 18 }, { pts: 6, coins: 35, xp: 15 }, { pts: 4, coins: 25, xp: 12 },
  { pts: 3, coins: 20, xp: 10 }, { pts: 2, coins: 15, xp: 8 }, { pts: 1, coins: 10, xp: 6 }, { pts: 1, coins: 10, xp: 6 },
];
export const RANKS = [
  { name: "Nụ", colour: "#7ab648", pace: 34 }, { name: "Nở", colour: "#ee6a9a", pace: 62 }, { name: "Bạc", colour: "#8296ab", pace: 105 },
  { name: "Vàng", colour: "#e09a10", pace: 170 }, { name: "Ngọc", colour: "#12a7b8", pace: 260 },
];
// Places on the table of the week: what each gets when the week is over.
export const WEEK_PAY = [{ gems: 20, jewel: true }, { gems: 12, trial: true }, { gems: 8, trial: true }, { gems: 5, trial: true }, { gems: 4 }, { gems: 3 }];
export const TRIAL_DAYS = 3, TRIAL_WINS = 3, SEASON_WEEKS = 4;

export const WHEEL = [
  { text: "50 xu", coins: 50, w: 20, colour: "#ff8fab" },
  { text: "2 phiếu", tickets: 2, w: 18, colour: "#ffe08a" },
  { text: "100 xu", coins: 100, w: 14, colour: "#8fd0ff" },
  { text: "Hạt lạ", strange: 1, w: 13, colour: "#c6a4ff" },
  { text: "30 xu", coins: 30, w: 18, colour: "#ffb27a" },
  { text: "5 phiếu", tickets: 5, w: 7, colour: "#9be08a" },
  { text: "250 xu", coins: 250, w: 4, colour: "#ffd23f" },
  { text: "Đồ trang trí", surprise: 1, w: 6, colour: "#7fe0d0" },
];
export const PRIZES = [
  { id: "strange", name: "Hạt lạ", text: "Nở ra một loài hoa lai bất kỳ", tickets: 5, icon: "seed" },
  { id: "spin", name: "Thêm lượt quay", text: "Một lượt vòng quay quà", tickets: 3, icon: "wheel" },
];

// ---------------------------------------------------------------- the story
// `now` counts something that already is, instead of something that happens from here on.
export const CHAPTERS = ["Chuyện xóm hoa", "Bí mật của ong", "Đội đua Sương Mai", "Đêm hội hoa"];
export const STORY = [
  { ch: 0, who: "suong", say: "Ngày xưa xóm mình có lễ hội hoa đẹp lắm, lâu rồi không ai tổ chức. Con giúp cô mở lại nhé? Bắt đầu từ mảnh vườn này!", event: "pick", need: 1, text: "Hái 1 luống hoa đã nở", coins: 30, xp: 12 },
  { ch: 0, who: "suong", say: "Khéo tay quá! Luống trống thì gieo hạt mới cho đất đỡ buồn.", event: "sow", need: 1, text: "Gieo 1 luống", coins: 20, xp: 8 },
  { ch: 0, who: "may", say: "Hoa khát nước rồi kìa! Tưới cho đến khi nở nha.", event: "water", need: 3, text: "Tưới 3 lần", coins: 30, xp: 12 },
  { ch: 0, who: "na", say: "Ra quảng trường chơi đi! Ai cũng muốn làm quen với bạn đó.", event: "greet", need: 2, text: "Chào 2 người ở quảng trường", coins: 30, xp: 12 },
  { ch: 0, who: "com", say: "Hội chợ mở cửa rồi! Đi thử một trò với Cốm đi!", event: "game", need: 1, text: "Chơi 1 trò ở Hội chợ", coins: 40, xp: 15, tickets: 2 },
  { ch: 0, who: "dao", say: "Khách đang chờ hoa ở tiệm. Em giao giúp chị một đơn nhé?", event: "order", need: 1, text: "Giao 1 đơn ở Tiệm hoa", coins: 50, xp: 20, decor: { lamp: 2 }, end: "Xóm hoa bắt đầu đông vui trở lại!" },
  { ch: 1, who: "suong", say: "Cô kể nghe bí mật: hai loài hoa khác nhau nở cạnh nhau, ong sẽ mang phấn qua lại. Hái lúc đó, có khi được hạt hoa lạ!", event: "cross", need: 1, text: "Lai ra 1 loài hoa mới", coins: 80, xp: 25 },
  { ch: 1, who: "suong", say: "Hạt quý đó con! Gieo thử xem nó nở ra màu gì.", event: "sowrare", need: 1, text: "Gieo 1 hạt hoa lai", coins: 40, xp: 15 },
  { ch: 1, who: "may", say: "Vườn đẹp phải có đồ trang trí chứ! Đặt vài món xem sao.", event: "decorate", need: 2, text: "Đặt 2 món trang trí", coins: 60, xp: 20 },
  { ch: 1, who: "dao", say: "Chị mê bó hoa phối khéo. Em cắm một bó thật xinh đi!", event: "arrange", need: 1, text: "Cắm 1 bó hoa", coins: 50, xp: 18 },
  { ch: 1, who: "miu", say: "Tặng quà cho bạn bè đi, ai cũng vui!", event: "gift", need: 2, text: "Tặng quà 2 lần", coins: 60, xp: 20, decor: { house: 1 }, end: "Bé nhím có nhà mới. Mỗi ngày nó sẽ đào cho bạn một hạt lạ!" },
  { ch: 2, who: "com", say: "Đội đua xóm mình thiếu tay lái! Bạn đẩy xe cút kít khoẻ mà, vào đội nha?", event: "race", need: 1, text: "Chạy 1 cuộc Đua xe hoa", coins: 60, xp: 20 },
  { ch: 2, who: "com", say: "Lần này phải lên bục! Gom đủ sương rồi bấm Tăng tốc.", event: "podium", need: 1, text: "Về đích trong 3 hạng đầu", coins: 90, xp: 30, tickets: 3 },
  { ch: 2, who: "na", say: "Na sưu tầm sao hội chợ! Kiếm cho Na mấy ngôi đi.", event: "star", need: 6, text: "Kiếm 6 sao ở Hội chợ", coins: 90, xp: 30 },
  { ch: 2, who: "may", say: "Đồng bướm mùa này đẹp lắm, đi bắt bướm không?", event: "butterfly", need: 3, text: "Bắt 3 con bướm", coins: 60, xp: 20 },
  { ch: 2, who: "suong", say: "Khu vườn của con sắp thành nơi ai cũng muốn ghé.", now: "beauty", need: 2, text: "Vườn đạt 2 sao đẹp", coins: 120, xp: 35, decor: { bunting: 2 }, end: "Cờ hoa đã treo lên. Cả xóm náo nức chờ lễ hội!" },
  { ch: 3, who: "miu", say: "Ai cũng bận chuẩn bị lễ hội, tưới giúp vườn bạn bè một tay nha.", event: "help", need: 4, text: "Tưới giúp bạn 4 luống", coins: 90, xp: 30 },
  { ch: 3, who: "suong", say: "Lễ hội cần hoa lạ để trưng bày. Sưu tập thêm nhé!", now: "crosses", need: 4, text: "Có 4 loài hoa lai trong sổ", coins: 150, xp: 40 },
  { ch: 3, who: "com", say: "Trận cuối trước lễ hội! Mang cúp về cho xóm mình!", event: "win", need: 1, text: "Về nhất Đua xe hoa", coins: 150, xp: 45, tickets: 5 },
  { ch: 3, who: "dao", say: "Khách mời đông lắm, vườn mình phải rộng ra thôi.", now: "land", need: 1, text: "Mở rộng đất vườn", coins: 120, xp: 35 },
  { ch: 3, who: "suong", say: "Mọi thứ sẵn sàng rồi. Ra quảng trường khai mạc lễ hội đi con!", event: "festival", need: 1, text: "Khai mạc lễ hội ở quảng trường", coins: 400, xp: 80, decor: { balloon: 1 }, end: "Lễ hội hoa đã trở lại xóm Sương Mai!" },
];

// Five of these every day. `points` fill the day's chest.
export const DAILY = [
  { id: "sow", event: "sow", need: 2, text: "Gieo 2 luống hoa", coins: 25, xp: 10 },
  { id: "water", event: "water", need: 4, text: "Tưới 4 lần", coins: 30, xp: 12 },
  { id: "pick", event: "pick", need: 2, text: "Hái 2 luống hoa nở", coins: 35, xp: 15 },
  { id: "greet", event: "greet", need: 3, text: "Chào 3 người bạn", coins: 25, xp: 10 },
  { id: "visit", event: "visit", need: 2, text: "Thăm vườn 2 người bạn", coins: 40, xp: 15 },
  { id: "help", event: "help", need: 3, text: "Tưới giúp bạn 3 luống", coins: 45, xp: 18 },
  { id: "gift", event: "gift", need: 1, text: "Tặng quà cho bạn", coins: 40, xp: 15 },
  { id: "arrange", event: "arrange", need: 1, text: "Cắm 1 bó hoa", coins: 50, xp: 20 },
  { id: "butterfly", event: "butterfly", need: 3, text: "Bắt 3 con bướm", coins: 45, xp: 18 },
  { id: "order", event: "order", need: 1, text: "Giao 1 đơn hàng", coins: 60, xp: 25 },
  { id: "race", event: "race", need: 1, text: "Chạy 1 cuộc Đua xe hoa", coins: 50, xp: 20 },
  { id: "game", event: "game", need: 2, text: "Chơi 2 trò ở Hội chợ", coins: 45, xp: 18 },
  { id: "star", event: "star", need: 4, text: "Kiếm 4 sao ở Hội chợ", coins: 60, xp: 22 },
  { id: "decorate", event: "decorate", need: 1, text: "Đặt 1 món trang trí", coins: 35, xp: 14 },
  { id: "wild", event: "wild", need: 3, text: "Hái hoa dại 3 lần", coins: 35, xp: 14 },
  { id: "steal", event: "steal", need: 1, text: "Hái trộm trót lọt 1 lần", coins: 40, xp: 15 },
  { id: "arena", event: "arena", need: 1, text: "Thi 1 trận ở Đấu trường", coins: 60, xp: 22 },
  { id: "arenatop", event: "arenatop", need: 1, text: "Vào 3 hạng đầu ở Đấu trường", coins: 80, xp: 28 },
];
export const CHESTS = [
  { at: 2, coins: 50, tickets: 1, text: "Rương gỗ" },
  { at: 4, coins: 90, tickets: 2, text: "Rương bạc" },
  { at: 5, coins: 120, tickets: 3, strange: 1, text: "Rương vàng" },
];
// Seven days of coming back, then round again.
export const WEEK = [
  { text: "60 xu", coins: 60 }, { text: "2 phiếu", tickets: 2 }, { text: "Hạt lạ", strange: 1 }, { text: "150 xu", coins: 150 },
  { text: "4 phiếu", tickets: 4 }, { text: "2 hạt lạ", strange: 2 }, { text: "300 xu + đồ trang trí", coins: 300, surprise: 1 },
];
