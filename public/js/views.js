// Layar pertama: masuk, Beranda, dan Log. Halaman lain ada di pages.js. Fungsi di sini hanya mengubah keadaan menjadi HTML.
import { age, clock, dateLong, dayName, describe, duration, minuteOfDay, num, partOfDay, SIDES, stopwatch, whenLabel } from "./format.js";
import { icon, windowScene } from "./icons.js";
import { CARDS, SLOTS } from "./look.js";
import { look, S, now, queue, readJson } from "./state.js";
import { agoText, blank, esc, eventRow, loading, ribbon, segments, tickText, timerName, totalsLine, waitingRow } from "./ui.js";

const MAIN = ["home", "log", "health", "more"]; // halaman tanpa tombol Kembali

export let cameFrom = "home"; // layar utama terakhir, supaya Kembali dari obrolan tidak melempar ke Lainnya

export function nav(page) {
  const top = MAIN.includes(page);
  if (top) cameFrom = page;
  const slots = look().nav;
  const parent = { ask: cameFrom, photos: "more", summary: "more", recap: "more", danger: "more", family: "more", auto: "more", status: "more", look: "more", medlog: "health", stock: "home" }[page] || page;
  // Halaman yang dipasang di menu bawah menandai dirinya sendiri; yang tidak ada di sana menandai induknya, lalu Lainnya
  const main = [page, parent].find((k) => k === "home" || slots.includes(k)) || "more";
  const link = (k, ic, label) => `<a href="#/${k}" ${k === main ? 'aria-current="page"' : ""}>${icon(ic)}<span>${label}</span></a>`;
  return `${link("home", "home", "Beranda")}${link(slots[0], ...SLOTS[slots[0]])}<button class="nav-plus" data-act="quick" aria-label="Catat sesuatu">${icon("plus")}</button>${link(slots[1], ...SLOTS[slots[1]])}${link("more", "more", "Lainnya")}` + (top && page !== "home" && !slots.includes("ask") ? `<a class="round nav-ask" href="#/ask" aria-label="Buka asisten">${icon("chat")}</a>` : "");
}

const FAR = {
  server: "Server sedang bermasalah, bukan sinyal HP Anda. Catatan disimpan di HP dan terkirim setelah server pulih.",
  offline: "HP ini sedang tanpa internet. Catatan disimpan di HP dan terkirim saat aplikasi terbuka dan ada sinyal.",
};
export const connection = () =>
  S.online ? "" : `<div class="notice" role="status">${icon("offline")}<span>${FAR[S.why] || "Belum tersambung. Catatan disimpan di HP dan terkirim saat aplikasi terbuka dan ada sinyal."}</span></div>`;

export const back = (title, to = "more") => `<header class="page back"><a class="round" href="#/${to}" aria-label="Kembali">${icon("left")}</a><h1>${title}</h1></header>`;
const again = '<button class="btn main" data-act="retry">Coba lagi</button>';
/** Isi halaman yang belum ada: sedang dimuat, tanpa sinyal, server bermasalah, atau ditolak. */
export const needSignal = (rows = 3) =>
  S.fail ? `<section class="card">${blank("alert", "Bagian ini belum bisa dibuka", esc(S.fail), again)}</section>`
    : S.online ? loading(rows)
      : `<section class="card">${S.why === "server" ? blank("cloud", "Menunggu server", "Bagian ini diambil dari server, dan servernya sedang bermasalah.", again) : blank("cloud", "Menunggu sinyal", "Bagian ini hanya bisa dibuka saat tersambung. Data keluarga tidak disimpan di HP.", again)}</section>`;

function waitingList() {
  const items = queue.list();
  return items.length
    ? `<section class="card list"><h2>Belum terkirim</h2>${items.map(waitingRow).join("")}</section>`
    : "";
}

// --- Masuk ---

export function login() {
  return `<main class="gate">
    <div class="gate-art sky-card-${partOfDay(minuteOfDay(now(), S.tz))}">${windowScene(partOfDay(minuteOfDay(now(), S.tz)))}</div>
    <form class="card" data-form="login">
      <h1>Zera</h1>
      <p>Catatan tumbuh keluarga. Masukkan PIN keluarga Anda.</p>
      <label for="pin">PIN keluarga</label>
      <input id="pin" name="pin" type="password" autocomplete="current-password" required ${S.error ? 'aria-invalid="true" aria-describedby="pin-error"' : ""}>
      ${S.error ? `<p class="error" id="pin-error" role="alert">${esc(S.error)}</p>` : ""}
      <label class="check"><input type="checkbox" name="remember" checked><span>Ingat HP ini selama 30 hari</span></label>
      <button class="btn main" type="submit">Masuk</button>
    </form></main>`;
}

export function who() {
  const art = `<div class="gate-art sky-card-${partOfDay(minuteOfDay(now(), S.tz))}">${windowScene(partOfDay(minuteOfDay(now(), S.tz)))}</div>`;
  if (!S.caregivers.length) {
    return `<main class="gate">${art}<form class="card" data-form="first"><h1>Siapa nama Anda?</h1><p>Nama ini ditulis di setiap catatan. Anda menjadi pemilik dan bisa menambahkan pengasuh lain.</p>
      <label for="first-name">Nama panggilan</label><input id="first-name" name="name" maxlength="40" autocomplete="off" placeholder="Ayah" required>
      ${S.error ? `<p class="error" role="alert">${esc(S.error)}</p>` : ""}<button class="btn main">Lanjut</button></form></main>`;
  }
  return `<main class="gate">${art}<section class="card"><h1>Siapa yang memakai HP ini?</h1>
    <p>Nama ini ditulis di setiap catatan. Bisa diganti kapan saja di Lainnya.</p>
    ${S.caregivers.map((c) => `<button class="btn big" data-act="identity" data-id="${c.id}">${icon("user")}${esc(c.name)}</button>`).join("")}
    <p class="hint">Nama Anda belum ada? Minta pemilik menambahkannya di Lainnya, lalu Keluarga.</p></section></main>`;
}

export function away() {
  return `<main class="gate"><section class="card">${blank("offline", "Belum tersambung", "HP ini belum masuk. Sambungkan ke internet lalu coba lagi.", '<button class="btn main" data-act="reboot">Coba lagi</button>')}</section></main>`;
}

// --- Beranda ---

/** Satu kegiatan: kapan terakhir, ketuk isinya untuk mencatat lengkap, atau tombol bawahnya untuk sekali ketuk. */
function tile(key, title, big, lines, go, look = key) {
  return `<section class="card now t-${look}"><button class="now-open" data-act="open" data-sheet="${key}"><h2>${icon(look)}${title}</h2>
    ${big ? `<p class="big">${big}</p>` : ""}${lines.filter(Boolean).map((l) => `<small>${l}</small>`).join("")}</button>${go}</section>`;
}
const go = (kind, label, name, spoken, side = "") =>
  `<button class="btn now-go" data-act="now" data-kind="${kind}" ${side ? `data-side="${side}"` : ""} aria-label="${spoken}">${icon(name)}${label}</button>`;
const fill = (key, title) => `<button class="btn now-go" data-act="open" data-sheet="${key}" aria-label="Catat ${title}">${icon("plus")}Catat</button>`;

/** Isi tombol sekali ketuk: kebiasaan tiga hari terakhir, atau pilihan di Atur tampilan. */
export function oneBottle(h) {
  const { bottle } = look();
  if (bottle === "auto") return h.usual;
  const last = h.usual?.milk || h.bottle?.subtype;
  return { milk: ["ASIP", "Formula", "Campuran"].includes(last) ? last : "ASIP", ml: bottle };
}
export const oneDiaper = () => (look().diaper === "both" ? { label: "Pipis + BAB", data: { wet: "yes", stool: "yes" } } : { label: "Pipis", data: { wet: "yes", stool: "no" } });

/** Kartu pilihan pengguna, sesuai urutannya. Yang timernya berjalan sudah tampil di atas, jadi tidak diulang. */
function board(h) {
  const t = h.totals;
  const quick = !h.saved && h.auto?.suggest !== false; // tanpa sinyal atau dimatikan: isi lewat lembar
  const running = (k) => h.timers.some((x) => x.kind === k);
  const b = h.breastfeed;
  const side = b?.next_side || "left";
  const slept = h.sleep;
  const none = "Belum ada";
  const bottle = oneBottle(h);
  const diaper = oneDiaper();
  const plain = (key, note, ic) => () => tile(key, CARDS[key], "", [note], fill(key, CARDS[key].toLowerCase()), ic);
  const make = {
    breast: () => tile("breast", "Menyusui", b ? agoText(b.end_at || b.at) : none, [b?.next_side ? `Berikutnya <b>${SIDES[b.next_side]}</b>` : b?.side ? `Terakhir ${SIDES[b.side]}` : "", `${t.breastfeeds}× hari ini`],
      quick ? go("dbf", `Mulai ${SIDES[side]}`, "play", `Mulai menyusui ${SIDES[side]}`, side) : fill("breast", "menyusui")),
    bottle: () => tile("bottle", "Botol", h.bottle ? agoText(h.bottle.at) : none, [h.bottle?.ml != null ? `<b>${num(h.bottle.ml)} ml</b> ${esc(h.bottle.subtype === "Unknown" ? "" : h.bottle.subtype)}` : "", `${t.bottles}×${t.bottle_ml ? `, ${num(t.bottle_ml)} ml` : ""} hari ini`],
      quick && bottle ? go("bottle", `${esc(bottle.milk)} ${num(bottle.ml)}\u00a0ml`, "plus", `Catat ${esc(bottle.milk)} ${num(bottle.ml)} ml sekarang`) : fill("bottle", "botol")),
    diaper: () => tile("diaper", "Popok", h.diaper ? agoText(h.diaper.at) : none, [h.diaper ? esc(describe({ ...h.diaper, type: "diaper" }).detail) : "", `${t.diaper_changes}× hari ini`],
      quick ? go("diaper", diaper.label, "plus", `Catat popok ${diaper.label} sekarang`) : fill("diaper", "popok")),
    sleep: () => tile("sleep", "Tidur", slept ? agoText(slept.end_at || slept.at) : none, [slept ? `Bangun${slept.minutes ? `, tidur ${duration(slept.minutes)}` : ""}` : "", `${t.sleep_minutes ? duration(t.sleep_minutes) : "0m"} hari ini`],
      quick ? go("sleep", "Mulai tidur", "play", "Mulai timer tidur") : fill("sleep", "tidur")),
    pump: (last) => pumpTile(h, !last),
    temperature: plain("temperature", "Catat hasil termometer", "temp"),
    tummy: plain("tummy", "Selalu didampingi"),
    cry: plain("cry", "Timer, atau isi jamnya"),
    med: () => tile("med", CARDS.med, "", ["Daftar dan kapan terakhir diminum"], `<a class="btn now-go" href="#/health?med">${icon("right")}Buka</a>`),
  };
  const { cards } = look();
  const list = cards.filter((k) => !running({ breast: "dbf" }[k] || k));
  const over = h.stock?.over && !cards.includes("pump");
  // Kartu terakhir melebar bila jumlahnya ganjil, supaya tidak ada petak kosong
  const odd = list.length % 2 === 1;
  return `<div class="board">${list.map((k, i) => (odd && i === list.length - 1 ? make[k](true).replace("card now", "card now wide") : make[k](false))).join("")}${over ? `<a class="notice" href="#/stock">${icon("alert")}<span><b>${h.stock.over} wadah ASI lewat batas simpan.</b> Buka Stok ASI.</span></a>` : ""}</div>`;
}
/** Pompa di petaknya sendiri, atau satu baris bersama stoknya bila menjadi kartu terakhir yang melebar. */
function pumpTile(h, alone) {
  const s = h.stock;
  const stock = s?.ml ? `${num(s.ml)} ml` : "Stok ASI";
  if (alone) return tile("pump", "Pompa", h.pump ? agoText(h.pump.at) : "Belum ada", [s?.over ? `<b class="over">${s.over} wadah lewat batas</b>` : s?.ml ? `Stok ${num(s.ml)} ml` : ""], `<a class="btn now-go" href="#/stock">${icon("bottle")}Stok ASI</a>`);
  return `<div class="card strip t-pump"><button data-act="open" data-sheet="pump"><span class="dot">${icon("pump")}</span><span><b>Pompa</b>
    <small>${h.pump ? agoText(h.pump.at) : "Belum ada"}</small></span></button><a href="#/stock" class="strip-end"><b>${stock}</b>${s?.over ? `<small class="over">${s.over} lewat batas</small>` : `<small>${s?.ml ? `stok, ${s.count} wadah` : "perah"}</small>`}</a></div>`;
}

function timerCard(t) {
  const key = { dbf: "breast" }[t.kind] || t.kind;
  const act = (op, label, name, cls = "") =>
    `<button class="btn ${cls}" data-act="timer" data-kind="${t.kind}" data-op="${op}">${icon(name)}${label}</button>`;
  const status = t.state === "review" ? "Periksa durasinya" : t.state === "paused" ? "Dijeda" : t.kind === "dbf" ? `Sisi ${SIDES[t.side]}` : `Mulai ${clock(t.started_at, S.tz)}`;
  let buttons;
  if (t.state === "review") buttons = act("save", "Simpan", "check", "main") + act("discard", "Buang", "trash");
  else {
    buttons = t.state === "paused" ? act("resume", "Lanjut", "play") : act("pause", "Jeda", "pause");
    if (t.kind === "dbf") buttons += act("switch", "Ganti sisi", "swap");
    buttons += act("finish", "Selesai", "check", "main");
  }
  // Untuk tidur, tombol ini ada di layar besar
  const forgot = t.kind === "cry" || t.state === "review"
    ? `<button class="link" data-act="timer" data-kind="${t.kind}" data-op="unknown">Lupa jam selesai</button>` : "";
  return `<section class="card timer t-${key}"><div class="timer-top"><span class="dot">${icon(key)}</span>
      <div><h2>${timerName(t.kind)}</h2><small>${status} · ${esc(t.by)}</small></div>${["dbf", "sleep"].includes(t.kind) ? `<a class="to-big" href="#/timer?${t.kind}" aria-label="Buka layar besar">${tickText(t)}${icon("expand")}</a>` : tickText(t)}</div>
    <div class="btns">${buttons}</div>${forgot}</section>`;
}

const resumeCard = (r) => `<section class="card timer t-${r.kind}"><div class="timer-top"><span class="dot">${icon(r.kind)}</span>
  <div><h2>${timerName(r.kind)} dijeda</h2><small>Sejak ${clock(r.since, S.tz)}. Waktu sebelum jeda sudah tersimpan.</small></div></div>
  <div class="btns"><button class="btn main" data-act="timer" data-kind="${r.kind}" data-op="start">${icon("play")}Lanjut ${timerName(r.kind).toLowerCase()}</button></div></section>`;

/** Muncul sampai umur bayi dan kontak darurat terisi, karena keduanya dipakai di peringatan bahaya. */
function setupCard() {
  if (!S.online || (!S.setup && S.contacts)) return "";
  const step = (done, act, title, text) => `<button class="row" data-act="${act}" ${done ? "disabled" : ""}><span class="dot">${icon(done ? "check" : "plus")}</span><span class="row-main"><b>${title}</b><small>${done ? "Sudah diisi" : text}</small></span>${done ? "" : icon("right")}</button>`;
  return `<section class="card list setup"><h2>Lengkapi dulu</h2>${step(!S.setup, "open-baby", "Profil bayi", "Tanggal lahir untuk menilai suhu")}${step(Boolean(S.contacts), "open-contacts", "Kontak darurat", "IGD terdekat dan bidan")}${S.caregivers.length < 2 ? step(false, "open-person", "Pengasuh lain", "Boleh nanti") : ""}</section>`;
}

const HEARS = "SpeechRecognition" in window || "webkitSpeechRecognition" in window;
/** Satu kotak untuk semua: kalimat umum langsung tersimpan, sisanya disiapkan asisten. */
function story() {
  const mic = HEARS && S.online && readJson("fams.mic") !== "off";
  if (look().hide.includes("story")) return thinking();
  return `<form class="story" data-form="story"><label for="story-text">${mic ? "Tulis atau ucapkan apa yang terjadi" : "Tulis yang terjadi, atau dikte lewat mikrofon di keyboard"}</label>
    <div class="${mic ? "has-mic" : ""}"><input id="story-text" name="q" maxlength="800" autocomplete="off" enterkeyhint="send" placeholder="asip 60 ml">
    ${mic ? `<button type="button" class="round mic" data-act="listen" aria-label="Ucapkan" aria-pressed="false">${icon("mic")}</button>` : ""}<button class="round main" aria-label="Kirim">${icon("send")}</button></div></form>${thinking()}`;
}
/** Pesan yang masih dikerjakan AI tetap terlihat setelah pemberitahuan pendeknya hilang. */
function thinking() {
  const m = S.chat.findLast?.((x) => x.status === "running" && !x.local);
  return m ? `<a class="thinking" href="#/ask"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Asisten masih mengerjakan</span><span class="tick" data-tick="${m.at}" aria-hidden="true">${stopwatch(now() - m.at)}</span></a>` : "";
}

export function home() {
  const h = S.home;
  const part = partOfDay(minuteOfDay(now(), S.tz));
  const { hide } = look();
  const art = !hide.includes("art");
  const greet = `<header class="hello sky-card-${part} ${art ? "" : "plain"}"><div><p>Selamat ${part}${S.me ? `, ${esc(S.me.name)}` : ""}</p>
    <h1>${h?.baby.name ? esc(h.baby.name) : "Beranda"}</h1>${h?.baby.age ? `<span>${age(h.baby.age)}</span>` : ""}</div>${art ? windowScene(part) : ""}<a class="round ask-top" href="#/ask" aria-label="Buka asisten">${icon("chat")}</a></header>`;
  if (!h) {
    const five = `<div class="five">${[["breast", "Menyusui"], ["bottle", "Botol"], ["pump", "Pompa"], ["diaper", "Popok"], ["sleep", "Tidur"]].map(([k, label]) => `<button class="t-${k}" data-act="open" data-sheet="${k}"><i>${icon(k)}</i>${label}</button>`).join("")}</div>`;
    return `<main>${greet}${connection()}${five}${S.online && !S.fail ? loading(3) : `${waitingList() || `<section class="card">${blank("cloud", "Ringkasan belum bisa diambil", "Tombol catat di atas tetap bisa dipakai.")}</section>`}`}</main>`;
  }
  if (h.saved) {
    return `<main>${greet}${connection()}${story()}<p class="hint">Ringkasan terakhir, ${whenLabel(h.server_now, S.tz, new Date(now() * 1000).toLocaleDateString("en-CA", { timeZone: S.tz }))}.</p>${board(h)}${waitingList()}</main>`;
  }
  return `<main>${greet}${connection()}${h.timers.map(timerCard).join("")}${h.resumable.map(resumeCard).join("")}${story()}${board(h)}${waitingList()}${homeCards(h.cards || [])}${setupCard()}
    ${hide.includes("recent") ? "" : `<section class="card list"><h2>Terbaru<a class="link" href="#/log">Lihat semua</a></h2>
    ${h.recent.length ? h.recent.map((e) => eventRow(e)).join("") : blank("note", "Belum ada catatan", "Ketuk salah satu kartu di atas untuk mulai.")}</section>`}<button class="link center" data-act="look-open">${icon("tune")}Atur Beranda</button></main>`;
}

const LOOK = { morning: ["moon", "sleep"], timer: ["clock", "temp"], visit: ["calendar", "temp"], vaccine: ["calendar", "diaper"], recap: ["note", "photo"] };
function homeCards(cards) {
  const gone = readJson("fams.closed", []);
  return cards.filter((c) => !gone.includes(c.id)).map((c) => {
    const [ic, color] = LOOK[c.kind];
    const go = c.kind === "timer" ? `<button class="btn" data-act="late-finish" data-kind="${c.timer}">Sudah selesai</button><button class="btn" data-act="card-close" data-id="${c.id}">Masih berjalan</button>`
      : c.go ? `<a class="btn" href="${c.go}" ${c.month ? `data-act="recap-open" data-month="${c.month}"` : ""}>Buka</a>` : "";
    return `<section class="card info t-${color}"><span class="dot">${icon(ic)}</span><div><h2>${esc(c.title)}</h2>${c.lines.map((l) => `<p>${esc(l)}</p>`).join("")}${go ? `<div class="btns">${go}</div>` : ""}</div>
      <button class="round flat" data-act="card-close" data-id="${c.id}" aria-label="Tutup ${esc(c.title)}">${icon("close")}</button></section>`;
  }).join("");
}

// --- Log ---

const sleepingNow = () =>
  (S.home?.timers || []).filter((t) => t.kind === "sleep").map((t) => ({ type: "sleep", at: t.started_at, end_at: now() }));

export function log() {
  const head = `<header class="page"><h1>Log</h1>${segments("log-tab", S.logTab, [["day", "Hari"], ["history", "Riwayat"]])}</header>`;
  if (S.logTab === "history") return `<main>${head}${connection()}${history()}</main>`;
  const d = S.days[S.date];
  if (!d) return `<main>${head}${connection()}${needSignal(5)}</main>`;
  const isToday = d.date === d.today;
  const items = [...d.events].reverse();
  const marks = isToday ? [...d.events, ...sleepingNow()] : d.events;
  return `<main data-swipe>${head}${connection()}
    <div class="daybar"><button class="round" data-act="day-step" data-step="-1" aria-label="Hari sebelumnya">${icon("left")}</button>
      <div><b>${dayName(d.date, d.today, { long: true })}</b><small>${dateLong(d.date)}</small></div>
      <button class="round" data-act="day-step" data-step="1" aria-label="Hari berikutnya" ${isToday ? "disabled" : ""}>${icon("right")}</button></div>
    <section class="card pattern">${ribbon(marks, d.start, { hours: true, current: isToday ? now() : null })}
      <div class="legend" aria-hidden="true"><span class="t-sleep">Tidur</span><span class="t-breast">Minum</span><span class="t-diaper">Popok</span></div>${totalsLine(d.totals)}</section>
    ${isToday ? waitingList() : ""}
    <section class="card list line">${items.length ? items.map((e) => eventRow(e)).join("") : blank("log", "Belum ada catatan", isToday ? "Catatan hari ini akan muncul di sini." : "Tidak ada yang tercatat pada hari ini.")}</section></main>`;
}

function history() {
  const h = S.history;
  if (!h) return needSignal(6);
  return `<div class="legend top" aria-hidden="true"><span class="t-sleep">Tidur</span><span class="t-breast">Minum</span><span class="t-diaper">Popok</span></div>
    <section class="days">${h.days.map((d) => `<button class="card day" data-act="open-day" data-date="${d.date}">
      <b>${dayName(d.date, h.today)}</b>${d.marks.length ? ribbon(d.date === h.today ? [...d.marks, ...sleepingNow()] : d.marks, d.start, { current: d.date === h.today ? now() : null }) + totalsLine(d.totals) : "<small>Tidak ada catatan</small>"}</button>`).join("")}</section>
    <button class="btn wide" data-act="more-days" ${h.busy ? "disabled" : ""}>${h.busy ? "Memuat…" : "Tampilkan 14 hari sebelumnya"}</button>`;
}

