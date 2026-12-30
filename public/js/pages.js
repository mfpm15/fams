// Halaman selain Beranda dan Log. Dimuat setelah layar pertama tampil; berkasnya tetap ada tanpa sinyal.
import { clock, dateLong, dateShort, dayName, duration, num, whenLabel } from "./format.js";
import { autoPage, reportPage, stockPage, timerPage, vaccines, whoCards, whoFoot, whoNotes } from "./care.js";
import { thread } from "./chat.js";
export { custom as look } from "./custom.js";
import { doseLabel } from "./forms.js";
import { T } from "./health-texts.js";
import { icon } from "./icons.js";
import { S, now, persistent, uploads } from "./state.js";
import { contactsLine } from "./temperature.js";
import { agoText, blank, esc, helpBox, segments, sources } from "./ui.js";
import { back, cameFrom, connection, needSignal } from "./views.js";

// --- Kesehatan ---

export function health() {
  const head = `<header class="page"><h1>Kesehatan</h1>${segments("health-tab", S.healthTab, [["med", "Obat"], ["grow", "Tumbuh"], ["vaccine", "Vaksin"], ["visit", "Kontrol"]])}</header>`;
  const body = S.healthTab === "med" ? meds() : S.healthTab === "grow" ? growth() : S.healthTab === "vaccine" ? vaccines() || needSignal() : visits();
  return `<main>${head}${connection()}${body}</main>`;
}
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
  const today = S.today;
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

/** Semua fitur sebagai ikon, dikelompokkan. Tanda bahaya selalu paling atas dan tidak bisa disembunyikan. */
const APPS = [
  ["Catatan", [["#/log?day", "log", "sleep", "Log"], ["#/log?history", "clock", "sleep", "Riwayat"], ["#/photos", "photo", "breast", "Album"], ["#/recap", "note", "breast", "Rekap bulan"]]],
  ["Kesehatan", [["#/health?med", "med", "med", "Obat"], ["#/health?grow", "ruler", "diaper", "Tumbuh"], ["#/health?vaccine", "shield", "temp", "Vaksin"], ["#/health?visit", "calendar", "cry", "Kontrol"]]],
  ["Alat", [["#/stock", "pump", "pump", "Stok ASI"], ["#/ask", "chat", "bottle", "Asisten"], ["#/summary", "note", "med", "Untuk dokter"], ["export", "file", "tummy", "Unduh data"]]],
];

export function more() {
  const app = ([to, ic, color, label]) => {
    const inside = `<i>${icon(ic)}</i>${label}`;
    return to[0] === "#" ? `<a class="t-${color}" href="${to}">${inside}</a>` : `<button class="t-${color}" data-act="${to}">${inside}</button>`;
  };
  const link = (href, name, title, text, cls = "") => `<a class="row ${cls}" href="${href}"><span class="dot">${icon(name)}</span><span class="row-main"><b>${title}</b><small>${text}</small></span>${icon("right")}</a>`;
  const act = (name, ic, title, text) => `<button class="row" data-act="${name}"><span class="dot">${icon(ic)}</span><span class="row-main"><b>${title}</b><small>${text}</small></span>${icon("right")}</button>`;
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  return `<main><header class="page"><h1>Lainnya</h1></header>${connection()}
    <section class="card list sos">${link("#/danger", "alert", "Tanda bahaya", "Kapan harus ke IGD, bisa dibuka tanpa sinyal")}</section>
    <section class="card apps">${APPS.map(([name, list]) => `<h2>${name}</h2><div class="grid">${list.map(app).join("")}</div>`).join("")}</section>
    <section class="card list"><h2>Pengaturan</h2>${link("#/look", "tune", "Atur tampilan", "Susun Beranda, menu bawah, warna, tulisan", "t-sleep")}${link("#/family", "health", "Keluarga", "Profil bayi, kontak darurat, pengasuh")}${link("#/auto", "bolt", "Otomatis", "Tebakan, ringkasan pagi, dan pengingat")}${S.owner ? link("#/status", "cloud", "Kesehatan Zera", "Server, cadangan, dan gangguan terakhir") : ""}</section>
    ${standalone ? "" : `<section class="card"><h2>Pasang di layar utama</h2>${S.install ? `<button class="btn main" data-act="install">${icon("phone")}Pasang aplikasi</button>` : "<p>iPhone: buka di Safari, ketuk Bagikan, lalu <b>Tambah ke Layar Utama</b>. Android: menu browser, lalu <b>Instal aplikasi</b>.</p>"}</section>`}
    <section class="card list"><h2>HP ini</h2>${act("who", "user", S.me ? esc(S.me.name) : "Pilih nama", "Pencatat di HP ini")}${act("open-pin", "key", "Ganti PIN", "Perlu PIN lama")}${act("logout", "phone", "Keluar dari HP ini", "Data di HP ini dihapus")}${act("revoke", "alert", "Keluarkan semua HP", "Bila ada HP yang hilang")}</section>
    ${persistent ? "" : '<p class="hint">Browser ini tidak mengizinkan penyimpanan. Catatan tanpa sinyal akan hilang bila aplikasi ditutup.</p>'}</main>`;
}

export const summary = () => reportPage(back("Ringkasan untuk dokter") + connection()) || `<main>${back("Ringkasan untuk dokter")}${connection()}${needSignal()}</main>`;
export const timer = timerPage;
export const stock = () => stockPage(back("Stok ASI perah", "home") + connection());
export const auto = () => autoPage(back("Otomatis") + connection());

// --- Kesehatan Zera (pemilik) ---

const secs = (s) => `${num(s < 10 ? s : Math.round(s))} detik`;
const at = (ts) => whenLabel(ts, S.tz, S.today || new Date(now() * 1000).toLocaleDateString("en-CA", { timeZone: S.tz }));
const QUIET_WATCH_SEC = 1800; // pemantau jalan tiap 10 menit

export function status() {
  const d = S.status;
  const head = back("Kesehatan Zera") + connection();
  if (!d) return `<main>${head}${needSignal(5)}</main>`;
  const { watch, backup, drive, assistant: ai, troubles: t } = d;
  const old = (ts) => !ts || d.server_now - ts > backup.limit_sec;
  const quiet = !watch.at || d.server_now - watch.at > QUIET_WATCH_SEC;
  // [baik?, ikon, judul, kalimat]; `null` berarti memang tidak dipakai atau belum ada datanya
  const parts = [
    [true, "home", "Server", `Menyala sejak ${at(d.server.since)}`],
    [!quiet, "clock", "Pemantau otomatis", watch.at ? `Terakhir memeriksa ${agoText(watch.at)}${quiet ? ". Seharusnya tiap 10 menit" : ""}` : "Belum pernah jalan"],
    [!old(backup.daily_at), "file", "Cadangan di server", backup.daily_at ? `Terakhir ${at(backup.daily_at)}${old(backup.daily_at) ? ". Seharusnya tiap malam" : ""}` : "Belum ada"],
    [drive.configured ? !old(backup.drive_at) : null, "cloud", "Cadangan di Google Drive", backup.drive_at ? `Terakhir ${at(backup.drive_at)}${old(backup.drive_at) ? ". Seharusnya tiap malam" : ""}` : "Belum ada yang tercatat"],
    [drive.configured ? drive.connected : null, "photo", "Sambungan Google Drive", !drive.configured ? "Belum dipasang" : drive.connected ? "Tersambung" : "Tidak menjawab. Foto baru menunggu di HP"],
    [ai.configured ? !ai.last || ai.last.ok : null, "chat", "Asisten", !ai.configured ? "Belum dipasang" : !ai.last ? "Belum dipakai 7 hari terakhir"
      : `${ai.last.ok ? `Jawaban terakhir ${secs(ai.last.seconds)}` : "Pertanyaan terakhir tidak terjawab"}${ai.usual ? `, biasanya sekitar ${ai.usual} detik` : ""}. ${ai.failed ? `${ai.failed} dari ${ai.count} tidak terjawab dalam 7 hari` : `${ai.count} terjawab dalam 7 hari`}`],
  ];
  const problems = [...new Set([...watch.problems, ...parts.filter((p) => p[0] === false && !watch.problems.length).map((p) => `${p[2]}: ${p[3].replace(/<[^>]+>/g, "")}`)])];
  const row = ([ok, ic, title, text]) => `<div class="row health-row ${ok === false ? "bad" : ""}"><span class="dot">${icon(ic)}</span><span class="row-main"><b>${title}</b><small>${text}</small></span><span class="row-side"><b>${ok === null ? "" : ok ? "Baik" : "Periksa"}</b></span></div>`;
  const count = (x, title, extra = "") => (x.times ? `<div class="row health-row"><span class="dot">${icon("alert")}</span><span class="row-main"><b>${title}</b><small>${x.times} kali${extra}, terakhir ${at(x.last_at)}</small></span></div>` : "");
  const bumps = count(t.phone, "Tampilan di HP tersendat") + count(t.reach, "HP tersambung, tetapi server tidak terjangkau") + count(t.server, "Server gagal menjawab") + count(t.slow, "Menunggu lebih dari 2 detik", `, terlama ${secs(t.slow.worst_ms / 1000)}`);
  return `<main>${head}
    <section class="card verdict ${problems.length ? "bad" : ""}"><span class="dot">${icon(problems.length ? "alert" : "check")}</span><div><h2>${problems.length ? "Ada yang perlu diperiksa" : "Semua berjalan baik"}</h2>${problems.length ? problems.map((p) => `<p>${esc(p)}</p>`).join("") : `<p>Diperiksa ${at(d.server_now)}.</p>`}</div></section>
    <section class="card list">${parts.map(row).join("")}</section>
    <section class="card list"><h2>Gangguan 7 hari terakhir</h2>${bumps || `<p class="none">Tidak ada yang tercatat.</p>`}</section>
    <p class="hint">Hanya pemilik yang bisa membuka halaman ini. Yang dicatat hanya jenis gangguan dan waktunya, bukan isi catatan. Bila server mati total, pesan peringatan di Telegram ikut berhenti.</p></main>`;
}

export function family() {
  const f = S.family;
  const head = `${back("Keluarga")}${connection()}`;
  if (!f) return `<main>${head}${needSignal(4)}</main>`;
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
  const last = r.month >= (S.today || r.month).slice(0, 7);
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
