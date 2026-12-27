// What each sheet shows. `game` gives the rules, the screen and the few things a sheet can do
// in the world.
import { $, h, icon } from "./ui.js";
import { SPECIES } from "./flora.js";
import { NEIGHBOURS, neighbourById, LEVELS, friendLevel, BUTTERFLIES, MILESTONES, KINDS, priceOf, flowerName, judge } from "./rules.js";
import { BOOK, CHAPTERS, CHESTS, CONTESTS, CONTEST_KINDS, CROWN, GAMES, JEWELS, OPENS, PRIZES, RANKS, SEASON_WEEKS, STORY, TIERS, TRIAL_DAYS, WEEK, WEEK_PAY, WHEEL, contestById, crossById, decorById, tierOf } from "./catalog.js";
import { nameOf, newName } from "./online.js";

const OUTFITS = [[0, "#5ac0b0"], [0.45, "#ee6a9a"], [0.62, "#f39a3c"], [0.75, "#e8d13c"], [0.2, "#5a8ee8"], [0.32, "#9a6ce0"]];
const list = (need) => Object.entries(need).map(([k, n]) => `${n} ${flowerName(k)}`).join(" + ");
const button = (label, onclick, more = {}) => h("button", { class: `go ${more.pink ? "pink" : ""}`, onclick, ...(more.off ? { disabled: true } : {}) }, label);
const line = (lead, title, sub, ...tail) => h("div", { class: "line" }, lead, h("div", { class: "what" }, title, sub ? h("small", {}, sub) : null), ...tail);
const note = (text) => h("div", { class: "note" }, text);
const head = (text) => h("div", { class: "head" }, text);
const bar = (part) => {
  const el = h("div", { class: "bar" }, h("i"));
  el.firstChild.style.width = `${Math.min(100, part * 100)}%`;
  return el;
};
const promise = (g) => [g.coins ? `${g.coins} xu` : null, g.tickets ? `${g.tickets} phiếu` : null, g.strange ? `${g.strange} hạt lạ` : null,
  ...Object.entries(g.decor ?? {}).map(([id, n]) => `${n > 1 ? `${n} ` : ""}${decorById[id].name}`)].filter(Boolean).join(" + ");

export function makePanels(game) {
  const { rules, ui, sound, guide } = game;
  const s = rules.s;
  const flower = (k) => game.flower(k);
  // flowers one has any of, plain or crossed, the plain ones always listed
  const owned = (always = true) => KINDS.filter((k) => (always && !tierOf(k)) || s.basket[k] > 0);
  const got = (text) => { if (text) { ui.toast(`+ ${text}`, 3); sound.play("coin"); game.cheer(); } };

  function map() {
    ui.sheet("Bản đồ", "map", () => [
      ...[
        ["garden", "home", "Vườn nhà", "Gieo, tưới, lai hoa, trang trí. Bạn bè hay ghé chơi"],
        ["square", "square", "Quảng trường", "Gặp bạn, tiệm hoa, bàn cắm hoa, đua hội"],
        ["meadow", "butterfly", "Đồng bướm", "Bắt bướm, hái hoa dại, tìm hạt lạ"],
      ].map(([id, ic, title, sub]) =>
        line(icon(ic), title, sub, button(game.where() === id ? "Đang ở đây" : "Đi", () => { ui.close(); game.go(id); }, { off: game.where() === id }))),
      line(icon("arena"), "Đấu trường", `${CONTESTS.length} trò thi đấu, tới 8 người một sân`, button("Vào", arena, { pink: true })),
      line(icon("fair"), "Hội chợ", "5 trò chơi, vòng quay, quà", button("Vào", fair, { pink: true })),
      line(icon("friends"), "Vườn bạn bè", "Tưới giúp, tặng quà, hái trộm", button("Chọn", friends)),
    ]);
  }

  function quests() {
    ui.sheet("Nhiệm vụ", "quest", () => {
      const step = rules.story(), done = rules.questsDone();
      const order = [...rules.quests()].sort((a, b) => {
        const rank = (q) => (rules.questState(q.id).claimed ? 2 : rules.questState(q.id).n >= q.need ? 0 : 1);
        return rank(a) - rank(b);
      });
      const story = step ? line(guide.face(step.who), step.text, `${step.n}/${step.need} · thưởng ${promise(step)}`,
        step.ready ? button("Nhận", () => { ui.close(); guide.claim(); }, { pink: true }) : button("Đi", () => { ui.close(); guide.lead(step); })) : null;
      story?.querySelector(".what").append(bar(step.n / step.need));
      story?.classList.add("story");
      return [
        head(step ? `Chương ${step.ch + 1}: ${CHAPTERS[step.ch]} (${s.story.at + 1}/${STORY.length})` : "Bạn đã kể xong chuyện xóm hoa 🎉"), story,
        head("Hôm nay"),
        line(icon("calendar"), "Quà ghé thăm mỗi ngày", rules.canCheckIn() ? "Có quà đang chờ" : "Mai lại có quà", button(rules.canCheckIn() ? "Nhận" : "Xem", week, { pink: rules.canCheckIn() })),
        h("div", { class: "chests" }, bar(done / 5), ...CHESTS.map((c, i) => {
          const open = done >= c.at, taken = s.chests.includes(i);
          return h("button", { class: `${taken ? "taken" : open ? "ready" : ""}`, ...(open && !taken ? {} : { disabled: true }), onclick: () => got(rules.claimChest(i)) }, icon(taken ? "check" : "chest"), h("small", {}, `${c.text} (${c.at})`));
        })),
        ...order.map((q) => {
          const at = rules.questState(q.id), full = at.n >= q.need;
          const el = line(icon(at.claimed ? "check" : "quest"), q.text, `${at.n}/${q.need} · thưởng ${q.coins} xu, ${q.xp} kinh nghiệm`,
            at.claimed ? null : full ? button("Nhận", () => { if (rules.claimQuest(q.id)) got(`${q.coins} xu`); }, { pink: true }) : button("Đi", () => { ui.close(); guide.lead(q); }));
          el.querySelector(".what").append(bar(at.n / q.need));
          return el;
        }),
      ];
    });
  }

  function week() {
    ui.sheet("Quà ghé thăm", "calendar", () => {
      const can = rules.canCheckIn(), at = s.week.n % 7, past = can ? at : at === 0 && s.week.n ? 7 : at;
      return [
        h("div", { class: "grid days" }, ...WEEK.map((d, i) => h("div", { class: `tile ${i < past ? "taken" : can && i === at ? "on" : ""}` },
          h("small", {}, `Ngày ${i + 1}`), icon(i < past ? "check" : d.surprise ? "chest" : d.strange ? "seed" : d.tickets ? "ticket" : "coin"), d.text))),
        h("div", { class: "row" }, button(can ? "Nhận quà hôm nay" : "Hẹn bạn ngày mai", () => got(rules.checkIn()), { pink: true, off: !can })),
      ];
    });
  }

  let tab = "flowers";
  function basket() {
    ui.sheet("Giỏ hoa", "basket", () => {
      const tabs = h("div", { class: "tabs" }, ...[["flowers", "Hoa"], ["bouquets", "Bó hoa"], ["butterflies", "Sổ bướm"], ["outfit", "Trang phục"]].map(([id, label]) =>
        h("button", { ...(tab === id ? { class: "on" } : {}), onclick: () => { tab = id; ui.refresh(); } }, label)));
      if (tab === "flowers")
        return [tabs, h("div", { class: "grid" }, ...owned().map((k) => h("div", { class: "tile" }, flower(k), flowerName(k), h("small", {}, `${s.basket[k] ?? 0} bông`)))),
          note("Đem ra Tiệm hoa ở quảng trường để bán hoặc giao đơn")];
      if (tab === "bouquets")
        return [tabs, ...s.bouquets.map((b) => line(icon("bouquet"), `${b.name} ${"★".repeat(b.stars)}`, `${b.stems.map(flowerName).join(", ")} · đáng giá ${b.value} xu`)),
          s.bouquets.length ? null : note("Chưa có bó nào. Ra Bàn cắm hoa ở quảng trường nhé")];
      if (tab === "butterflies")
        return [tabs, h("div", { class: "grid" }, ...BUTTERFLIES.map((b) => {
          const n = s.butterflies[b.id] ?? 0;
          const tile = h("div", { class: "tile" }, icon("butterfly"), n ? b.name : "???", h("small", {}, n ? `đã bắt ${n}` : "chưa gặp"));
          if (!n) tile.firstChild.style.filter = "grayscale(1) opacity(.45)";
          return tile;
        }))];
      return [tabs, h("div", { class: "dots" }, ...OUTFITS.map(([hue, colour]) => {
        const dot = h("button", { ...(Math.abs(s.hue - hue) < 0.01 ? { class: "on" } : {}), onclick: () => { s.hue = hue; game.dress(hue); ui.refresh(); }, "aria-label": "màu áo" });
        dot.style.background = colour;
        return dot;
      })), note("Chọn màu váy và nơ cho cô làm vườn của bạn")];
    });
  }

  // Every flower there is. One not found yet shows its shape in shadow, and how to come by it.
  let looked = null;
  function book() {
    looked = null;
    ui.sheet("Sổ hoa", "book", () => {
      const n = rules.found(), next = BOOK.find((m, i) => !s.bookPaid.includes(i));
      const c = looked && crossById[looked], known = (k) => !!s.book[k];
      const name = (k) => (known(k) || !tierOf(k) ? flowerName(k) : "???");
      const about = looked && line(flower(looked), name(looked), c
        ? `${name(c.of[0])} + ${name(c.of[1])} nở cạnh nhau, rồi hái${known(looked) ? ` · bán ${priceOf(looked)} xu` : ""}`
        : `${rules.isOpen(looked) ? "Gieo được ngay" : `Mở ở cấp ${OPENS[looked]}`} · bán ${priceOf(looked)} xu`);
      if (about && !known(looked)) about.firstChild.classList.add("unseen");
      return [
        line(icon("book"), `Đã tìm được ${n}/${KINDS.length} loài`, next ? `Đủ ${next.at} loài: thưởng ${promise(next)}` : "Đủ cả bộ sưu tập!",
          rules.bookReady() ? button("Nhận", () => got(rules.claimBook(BOOK.findIndex((m, i) => n >= m.at && !s.bookPaid.includes(i)))), { pink: true }) : null),
        about ?? note("Trồng 2 loài khác nhau ở hai luống cạnh nhau. Cả hai cùng nở thì hái để lấy hạt lai"),
        ...TIERS.flatMap((t, tier) => {
          if (!KINDS.some((k) => tierOf(k) === tier)) return []; // jewel flowers have a cabinet of their own
          const label = head(t.name);
          label.style.color = t.colour;
          return [label, h("div", { class: "grid small" }, ...KINDS.filter((k) => tierOf(k) === tier).map((k) => {
            const pic = flower(k);
            if (!known(k)) pic.classList.add("unseen");
            return h("button", { class: `tile ${looked === k ? "on" : ""}`, "data-kind": k, onclick: () => { looked = k; ui.refresh(); } }, pic, name(k));
          }))];
        }),
      ];
    });
  }

  // ---------- the fair ----------
  function fair() {
    ui.sheet("Hội chợ", "fair", () => [
      h("div", { class: "purse" }, h("b", {}, icon("ticket"), `${s.tickets} phiếu`), h("b", {}, icon("star"), `${rules.starsOf()}/${GAMES.length * 3}`), h("b", {}, icon("coin"), String(s.coins))),
      ...GAMES.map((g) => {
        const stars = s.stars[g.id] ?? 0, left = rules.ticketPlays(g.id);
        return line(icon(g.icon), g.name, `${"★".repeat(stars)}${"☆".repeat(3 - stars)} · ${left ? `còn ${left} lượt có phiếu` : "chơi lấy xu"}`, button("Chơi", () => { ui.close(); game.play(g.id); }, { pink: g.id === "race" }));
      }),
      line(icon("wheel"), "Vòng quay may mắn", s.spins ? `Còn ${s.spins} lượt hôm nay` : "Mai có lượt mới", button("Quay", wheel, { pink: s.spins > 0 })),
      head("Đổi phiếu lấy quà"),
      ...PRIZES.map((p) => line(icon(p.icon), p.name, p.text, button(`${p.tickets} phiếu`, () => { if (rules.buyPrize(p.id)) { sound.play("coin"); ui.toast(`Đã đổi: ${p.name}`); } }, { off: s.tickets < p.tickets }))),
      line(icon("hammer"), "Đồ trang trí đổi phiếu", "Bộ ba nhím gốm, khinh khí cầu", button("Xem", () => { ui.close(); game.decorate("shop"); })),
    ]);
  }

  // ---------- the contests ----------
  let part = "games", season = false;
  const botsOn = () => s.bots !== false;
  function botLine() {
    const on = botsOn();
    return line(icon("friends"), "Người chơi máy", on
      ? "Đang bật · máy ngồi thay chỗ trống ở Đấu trường và có tên trên Bảng hạng"
      : "Đang tắt · chỉ hiện người thật; cần ít nhất 2 người thật để vào trận",
    button(on ? "Tắt bot" : "Bật bot", () => {
      s.bots = !on;
      rules.save();
      rules.changed();
      game.arena.ask();
      ui.refresh();
    }, { pink: !on }));
  }
  function online() { // who is here now, and what they are playing
    const rounds = game.arena.lobbies(), people = game.arena.people();
    const l = rounds.find((q) => q.ph === "wait") ?? rounds[0];
    const text = !people
      ? (botsOn() ? "Hiện chỉ có bạn mở game. Chỗ trống trong sân do máy chơi, có ghi rõ \"máy\"" : "Hiện chỉ có bạn mở game. Chế độ chỉ người thật đang bật — rủ thêm bạn để vào sân.")
      : l ? `${l.people} người thật ${l.ph === "wait" ? "đang chờ ở" : "đang thi"} ${contestById[l.g].name}` : `${people} người thật khác đang mở game. Vào sân là họ thấy ngay`;
    return h("div", { class: `online ${people ? "" : "alone"}` }, h("span", {}, text), l ? button(l.ph === "wait" ? "Vào cùng" : "Xem trận", () => { ui.close(); game.arena.open(l.g, l.id); }, { pink: true }) : null);
  }
  function arena(to) {
    if (typeof to === "string") part = to;
    rules.newWeek();
    game.arena.ask();
    ui.sheet("Đấu trường", "arena", () => {
      const a = rules.contestDay(), rank = RANKS[a.rank];
      const tabs = h("div", { class: "tabs" }, ...[["games", "Trò chơi"], ["table", "Bảng hạng"], ["jewels", "Hoa Ngọc"]].map(([id, label]) => h("button", { ...(part === id ? { class: "on" } : {}), "data-part": id, onclick: () => { part = id; ui.refresh(); $("body").scrollTop = 0; } }, label)));
      if (part === "table") return [tabs, ...tableOf(a, rank)];
      if (part === "jewels") return [tabs, ...jewels()];
      const rounds = game.arena.lobbies(), any = () => { const l = rounds.find((q) => q.ph === "wait"), id = l?.g ?? CONTESTS[Math.floor(Math.random() * CONTESTS.length)].id; ui.close(); game.arena.open(id, l?.id); };
      return [
        tabs, online(), botLine(),
        line(icon("star"), `Tên thi đấu: ${nameOf(s.nick)}`, `${a.played} trận, thắng ${a.wins} · hôm nay thắng ${a.dayWins}`, h("button", { class: "go plain", onclick: () => { s.nick = newName(); rules.changed(); } }, "Đổi tên")),
        h("div", { class: "row" }, button("🎲  Vào đại một sân", any, { pink: true })),
        ...CONTEST_KINDS.flatMap(([kind, name]) => [head(name), h("div", { class: "grid" }, ...CONTESTS.filter((c) => c.kind === kind).map((c) => {
          const n = rounds.filter((l) => l.g === c.id).reduce((x, l) => x + l.people, 0);
          return h("button", { class: `tile game ${n ? "live" : ""}`, "data-contest": c.id, onclick: () => { ui.close(); game.arena.open(c.id); } }, icon(c.icon), c.name, h("small", {}, a.games[c.id]?.wins ? `thắng ${a.games[c.id].wins}` : c.teams ? "2 đội" : "8 người"), n ? h("em", {}, `${n} người`) : null);
        }))]),
        line(icon("trophy"), "Đua hội", "Cả hội cùng góp điểm từ mọi việc trong vườn", button("Xem", race, { pink: rules.milestonesReady() > 0 })),
      ];
    });
  }
  function tableOf(a, rank) {
    const all = rules.table(season), rows = botsOn() ? all : all.filter((r) => r.me || r.real).map((r, i) => ({ ...r, n: i + 1 }));
    const goal = rules.goal(), next = RANKS[a.rank + 1], ends = 7 - ((new Date().getDay() + 6) % 7);
    const badge = h("div", { class: "league" }, icon("trophy"), h("div", {}, h("b", {}, `Hạng ${rank.name}`), next ? `Vào ${goal.up} người đầu bảng để lên hạng ${next.name}` : "Hạng cao nhất!"));
    badge.style.background = `linear-gradient(${rank.colour}, color-mix(in srgb, ${rank.colour} 70%, #402010))`;
    return [
      badge,
      h("div", { class: "tabs" }, ...[[false, "Tuần này"], [true, `Mùa ${SEASON_WEEKS} tuần`]].map(([v, label]) => h("button", { ...(season === v ? { class: "on" } : {}), onclick: () => { season = v; ui.refresh(); } }, label))),
      botLine(),
      note(season ? "Đứng đầu mùa: nhận Hồng Vương Miện, không bao giờ bán" : `Còn ${ends} ngày · Nhất: ${WEEK_PAY[0].gems} Sương Ngọc và một Hoa Ngọc. Hạng 2 đến 4: trồng thử Hoa Ngọc ${TRIAL_DAYS} ngày`),
      rows.length ? h("div", { class: "table" }, ...rows.map((r, i) => h("div", { class: r.me ? "me" : r.real ? "real" : "" }, h("b", {}, ["🥇", "🥈", "🥉"][(r.n ?? i + 1) - 1] ?? String(r.n ?? i + 1)), game.arena.face(r), h("span", {}, r.me ? `Bạn (${r.name})` : r.name, r.me ? null : h("small", {}, r.real ? "người thật" : "máy")), h("i", {}, `${r.pts} đ`)))) : note("Chưa có người thật nào khác trên bảng kỳ này."),
      a.shared && !a.pts && !season ? note("Bạn chưa có điểm tuần này. Thi một trận là có tên trên bảng") : null,
      note(a.shared ? (botsOn() ? "Bảng chung của mọi người chơi. Thi với người thật được gấp đôi điểm; thi với máy tối đa 30 điểm mỗi ngày" : "Bảng chung của mọi người chơi. Thi với người thật được gấp đôi điểm.") : "Người thật vào bảng sau khi bạn gặp họ trong game. Thi với người thật được gấp đôi điểm"),
      !botsOn() ? note("Đang chỉ hiện người thật. Bật Người chơi máy để xem cả các hàng xóm do máy chơi.") : null,
    ];
  }
  function jewels() {
    const have = (id) => s.jewels[id] === true, days = (id) => Math.ceil((s.jewels[id] - Date.now()) / 864e5);
    return [
      h("div", { class: "purse" }, h("b", {}, icon("gem"), `${s.gems} Sương Ngọc`)),
      note("Sương Ngọc có được khi thắng thi đấu và đứng cao trên bảng tuần. Hoa Ngọc chỉ để làm đẹp vườn, không giúp thắng"),
      ...JEWELS.map((j) => {
        const el = line(flower(j.id), j.name, have(j.id) ? "Đã có. Gieo bao nhiêu luống cũng được" : rules.hasJewel(j.id) ? `Đang trồng thử, còn ${days(j.id)} ngày` : `${j.gems} Sương Ngọc`,
          have(j.id) ? icon("check") : button(`Đổi ${j.gems}`, () => { if (rules.buyJewel(j.id)) { sound.play("rare"); ui.toast(`${j.name} đã là của bạn! Ra luống gieo thôi`, 3); game.cheer(); } }, { off: s.gems < j.gems, pink: true }));
        el.classList.add("jewel");
        return el;
      }),
      (() => { const el = line(flower(CROWN.id), CROWN.name, have(CROWN.id) ? `Quán quân mùa ${s.arena.crowns.join(", ")}` : `Chỉ dành cho người đứng đầu một mùa ${SEASON_WEEKS} tuần`, have(CROWN.id) ? icon("check") : null); el.classList.add("jewel"); if (!have(CROWN.id)) el.style.opacity = 0.75; return el; })(),
    ];
  }

  let turned = 0, spinning = false, won = null;
  function wheel() {
    won = null;
    const share = 360 / WHEEL.length;
    ui.sheet("Vòng quay may mắn", "wheel", () => {
      const disc = h("div", { class: "disc" }, ...WHEEL.map((w, i) => {
        const el = h("span", {}, w.text);
        el.style.transform = `rotate(${(i + 0.5) * share}deg) translateY(-92px)`;
        return el;
      }));
      disc.style.background = `conic-gradient(${WHEEL.map((w, i) => `${w.colour} ${i * share}deg ${(i + 1) * share}deg`).join(", ")})`;
      disc.style.transform = `rotate(${turned}deg)`;
      return [
        h("div", { class: "wheel" }, disc, h("i", { class: "pin" })),
        h("p", { class: "prize" }, won ? `+ ${won}` : " "),
        h("div", { class: "row" }, h("button", { class: "go plain", onclick: fair }, "Về hội chợ"), button(s.spins ? `Quay (${s.spins})` : "Hết lượt", () => {
          const spin = !spinning && rules.spin();
          if (!spin) return;
          spinning = true;
          won = null;
          ui.refresh();
          ui.freeze(true);
          const to = 360 - (spin.at + 0.5) * share + (Math.random() - 0.5) * share * 0.6;
          turned += 360 * 5 + ((to - turned) % 360 + 360) % 360;
          const now = document.querySelector("#body .disc");
          void now.offsetWidth; // so the turn starts from where it stands
          now.style.transition = "transform 3.4s cubic-bezier(.12,.7,.12,1)";
          now.style.transform = `rotate(${turned}deg)`;
          sound.play("whoosh");
          setTimeout(() => {
            spinning = false;
            won = spin.take();
            sound.play("win");
            ui.freeze(false);
          }, 3500);
        }, { pink: true, off: !s.spins || spinning })),
      ];
    });
  }

  function friends() {
    ui.sheet("Bạn bè", "friends", () => [
      ...s.mail.map((m, i) => line(icon("mail"), `${neighbourById[m.from].name}: ${m.text}`,
        [m.coins ? `${m.coins} xu` : null, m.flowers && Object.keys(m.flowers).length ? list(m.flowers) : null].filter(Boolean).join(" · "),
        button("Nhận", () => { rules.claimMail(i); sound.play("coin"); game.cheer(); }, { pink: true }))),
      ...NEIGHBOURS.map((n) => {
        const f = s.friends[n.id], lv = friendLevel(f.hearts), next = LEVELS[lv + 1];
        const el = line(guide.face(n.id), `${n.name}  ♥${f.hearts}`, `${LEVELS[lv].name} · thích ${flowerName(n.likes)}`,
          button("Thăm", () => { ui.close(); game.go("visit", n.id); }));
        if (next) el.querySelector(".what").append(bar((f.hearts - LEVELS[lv].at) / (next.at - LEVELS[lv].at)));
        return el;
      }),
    ]);
  }

  function gift(id) {
    const n = neighbourById[id];
    ui.sheet(`Tặng ${n.name}`, "gift", () => {
      const done = (hearts) => {
        if (!hearts) return;
        ui.close();
        game.thank(id, hearts);
      };
      return [
        note(`${n.name} thích nhất hoa ${flowerName(n.likes)}. Hoa lai càng hiếm càng nhiều tim`),
        ...s.bouquets.map((b, i) => line(icon("bouquet"), `${b.name} ${"★".repeat(b.stars)}`, b.stems.map(flowerName).join(", "), button("Tặng", () => done(rules.giveBouquet(id, i)), { pink: true }))),
        h("div", { class: "grid" }, ...owned().map((k) => h("button", { class: "tile", ...((s.basket[k] ?? 0) < 3 ? { disabled: true } : {}), onclick: () => done(rules.giveFlowers(id, k)) },
          flower(k), `Tặng 3 ${flowerName(k)}`, h("small", {}, `có ${s.basket[k] ?? 0}`)))),
      ];
    });
  }

  function person(id) {
    const n = neighbourById[id];
    ui.sheet(n.name, "friends", () => {
      const f = s.friends[id];
      return [
        line(guide.face(id), LEVELS[friendLevel(f.hearts)].name, `♥${f.hearts} · thích ${flowerName(n.likes)}`),
        line(icon("wave"), "Chào hỏi", "Vẫy tay một cái", button("Chào", () => { ui.close(); game.greet(id); })),
        line(icon("gift"), "Tặng hoa", "Thêm tim thân thiết", button("Tặng", () => gift(id), { pink: true })),
        line(icon("home"), "Sang vườn chơi", "Tưới giúp hoặc… hái trộm", button("Đi", () => { ui.close(); game.go("visit", id); })),
      ];
    });
  }

  function race() {
    ui.sheet("Đua hội", "trophy", () => {
      const left = Math.max(0, Math.round((s.race.ends - Date.now()) / 1000));
      const rows = rules.ranking(), top = Math.max(50, rows[0].score);
      return [
        note(`Còn ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} · mọi việc bạn làm đều được điểm cho hội`),
        ...rows.map((r, i) => {
          const el = line(icon(i === 0 ? "trophy" : "flower"), `${i + 1}. ${r.name}`, `${r.score} điểm${r.me ? ` · bạn góp ${Math.round(s.race.mine)}` : ""}`);
          el.querySelector(".what").append(bar(r.score / top));
          if (r.me) el.style.background = "#fff0c2";
          return el;
        }),
        note("Mốc điểm của riêng bạn"),
        ...MILESTONES.map((m, i) => line(icon("gift"), `Đạt ${m.at} điểm`, `thưởng ${m.coins} xu`,
          s.race.claimed.includes(i) ? icon("check") : button("Nhận", () => { if (rules.claimMilestone(i)) got(`${m.coins} xu`); }, { off: s.race.mine < m.at }))),
      ];
    });
  }

  function shop() {
    ui.sheet("Tiệm hoa", "shop", () => [
      note("Đơn hàng của bạn bè"),
      ...s.orders.map((o, i) => line(guide.face(o.who), `${neighbourById[o.who].name} cần ${list(o.need)}`, `trả ${o.pay} xu, thêm 2 tim`,
        button("Giao", () => { if (rules.fill(i)) got(`${o.pay} xu`); }, { off: !rules.canFill(o) }))),
      note("Bán hoa lẻ"),
      ...owned(false).map((k) => line(flower(k), `${s.basket[k]} bông ${flowerName(k)}`, `${priceOf(k)} xu một bông`,
        button(`Bán ${s.basket[k] * priceOf(k)} xu`, () => { rules.sell(k); sound.play("coin"); game.cheer(); }))),
      ...s.bouquets.map((b, i) => line(icon("bouquet"), `${b.name} ${"★".repeat(b.stars)}`, "bó đã cắm", button(`Bán ${b.value} xu`, () => { rules.sellBouquet(i); sound.play("coin"); game.cheer(); }, { pink: true }))),
      rules.count() || s.bouquets.length ? null : note("Giỏ đang trống"),
    ]);
  }

  let stems = [], wrap = 0;
  function arrange() {
    stems = [];
    game.studio(stems, wrap);
    ui.sheet("Cắm hoa", "bouquet", () => {
      const used = (k) => stems.filter((x) => x === k).length;
      const have = (k) => (s.basket[k] ?? 0) - used(k);
      const change = () => { game.studio(stems, wrap); ui.refresh(); };
      const look = stems.length >= 3 ? judge(stems) : null;
      return [
        h("div", { class: "grid" }, ...owned().map((k) => h("button", { class: "tile", ...(stems.length >= 5 || have(k) <= 0 ? { disabled: true } : {}), onclick: () => { stems.push(k); change(); } },
          flower(k), flowerName(k), h("small", {}, `còn ${have(k)}`)))),
        h("div", { class: "dots" }, ...["#f4efe6", "#ffb8cf", "#b8dcff"].map((colour, i) => {
          const dot = h("button", { ...(wrap === i ? { class: "on" } : {}), onclick: () => { wrap = i; change(); }, "aria-label": "màu bình" });
          dot.style.background = colour;
          return dot;
        })),
        line(icon("bouquet"), look ? `${look.name} ${"★".repeat(look.stars)}` : `Chọn 3 đến 5 cành (${stems.length}/5)`, look ? `đáng giá ${look.value} xu` : "Cúc với Hồng, Tulip với Oải hương, Hướng dương với Mâm xôi rất hợp",
          button("Bỏ cành", () => { stems.pop(); change(); }, { off: !stems.length }),
          button("Bó hoa", () => {
            const made = rules.arrange(stems, wrap);
            if (!made) return;
            ui.close();
            sound.play("good");
            ui.toast(`Đã cắm ${made.name} ${"★".repeat(made.stars)}`, 3);
            game.cheer();
          }, { pink: true, off: !look })),
      ];
    });
  }

  const open = { map, quests, week, basket, book, fair, arena, wheel, friends, gift, person, race, shop, arrange, mail: friends };
  return { open: (name, arg) => open[name]?.(arg) };
}
