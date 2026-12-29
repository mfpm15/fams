// Isi tiap halaman. Fungsi di sini hanya mengubah keadaan menjadi HTML.
import { age, clock, dateLong, dateShort, dayName, duration, minuteOfDay, num, partOfDay, SIDES, whenLabel } from "./format.js";
import { autoPage, homeCards, reportPage, stockPage, timerPage, vaccines, whoCards, whoFoot, whoNotes } from "./care.js";
import { thread } from "./chat.js";
import { doseLabel } from "./forms.js";
import { T } from "./health-texts.js";
import { icon, windowScene } from "./icons.js";
import { S, now, persistent, queue, uploads } from "./state.js";
import { contactsLine } from "./temperature.js";
import { agoText, blank, esc, eventRow, helpBox, loading, ribbon, segments, sources, tickText, timerName, totalsLine, waitingRow } from "./ui.js";

const TABS = [["home", "Beranda"], ["log", "Log"], ["plus", "Catat"], ["health", "Kesehatan"], ["more", "Lainnya"]];

let cameFrom = "home"; // layar utama terakhir, supaya Kembali dari obrolan tidak melempar ke Lainnya

export function nav(page) {
  const top = page !== "plus" && TABS.some(([k]) => k === page);
  if (top) cameFrom = page;
  const main = { ask: cameFrom, photos: "more", summary: "more", recap: "more", danger: "more", family: "more", auto: "more", medlog: "health", stock: "home" }[page] || page;
  return TABS.map(([k, label]) =>
    k === "plus"
      ? `<button class="nav-plus" data-act="quick" aria-label="Catat sesuatu">${icon("plus")}</button>`
      : `<a href="#/${k}" ${k === main ? 'aria-current="page"' : ""}>${icon(k)}<span>${label}</span></a>`,
  ).join("") + (top ? `<a class="round nav-ask" href="#/ask" aria-label="Buka asisten">${icon("chat")}</a>` : "");
}

const connection = () =>
  S.online ? "" : `<div class="notice">${icon("offline")}<span>Belum tersambung. Catatan disimpan di HP dan terkirim saat aplikasi terbuka dan ada sinyal.</span></div>`;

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

function lastCard(key, title, e, now_, lines) {
  if (!e) return `<button class="card last t-${key}" data-act="open" data-sheet="${key}"><h2>${icon(key)}${title}</h2><p class="big">Belum ada</p><small>Ketuk untuk mencatat</small></button>`;
  return `<button class="card last t-${key}" data-act="open" data-sheet="${key}"><h2>${icon(key)}${title}</h2>
    <p class="big">${agoText(e.end_at && key === "breast" ? e.end_at : e.at)}</p>${lines.filter(Boolean).map((l) => `<small>${l}</small>`).join("")}</button>`;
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
  const forgot = ["sleep", "cry"].includes(t.kind) || t.state === "review"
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

/** Satu kotak untuk semua: kalimat umum langsung tersimpan, sisanya disiapkan asisten. */
const story = () => `<form class="story" data-form="story"><label for="story-text">Tulis atau ucapkan apa yang terjadi</label><div><input id="story-text" name="q" maxlength="800" autocomplete="off" enterkeyhint="send" placeholder="asip 60 ml jam 9">
  <button class="round main" aria-label="Kirim">${icon("send")}</button></div></form>`;
const nextChips = (list) => (list.length ? `<div class="next" role="group" aria-label="Sekali ketuk langsung tercatat">${list.map((n, i) => `<button class="chip t-${n.key}" data-act="next" data-id="${i}">${icon(n.do === "timer" ? "play" : "plus")}${esc(n.label.replace(/ ml$/, "\u00a0ml"))}</button>`).join("")}</div>` : "");

const QUICK = [["breast", "Menyusui"], ["bottle", "Botol"], ["pump", "Pompa"], ["diaper", "Popok"], ["sleep", "Tidur"]];

export function home() {
  const h = S.home;
  const part = partOfDay(minuteOfDay(now(), S.tz));
  const greet = `<header class="hello sky-card-${part}"><div><p>Selamat ${part}${S.me ? `, ${esc(S.me.name)}` : ""}</p>
    <h1>${h?.baby.name ? esc(h.baby.name) : "Beranda"}</h1>${h?.baby.age ? `<span>${age(h.baby.age)}</span>` : ""}</div>${windowScene(part)}</header>`;
  const five = `<div class="five">${QUICK.map(([k, label]) => `<button class="t-${k}" data-act="open" data-sheet="${k}"><i>${icon(k)}</i>${label}</button>`).join("")}</div>`;
  if (!h) {
    return `<main>${greet}${connection()}${five}${S.online ? loading(3) : `${waitingList() || `<section class="card">${blank("cloud", "Ringkasan menunggu sinyal", "Tombol catat di atas tetap bisa dipakai.")}</section>`}`}</main>`;
  }
  const t = h.totals;
  const b = h.breastfeed;
  const cards = `<div class="two">
    ${lastCard("breast", "Menyusui", b, now(), [b?.next_side ? `Berikutnya <b>${SIDES[b.next_side]}</b>` : b?.side ? `Terakhir ${SIDES[b.side]}` : "", `Hari ini ${t.breastfeeds}×`])}
    ${lastCard("bottle", "Botol", h.bottle, now(), [h.bottle?.ml != null ? `<b>${num(h.bottle.ml)} ml</b> ${esc(h.bottle.subtype === "Unknown" ? "" : h.bottle.subtype)}` : "", `Hari ini ${t.bottles}×${t.bottle_ml ? `, ${num(t.bottle_ml)} ml` : ""}`])}
  </div>`;
  const pump = `<div class="card strip t-pump"><button data-act="open" data-sheet="pump"><span class="dot">${icon("pump")}</span><span><b>Pompa</b>
    <small>${h.pump ? agoText(h.pump.at) : "Belum ada catatan"}</small></span></button><a href="#/stock" class="strip-end"><b>${h.stock?.ml ? `${num(h.stock.ml)} ml` : "Stok"}</b><small>${h.stock?.ml ? `stok, ${h.stock.count} wadah` : "ASI perah"}</small></a></div>`;
  if (h.saved) {
    return `<main>${greet}${connection()}<p class="hint">Ringkasan terakhir, ${whenLabel(h.server_now, S.tz, new Date(now() * 1000).toLocaleDateString("en-CA", { timeZone: S.tz }))}.</p>${cards}${five}${story()}${waitingList()}</main>`;
  }
  return `<main>${greet}${connection()}${h.timers.map(timerCard).join("")}${h.resumable.map(resumeCard).join("")}${cards}${nextChips(h.next || [])}${five}${story()}${homeCards(h.cards || [])}${setupCard()}${pump}
    ${waitingList()}
    <section class="card list"><h2>Terbaru<a class="link" href="#/log">Lihat semua</a></h2>
    ${h.recent.length ? h.recent.map((e) => eventRow(e)).join("") : blank("note", "Belum ada catatan", "Ketuk salah satu tombol di atas untuk mulai.")}</section></main>`;
}

// --- Log ---

const sleepingNow = () =>
  (S.home?.timers || []).filter((t) => t.kind === "sleep").map((t) => ({ type: "sleep", at: t.started_at, end_at: now() }));

export function log() {
  const today = S.home?.today || S.days[S.date]?.today;
  const head = `<header class="page"><h1>Log</h1>${segments("log-tab", S.logTab, [["day", "Hari"], ["history", "Riwayat"]])}</header>`;
  if (S.logTab === "history") return `<main>${head}${connection()}${history(today)}</main>`;
  const d = S.days[S.date];
  if (!d) return `<main>${head}${connection()}${S.online ? loading(5) : blank("cloud", "Log menunggu sinyal", "Data keluarga tidak disimpan di HP.")}</main>`;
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
  if (!h) return S.online ? loading(6) : blank("cloud", "Riwayat menunggu sinyal", "Data keluarga tidak disimpan di HP.");
  return `<div class="legend top" aria-hidden="true"><span class="t-sleep">Tidur</span><span class="t-breast">Minum</span><span class="t-diaper">Popok</span></div>
    <section class="days">${h.days.map((d) => `<button class="card day" data-act="open-day" data-date="${d.date}">
      <b>${dayName(d.date, h.today)}</b>${d.marks.length ? ribbon(d.date === h.today ? [...d.marks, ...sleepingNow()] : d.marks, d.start, { current: d.date === h.today ? now() : null }) + totalsLine(d.totals) : "<small>Tidak ada catatan</small>"}</button>`).join("")}</section>
    <button class="btn wide" data-act="more-days" ${h.busy ? "disabled" : ""}>${h.busy ? "Memuat…" : "Tampilkan 14 hari sebelumnya"}</button>`;
}

// --- Kesehatan ---

export function health() {
  const head = `<header class="page"><h1>Kesehatan</h1>${segments("health-tab", S.healthTab, [["med", "Obat"], ["grow", "Tumbuh"], ["vaccine", "Vaksin"], ["visit", "Kontrol"]])}</header>`;
  const body = S.healthTab === "med" ? meds() : S.healthTab === "grow" ? growth() : S.healthTab === "vaccine" ? vaccines() || needSignal() : visits();
  return `<main>${head}${connection()}${body}</main>`;
}
const needSignal = () => (S.online ? loading(3) : blank("cloud", "Menunggu sinyal", "Bagian ini hanya bisa dibuka saat tersambung."));

function medSchedule(m) {
  if (m.mode === "interval" && m.interval_minutes) return `Tiap ${duration(m.interval_minutes)}`;
  if (m.mode === "fixed_times") return `Jam ${m.times.join(", ")}`;
  return m.frequency || (m.mode === "prn" ? "Bila perlu" : "");
}

function meds() {
  if (!S.meds) return needSignal();
  const silent = S.meds.alarms ? "" : `<p class="notice quiet">${icon("bell-off")}<span><b>Aplikasi ini tidak membunyikan alarm obat.</b> Bila perlu, pasang alarm di HP.</span></p>`;
  const addMed = `<button class="btn main wide" data-act="open-med">${icon("plus")}Tambah obat</button>`;
  if (!S.meds.meds.length) return `${silent}<section class="card">${blank("med", "Belum ada obat", "Isi sendiri dari etiketnya, atau foto labelnya lewat tombol + di bawah.", addMed)}</section>`;
  const today = S.home?.today;
  const live = S.meds.meds.filter((m) => !m.ended);
  const done = S.meds.meds.filter((m) => m.ended);
  const card = (m) => {
    const facts = [m.dose, m.strength, medSchedule(m), m.meal].filter(Boolean).map(esc).join(" · ");
    const btn = (act, label, cls = "") => `<button class="btn ${cls}" data-act="med" data-id="${m.id}" data-op="${act}">${label}</button>`;
    return `<section class="card med"><span class="who ${m.recipient_type === "baby" ? "baby" : ""}">${esc(m.recipient)}</span><h2>${esc(m.name)}</h2>
      <button class="round flat" data-act="open-medmenu" data-id="${m.id}" aria-label="Pilihan untuk ${esc(m.name)}">${icon("more")}</button><p class="facts">${facts}</p>${m.note ? `<p class="facts">${esc(m.note)}</p>` : ""}
      <p class="med-state">${m.last_at ? `<b>Terakhir ${whenLabel(m.last_at, S.tz, today)}</b>dicatat ${esc(m.last_by)}` : "<b>Belum pernah dicatat</b>"}</p>
      ${m.ended ? "" : m.paused ? `<p class="facts">Sedang dijeda.</p><div class="btns"><button class="btn" data-act="med-resume" data-id="${m.id}">${icon("play")}Lanjutkan</button></div>` : `<div class="btns">${btn("taken", `${icon("check")}Sudah diminum`, "main")}${btn("other", "Jam lain")}</div>`}</section>`;
  };
  return silent + addMed + live.map(card).join("") + (done.length ? `<details class="fold"><summary>Sudah selesai (${done.length})</summary>${done.map(card).join("")}</details>` : "") + '<p class="hint">Dosis terlewat? Jangan digandakan. Ikuti etiket atau tanyakan dokter dan apoteker.</p>';
}

function trend(points, unit) {
  const W = 320, H = 120, pad = 22;
  const xs = points.map((p) => Date.parse(p.date));
  const ys = points.map((p) => p.value);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const at = points.map((p, i) => [
    x1 === x0 ? W / 2 : pad + ((xs[i] - x0) / (x1 - x0)) * (W - 2 * pad),
    y1 === y0 ? H / 2 : H - pad - ((ys[i] - y0) / (y1 - y0)) * (H - 2 * pad - 8),
  ]);
  return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${points.map((p) => `${dateShort(p.date)} ${num(p.value, 2)} ${unit}`).join(", ")}">
    <polyline points="${at.map((p) => p.map((n) => n.toFixed(1)).join()).join(" ")}"/>${at.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`).join("")}
    <text x="${pad}" y="${H - 3}">${dateShort(points[0].date)}</text>${points.length > 1 ? `<text x="${W - pad}" y="${H - 3}" text-anchor="end">${dateShort(points.at(-1).date)}</text>` : ""}</svg>`;
}

function growth() {
  const g = S.growth;
  if (!g) return needSignal();
  const series = [["weight_g", "Berat", "kg", (v) => v / 1000], ["length_cm", "Panjang", "cm", (v) => v], ["head_cm", "Lingkar kepala", "cm", (v) => v]];
  const cards = whoCards(S.who) ?? series.map(([key, title, unit, conv]) => {
    const pts = g.measurements.filter((m) => m[key] != null).map((m) => ({ date: m.date, value: conv(m[key]) }));
    if (key === "weight_g" && g.birth_weight_g && g.birth_date && !pts.some((p) => p.date === g.birth_date)) pts.unshift({ date: g.birth_date, value: g.birth_weight_g / 1000 });
    if (!pts.length) return "";
    const last = pts.at(-1);
    return `<section class="card grow"><h2>${title}</h2><p class="big">${num(last.value, 2)} ${unit}</p><small>${dateShort(last.date)}</small>${pts.length > 1 ? trend(pts, unit) : ""}</section>`;
  }).join("");
  const add = `<button class="btn main wide" data-act="open-measure">${icon("plus")}Tambah ukuran</button>`;
  const rows = [...g.measurements].reverse().map((m) => `<button class="row t-diaper" data-act="open-measure" data-id="${m.id}"><span class="dot">${icon("ruler")}</span><span class="row-main"><b>${[m.weight_g && `${num(m.weight_g / 1000, 2)} kg`, m.length_cm && `${num(m.length_cm)} cm`, m.head_cm && `kepala ${num(m.head_cm)} cm`].filter(Boolean).join(" · ")}</b><small>${m.at_birth ? "Saat lahir" : `dicatat ${esc(m.by)}`}</small></span><span class="row-side"><small>${dateShort(m.date)}</small></span></button>`).join("");
  return whoNotes(S.who) + (cards ? add + cards : `<section class="card">${blank("ruler", "Belum ada ukuran", "Catat berat, panjang, atau lingkar kepala setelah menimbang.", add)}</section>`) + (rows ? `<section class="card list"><h2>Semua ukuran</h2>${rows}</section>` : "") +
    whoFoot(S.who);
}

function visits() {
  const g = S.growth;
  if (!g) return needSignal();
  const add = `<button class="btn main wide" data-act="open-visit">${icon("plus")}Tambah jadwal</button>`;
  if (!g.appointments.length) return `<section class="card">${blank("calendar", "Belum ada jadwal kontrol", "Posyandu, imunisasi, atau kontrol ke bidan dan dokter.", add)}</section>`;
  const row = (a) => `<button class="row t-temp" data-act="visit" data-id="${a.id}"><span class="dot">${icon(a.status === "completed" ? "check" : "calendar")}</span>
    <span class="row-main"><b>${esc(a.title)}</b><small>${esc([a.location, a.notes].filter(Boolean).join(" · ")) || "Ketuk untuk melengkapi"}</small></span>
    <span class="row-side"><b>${dayName(a.date, g.today)}</b><small>${esc(a.time || "")}</small></span></button>`;
  const open = g.appointments.filter((a) => a.status !== "completed");
  const list = (title, items) => (items.length ? `<section class="card list"><h2>${title}</h2>${items.map(row).join("")}</section>` : "");
  return add + list("Akan datang", open.filter((a) => a.date >= g.today)) + list("Sudah lewat, belum ditandai", open.filter((a) => a.date < g.today)) + list("Selesai", g.appointments.filter((a) => a.status === "completed").reverse());
}

// --- Lainnya ---

const THEMES = [["auto", "Ikut HP"], ["light", "Terang"], ["dark", "Gelap"], ["night", "Gelap saat malam"]];

export function more(theme) {
  const link = (href, name, title, text) => `<a class="row" href="${href}"><span class="dot">${icon(name)}</span><span class="row-main"><b>${title}</b><small>${text}</small></span>${icon("right")}</a>`;
  const act = (name, ic, title, text) => `<button class="row" data-act="${name}"><span class="dot">${icon(ic)}</span><span class="row-main"><b>${title}</b><small>${text}</small></span>${icon("right")}</button>`;
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  return `<main><header class="page"><h1>Lainnya</h1></header>${connection()}
    <section class="card list">${act("who", "user", S.me ? esc(S.me.name) : "Pilih nama", "Pencatat di HP ini")}${link("#/family", "health", "Keluarga", "Profil bayi, kontak darurat, pengasuh")}</section>
    <section class="card list">${link("#/danger", "alert", "Tanda bahaya", "Kapan harus ke IGD, bisa dibuka tanpa sinyal")}</section>
    <section class="card list">${link("#/ask", "chat", "Asisten", "Tanya, catat lewat cerita, baca foto")}${link("#/photos", "photo", "Album", "Foto dan video asli di Google Drive")}${link("#/stock", "pump", "Stok ASI perah", "Isi, umur, dan tempat tiap wadah")}
      ${link("#/summary", "note", "Ringkasan untuk dokter", "7 hari terakhir, bisa dibagikan sebagai PDF")}${act("export", "file", "Unduh data", "30 hari terakhir, format CSV")}</section>
    <section class="card list">${link("#/auto", "bolt", "Otomatis", "Tebakan, ringkasan pagi, dan pengingat di aplikasi")}</section>
    <section class="card"><h2>Tampilan</h2><div class="chips">${THEMES.map(([k, label]) => `<button class="chip" aria-pressed="${k === theme}" data-act="theme" data-value="${k}">${label}</button>`).join("")}</div></section>
    ${standalone ? "" : `<section class="card"><h2>Pasang di layar utama</h2>${S.install ? `<button class="btn main" data-act="install">${icon("phone")}Pasang aplikasi</button>` : "<p>iPhone: buka di Safari, ketuk Bagikan, lalu <b>Tambah ke Layar Utama</b>. Android: menu browser, lalu <b>Instal aplikasi</b>.</p>"}</section>`}
    <section class="card list">${act("open-pin", "key", "Ganti PIN", "Perlu PIN lama")}${act("logout", "phone", "Keluar dari HP ini", "Data di HP ini dihapus")}${act("revoke", "alert", "Keluarkan semua HP", "Bila ada HP yang hilang")}</section>
    ${persistent ? "" : '<p class="hint">Browser ini tidak mengizinkan penyimpanan. Catatan tanpa sinyal akan hilang bila aplikasi ditutup.</p>'}</main>`;
}

const back = (title, to = "more") => `<header class="page back"><a class="round" href="#/${to}" aria-label="Kembali">${icon("left")}</a><h1>${title}</h1></header>`;

export const summary = () => reportPage(back("Ringkasan untuk dokter") + connection()) || `<main>${back("Ringkasan untuk dokter")}${connection()}${needSignal()}</main>`;
export const timer = timerPage;
export const stock = () => (S.stock || S.online ? stockPage(back("Stok ASI perah", "home") + connection()) : `<main>${back("Stok ASI perah", "home")}${connection()}${needSignal()}</main>`);
export const auto = () => autoPage(back("Otomatis") + connection());

export function family() {
  const f = S.family;
  const head = `${back("Keluarga")}${connection()}`;
  if (!f) return `<main>${head}${S.online ? loading(4) : blank("cloud", "Menunggu sinyal", "Data keluarga hanya bisa diubah saat tersambung.")}</main>`;
  const b = f.baby;
  const facts = [
    ["Lahir", b.birth_date ? `${dateLong(b.birth_date)} ${b.birth_date.slice(0, 4)}${b.birth_time ? `, ${b.birth_time}` : ""}` : "Belum diisi"], ["Jenis kelamin", { F: "Perempuan", M: "Laki-laki" }[b.sex] || "Belum diisi"],
    ["Saat lahir", [b.weight_g && `${num(b.weight_g / 1000, 2)} kg`, b.length_cm && `${num(b.length_cm)} cm`].filter(Boolean).join(", ") || "Belum diisi"], ...(b.preterm ? [["Prematur", b.weeks ? `${b.weeks} minggu` : "Ya"]] : []),
  ];
  const person = (c) => `<button class="row" data-act="open-person" data-id="${c.id}" ${f.is_owner || c.id === S.me?.id ? "" : "disabled"}><span class="dot">${icon("user")}</span><span class="row-main"><b>${esc(c.name)}${c.id === S.me?.id ? " (Anda)" : ""}</b><small>${[c.owner ? "Pemilik" : "", c.active ? "" : "Tidak aktif", c.telegram ? "Aplikasi dan Telegram" : "Aplikasi saja"].filter(Boolean).join(" · ")}</small></span>${f.is_owner || c.id === S.me?.id ? icon("edit") : ""}</button>`;
  return `<main>${head}<section class="card"><h2>${esc(b.name)}</h2><dl class="facts-list">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl><button class="btn wide" data-act="open-baby">${icon("edit")}Ubah profil bayi</button></section>
    <section class="card"><h2>Kontak darurat</h2>${f.contacts ? `<p class="pre">${esc(f.contacts)}</p>` : "<p>Belum diisi. Tulis nomor IGD terdekat dan bidan, supaya tampil di setiap kartu bahaya.</p>"}<button class="btn wide ${f.contacts ? "" : "main"}" data-act="open-contacts">${icon("edit")}${f.contacts ? "Ubah kontak" : "Isi kontak"}</button></section>
    <section class="card list"><h2>Pengasuh</h2>${f.caregivers.map(person).join("")}</section>
    ${f.is_owner ? `<button class="btn main wide" data-act="open-person">${icon("plus")}Tambah pengasuh</button>` : '<p class="hint">Hanya pemilik yang bisa menambah atau menonaktifkan pengasuh.</p>'}</main>`;
}

export function medlog() {
  const h = S.medlog;
  if (!h?.med) return `<main>${back("Riwayat minum", "health")}${connection()}${needSignal()}</main>`;
  return `<main>${back("Riwayat minum", "health")}${connection()}<section class="card"><span class="who ${h.med.recipient_type === "baby" ? "baby" : ""}">${esc(h.med.recipient)}</span><h2>${esc(h.med.name)}</h2><p class="facts">${esc([h.med.dose, h.med.strength].filter(Boolean).join(" · "))}</p></section>
    ${h.events.length ? `<section class="card list">${h.events.map((e) => `<button class="row t-med" data-act="event" data-id="${e.id}"><span class="dot">${icon("check")}</span><span class="row-main"><b>${doseLabel(e)}</b><small>dicatat ${esc(e.by)}</small></span>${icon("edit")}</button>`).join("")}</section>` : `<section class="card">${blank("med", "Belum pernah dicatat", "Tekan Sudah diminum di halaman Obat.")}</section>`}</main>`;
}

/** Teks tersimpan di HP, jadi halaman ini tetap ada tanpa sinyal. */
export function danger() {
  const [[, first], ...rest] = T.emergency;
  return `<main>${back("Tanda bahaya")}<section class="card danger-page"><p class="first">${esc(first)}</p>${helpBox([T.callHelp, contactsLine(S.contacts)])}</section>
    <section class="card"><dl>${rest.map(([name, text]) => `<dt>${esc(name)}</dt><dd>${esc(text)}</dd>`).join("")}</dl>${sources(T.emergencySources)}</section>
    <p class="hint">Aplikasi ini hanya pencatat, bukan pengganti Buku KIA atau pemeriksaan bidan dan dokter.</p></main>`;
}

const size = (n) => (n > 1048576 ? `${num(n / 1048576)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function uploadRows() {
  const list = uploads.list();
  if (!list.length) return "";
  return `<section class="card list"><h2>Sedang dikirim</h2>${list.map((u) => {
    const pct = Math.floor((u.sent / u.file.size) * 100);
    const status = u.state === "failed" ? esc(u.error) : u.state === "sending" ? `${pct}% dari ${size(u.file.size)}` : `Menunggu sinyal, ${pct}% terkirim`;
    return `<div class="row t-photo"><span class="dot">${icon("cloud")}</span><span class="row-main"><b>${esc(u.meta.title || u.file.name || "Foto")}</b><small>${status}</small><progress max="100" value="${pct}"></progress></span>
      <span class="row-side">${u.state === "failed" ? `<button class="link" data-act="upload-retry" data-id="${u.id}">Coba lagi</button>` : ""}<button class="link" data-act="upload-drop" data-id="${u.id}">Batal</button></span></div>`;
  }).join("")}</section>`;
}

const tileFor = (m) => `<button class="photo-tile" data-act="memory" data-id="${m.id}" aria-label="${esc(m.title || m.category_label)}, ${dateShort(m.date)}">
  ${m.thumb ? `<img src="/api/memories/${m.id}/thumb" alt="" loading="lazy" data-instead="${m.video ? "play" : "photo"}">` : `<span>${icon(m.video ? "play" : m.body ? "note" : "photo")}</span>`}${m.thumb && m.video ? `<i class="is-video">${icon("play")}</i>` : ""}<small>${esc(m.title || m.category_label)}</small></button>`;

export function photos() {
  const a = S.album;
  const search = `<form class="searchbar" data-form="search" role="search"><input name="q" type="search" value="${esc(S.albumQuery)}" placeholder="Cari foto" aria-label="Cari di album"><button class="btn">Cari</button></form>`;
  if (!a) return `<main>${back("Album")}${connection()}${search}${uploadRows()}${needSignal()}</main>`;
  const add = a.configured
    ? `<div class="btns"><label class="btn main pickbtn">${icon("plus")}Tambah foto atau video<input type="file" accept="image/*,image/heic,image/heif,video/*" multiple data-pick="album"></label><a class="btn" href="#/recap">${icon("note")}Rekap bulan</a></div>`
    : `<section class="card">${blank("cloud", "Arsip Drive belum disambungkan", "Pemilik perlu menyambungkan Google Drive khusus arsip sekali saja. Foto yang dipilih tetap menunggu di HP ini.")}</section><a class="btn" href="#/recap">${icon("note")}Rekap bulan</a>`;
  const groups = new Map();
  for (const m of a.items) {
    const key = m.age_months == null ? m.date.slice(0, 7) : `Umur ${m.age_months} bulan`;
    groups.set(key, [...(groups.get(key) || []), m]);
  }
  const found = S.albumQuery ? `<p class="hint">${a.total} hasil untuk "${esc(S.albumQuery)}" <button class="link" data-act="album-clear">Tampilkan semua</button></p>` : "";
  const then = a.on_this_day.length ? `<section class="card"><h2>Tanggal ini, bulan lalu</h2><div class="photo-grid">${a.on_this_day.map(tileFor).join("")}</div></section>` : "";
  const all = a.items.length
    ? [...groups].map(([name, list]) => `<section class="card"><h2>${esc(name)}</h2><div class="photo-grid">${list.map(tileFor).join("")}</div></section>`).join("")
    : `<section class="card">${S.albumQuery ? blank("photo", "Tidak ketemu", "Coba kata lain, misalnya nama kegiatan atau tempatnya.") : blank("photo", "Album masih kosong", "Foto dan video asli akan tersimpan di Google Drive keluarga.")}</section>`;
  return `<main>${back("Album")}${connection()}${search}${add}${uploadRows()}${found}${then}${all}${a.more ? '<button class="btn wide" data-act="album-more">Tampilkan lagi</button>' : ""}</main>`;
}

export function recap() {
  const r = S.recap;
  if (!r || r.text === undefined) return `<main>${back("Rekap bulan", "photos")}${connection()}${needSignal()}</main>`;
  const [y, m] = r.month.split("-").map(Number);
  const name = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  const last = r.month >= (S.home?.today || r.month).slice(0, 7);
  return `<main>${back("Rekap bulan", "photos")}${connection()}
    <div class="daybar"><button class="round" data-act="recap-month" data-step="-1" aria-label="Bulan sebelumnya">${icon("left")}</button><div><b>${name}</b><small>${r.approved_by && !r.dirty ? `Disetujui ${esc(r.approved_by)}` : "Rancangan, belum disimpan"}</small></div>
      <button class="round" data-act="recap-month" data-step="1" aria-label="Bulan berikutnya" ${last ? "disabled" : ""}>${icon("right")}</button></div>
    <form class="card" data-form="recap"><label for="recap-text">Baca dan ubah seperlunya</label><textarea id="recap-text" name="text" rows="14" maxlength="6000">${esc(r.text)}</textarea>
      <button class="btn main wide">Setujui dan simpan</button></form></main>`;
}

export function ask() {
  const presets = [["today", "Ringkasan hari ini"], ["pattern", "Pola 7 hari"], ["doctor", "Pertanyaan untuk dokter"]];
  const busy = S.chat.some((m) => m.status === "running");
  return `<main class="ask">${back("Asisten", cameFrom)}${connection()}
    <div class="chips">${presets.map(([k, t]) => `<button class="chip" data-act="ask-preset" data-value="${k}" ${busy ? "disabled" : ""}>${t}</button>`).join("")}</div>
    <div class="talk" aria-live="polite">${S.chat.length ? thread() : `<div class="say">Ceritakan yang baru terjadi, misalnya "asip 60 ml jam 9, ganti popok pipis". Menyusui, botol, pompa, popok, dan tidur langsung tersimpan dan bisa diurungkan. Obat, suhu, dan ukuran selalu menunggu Anda menekan Simpan.</div>`}</div>
    ${S.chat.some((m) => m.status === "done") && !busy ? '<button class="link center" data-act="chat-clear">Hapus obrolan ini</button>' : ""}
    <form class="askbar" data-form="ask"><label class="round attach" aria-label="Lampirkan foto">${icon("photo")}<input type="file" accept="image/*" data-pick="photo"></label><input name="q" aria-label="Pesan untuk asisten" placeholder="Tulis pesan" maxlength="800" autocomplete="off" enterkeyhint="send"><button class="round main" aria-label="Kirim">${icon("send")}</button></form></main>`;
}
