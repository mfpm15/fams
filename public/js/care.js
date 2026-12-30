// Layar timer, stok ASI, vaksin, grafik WHO, ringkasan dokter, dan sakelar otomatis.
import { clock, dateShort, dayName, num, SIDES, span, stopwatch, toLocalInput, whenLabel } from "./format.js";
import { icon } from "./icons.js";
import { chips, F, field, problem, register, saveBtn, title } from "./sheets.js";
import { now, readJson, S } from "./state.js";
import { blank, esc, timerName } from "./ui.js";
import { needSignal } from "./views.js";

const today = () => toLocalInput(now(), S.tz).slice(0, 10);
const dateYear = (iso) => (iso.slice(0, 4) === today().slice(0, 4) ? dateShort(iso) : `${dateShort(iso)} ${iso.slice(0, 4)}`);

// --- Layar timer besar ---

/** Timer yang dipilih (#/timer?sleep); tanpa pilihan, menyusui didahulukan karena bayi bisa tertidur saat menyusu. */
export const bigTimer = () => {
  const live = (kind) => S.home?.timers.find((t) => t.kind === kind);
  return live(location.hash.split("?")[1]) || live("dbf") || live("sleep") || null;
};

export function timerPage() {
  const t = bigTimer();
  const close = `<a class="round" href="#/home" aria-label="Kembali ke Beranda">${icon("left")}</a>`;
  if (!t && (!S.home || S.home.saved)) return `<main class="focus">${close}<div class="focus-body"><p class="focus-name">${S.online ? "Memuat timer…" : "Menunggu sinyal"}</p>${S.online ? "" : "<p>Timer yang sudah dimulai tetap berjalan di server.</p>"}<a class="btn main" href="#/home">Ke Beranda</a></div></main>`;
  if (!t) return `<main class="focus">${close}<div class="focus-body"><p class="focus-name">Tidak ada timer yang berjalan</p><a class="btn main" href="#/home">Ke Beranda</a></div></main>`;
  const act = (op, label, name, cls = "") => `<button class="btn ${cls === "small" ? "" : "big"} ${cls}" data-act="timer" data-kind="${t.kind}" data-op="${op}">${icon(name)}${label}</button>`;
  const paused = t.state === "paused";
  return `<main class="focus">${close}<div class="focus-body"><p class="focus-name">${timerName(t.kind)}${t.kind === "dbf" ? `, sisi ${SIDES[t.side]}` : ""}</p>
    <p class="focus-time ${paused ? "paused" : ""}"><span data-tick="${t.state === "running" ? now() - t.elapsed : ""}" role="timer">${stopwatch(t.elapsed)}</span></p>
    <p>${paused ? "Dijeda" : `Mulai ${clock(t.started_at, S.tz)}`} · ${esc(t.by)}</p></div>
    <div class="focus-acts">${t.kind === "dbf" ? act("switch", `Ganti ke ${t.side === "left" ? "kanan" : "kiri"}`, "swap", "side") : ""}
      <div class="pair">${paused ? act("resume", "Lanjut", "play") : act("pause", "Jeda", "pause")}${act("finish", "Selesai", "check", "main")}</div>
      ${t.kind === "sleep" ? act("unknown", "Lupa jam selesai", "clock", "small") : ""}<p class="hint">${S.awake ? "Layar tetap menyala selama halaman ini terbuka." : "Layar bisa mati sendiri. Timernya tetap berjalan."}</p></div></main>`;
}

// --- Stok ASI perah ---

const PLACE = { ruang: "Suhu ruang", kulkas: "Kulkas", freezer: "Freezer" };
const day = () => S.today || S.home?.today || today();
const pumped = (i) => whenLabel(i.at, S.tz, day());
/** Batas yang masih jauh disebut dengan tahunnya, tanpa jam. */
const until = (ts) => {
  if (Math.abs(ts - now()) < 14 * 86400) return whenLabel(ts, S.tz, day());
  const iso = toLocalInput(ts, S.tz).slice(0, 10);
  return `${dateShort(iso)} ${iso.slice(0, 4)}`;
};
const isOver = (i, at = now()) => i.use_by != null && at > i.use_by;
/** Hanya sampai kapan atau lewat batas; aplikasi tidak pernah menyebut suatu wadah aman. */
const limitLine = (i, at) =>
  i.use_by == null ? "<small>Batas: pilih jenis freezer dulu</small>"
    : isOver(i, at) ? `<em class="tag over">${icon("alert")}lewat batas sejak ${until(i.use_by)}</em>` : `<small>sampai <b>${until(i.use_by)}</b></small>`;

/** Satu wadah. Yang tertua hanya ditandai supaya dicek, tidak pernah dianjurkan. */
const box = (i, oldest, act, attrs = "", at = now()) => `<button class="row t-pump box ${isOver(i, at) ? "past" : ""}" data-act="${act}" data-id="${i.id}" data-key="wadah-${i.id}" ${attrs}><span class="dot">${icon("bottle")}</span>
  <span class="row-main"><b>${num(i.left)} ml${i.left < i.ml ? ` dari ${num(i.ml)}` : ""}</b></span><span class="row-side"><b>${PLACE[i.place]}</b></span>
  <span class="box-foot"><small class="full">Diperah ${pumped(i)}, umur ${span(i.at, now())}</small>${limitLine(i, at)}${i.warmed_at ? "<small>Sudah dihangatkan</small>" : i.frozen ? `<small>Pernah beku${i.thawed_at ? ", sudah cair" : ""}</small>` : ""}${oldest && !isOver(i, at) ? '<em class="tag">paling lama, cek tanggalnya</em>' : ""}</span></button>`;

/** Berapa ml dari tiap wadah, menurut urutan pengguna mengetuknya. */
export function picks() {
  let need = F.need;
  return F.picked.flatMap((id) => {
    const i = F.items.find((x) => x.id === id);
    if (!i) return [];
    const ml = Math.round(Math.min(need, i.left) * 10) / 10;
    need = Math.round((need - ml) * 10) / 10;
    return ml > 0 ? [{ i, ml }] : [];
  });
}

/** Kalimat CONAN; "Tanda bahaya" di dalamnya membuka halamannya. */
const drunkText = (text) => `<p class="med-state late">${esc(text).replace("Tanda bahaya", '<a class="link" href="#/danger">Tanda bahaya</a>')}</p>`;

const freezerPick = (chosen) => Object.entries(S.stock.limits.freezers).map(([k, l]) => `<button class="btn wide left" data-act="freezer" data-value="${k}" ${chosen ? `aria-pressed="${k === chosen}"` : ""}>${l}</button>`).join("");
const amount = (r) => {
  const n = r.own ?? r.usual;
  return n == null ? "belum dipilih" : r.key === "freezer" && r.own == null && n >= 180 ? "sekitar 6 bulan" : r.key === "freezer" && r.own == null && n === 14 ? "2 minggu" : `${num(n)}\u00a0${r.unit}`;
};

export function stockPage(head) {
  const s = S.stock;
  if (!s) return `<main>${head}${needSignal()}</main>`;
  const add = `<button class="btn main wide" data-act="open-stock">${icon("plus")}Tambah wadah</button>`;
  const { limits } = s;
  const own = limits.rules.some((r) => r.own != null);
  const asks = limits.freezer || limits.rules.find((r) => r.key === "freezer").own != null ? ""
    : `<section class="card"><h2>Freezer Anda yang mana?</h2><p>Lama simpannya berbeda. Ditanyakan sekali saja, bisa diganti kapan saja.</p>${freezerPick()}</section>`;
  const small = s.small_baby ? `<p class="notice">${icon("alert")}<span>${esc(s.small_baby)}</span></p>` : "";
  const total = s.items.reduce((n, i) => n + i.left, 0);
  const past = s.items.filter((i) => isOver(i)).length;
  const list = s.items.length
    ? `<section class="card sum t-pump"><p class="big">${num(total)} ml</p><p>${s.items.length} wadah, diurutkan dari yang paling lama diperah${past ? `. <b class="over">${past} lewat batas</b>` : ""}</p>${add}</section>${asks}${small}
      <section class="card list">${s.items.map((i, n) => box(i, n === 0 && s.items.length > 1, "stock-item")).join("")}</section><p class="notice quiet">${icon("bottle")}<span>${esc(s.leftover)}</span></p>`
    : `<section class="card">${blank("pump", "Stok kosong", "Saat mencatat pompa, pilih tempat menyimpannya. Atau tambahkan wadah yang sudah ada.", add)}</section>${asks}${small}`;
  return `<main>${head}${list}
    <section class="card"><h2>Batas simpan</h2><dl class="facts-list">${limits.rules.map((r) => `<div><dt>${esc(r.name)}${r.own != null ? '<small class="from">dari bidan atau dokter</small>' : ""}</dt><dd>${amount(r)}</dd></div>`).join("")}</dl><p class="condition">${esc(s.condition)}</p>
      ${own ? `<p class="hint in">Angka sendiri dari ${esc(limits.by)}, ${dateShort(limits.on)}.</p>` : ""}<button class="btn wide" data-act="open-limits">${icon("edit")}${own ? "Ubah angkanya" : "Isi angka dari bidan"}</button>
      <details class="sources" data-keep="batas"><summary>Dasar batas simpan</summary><p>${esc(s.note)}</p><ul>${s.sources.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a></li>`).join("")}</ul></details></section></main>`;
}

// --- Vaksin ---

export function vaccines() {
  const v = S.vaccines;
  if (!v) return null;
  if (!v.birth_date) return `<section class="card">${blank("calendar", "Isi tanggal lahir dulu", "Jadwal imunisasi mengikuti usia bayi sejak lahir.", '<button class="btn main" data-act="open-baby">Isi profil bayi</button>')}</section>`;
  const row = (d, sub) => `<button class="row ${d.state === "given" ? "t-diaper" : d.state === "ask" ? "t-temp" : ""}" data-act="vaccine" data-id="${d.id}"><span class="dot">${icon(d.state === "given" ? "check" : "calendar")}</span>
    <span class="row-main"><b>${esc(d.name)}</b><small>${sub}</small></span><span class="row-side">${d.state === "ask" ? "<small>Belum tercatat</small>" : ""}</span></button>`;
  const of = (state) => v.doses.filter((d) => d.state === state);
  const list = (name, items, sub) => (items.length ? `<section class="card list"><h2>${name}</h2>${items.map((d) => row(d, sub(d))).join("")}</section>` : "");
  // Yang belum waktunya dikelompokkan per usia; kelompok terdekat terbuka
  const byAge = new Map();
  for (const d of of("later")) byAge.set(d.age, [...(byAge.get(d.age) || []), d]);
  const ages = [...byAge];
  const later = ages.length ? `<h2 class="part">Berikutnya</h2>${ages.map(([a, items], n) => `<details class="card group" data-keep="usia-${esc(a)}" ${n ? "" : "open"}><summary><span><b>Usia ${esc(a)}</b><small>${items.length} vaksin${items[0].about ? `, sekitar ${dateYear(items[0].about)}` : ""}</small></span>${icon("right")}</summary>
      ${items.map((d) => row(d, "Ketuk bila sudah diberikan")).join("")}</details>`).join("")}<p class="hint">${esc(v.estimate)}</p>` : "";
  const next = of("ask")[0] || ages[0]?.[1][0];
  const visit = v.visits.length
    ? `<section class="card list"><h2>Jadwal imunisasi</h2>${v.visits.map((a) => `<button class="row t-temp" data-act="to-visits"><span class="dot">${icon("calendar")}</span><span class="row-main"><b>${esc(a.title)}</b><small>${esc(a.location) || "Buka di Kontrol"}</small></span><span class="row-side"><b>${dayName(a.date, v.today)}</b><small>${esc(a.time)}</small></span></button>`).join("")}</section>`
    : next ? `<button class="btn wide" data-act="plan-vaccine" data-value="${next.about && next.about > v.today ? next.about : ""}">${icon("calendar")}Buat jadwal imunisasi</button>` : "";
  return `<p class="notice quiet">${icon("calendar")}<span>${esc(v.top)}</span></p>${v.ask_name ? `<p class="notice">${icon("alert")}<span>${esc(v.ask_name)}</span></p>` : ""}${list("Sudah waktunya ditanyakan", of("ask"), (d) => `Usia ${esc(d.age)}`)}${visit}${later}
    ${list("Sudah diberikan", of("given"), (d) => esc([dateYear(d.given_on), d.place].filter(Boolean).join(" · ")))}
    <section class="card"><p>${esc(v.fever)}</p></section>
    <p class="hint">${esc(v.source)} <a class="link" href="${esc(v.source_url)}" target="_blank" rel="noopener noreferrer">Buka aturannya</a> <a class="link" href="${esc(v.idai_url)}" target="_blank" rel="noopener noreferrer">${esc(v.idai)}</a></p>`;
}

// --- Grafik WHO ---

function chart(s) {
  const W = 340, H = 210, L = 30, R = 30, T = 10, B = 24;
  const all = [...Object.values(s.curve.lines).flat(), ...s.points.map((p) => p.value)];
  // Garis bantu di angka bulat
  const span = Math.max(...all) - Math.min(...all) || 1;
  const step = [0.5, 1, 2, 5, 10, 20].find((n) => span / n <= 5) || 50;
  const [lo, hi] = [Math.floor(Math.min(...all) / step) * step, Math.ceil(Math.max(...all) / step) * step];
  const end = s.curve.days.at(-1);
  const x = (d) => L + (d / end) * (W - L - R);
  const y = (v) => H - B - ((v - lo) / (hi - lo || 1)) * (H - T - B);
  const path = (pts) => pts.map(([a, b]) => `${x(a).toFixed(1)},${y(b).toFixed(1)}`).join(" ");
  const marks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + step * i);
  const ages = end <= 120 ? [0, 28, 56, 84, 112].filter((d) => d <= end).map((d) => [d, `${d / 7} mgg`]) : Array.from({ length: 9 }, (_, i) => i * 3).map((m) => [Math.round(m * 30.4375), `${m} bln`]).filter(([d]) => d <= end);
  return `<svg class="who-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(s.title)}. ${s.points.map((p) => `${dateShort(p.date)}: ${num(p.value, 2)} ${s.unit}, persentil ${p.percentile}`).join(". ")}">
    ${marks.map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${L - 4}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${num(v)}</text>`).join("")}
    ${ages.map(([d, l]) => `<text x="${x(d).toFixed(1)}" y="${H - 7}" text-anchor="${d ? "middle" : "start"}">${l}</text>`).join("")}
    ${Object.entries(s.curve.lines).map(([p, v]) => `<polyline class="curve ${p === "50" ? "mid" : ""}" points="${path(v.map((n, i) => [s.curve.days[i], n]))}"/><text x="${W - R + 4}" y="${(y(v.at(-1)) + 3.5).toFixed(1)}">P${p}</text>`).join("")}
    <polyline class="own" points="${path(s.points.map((p) => [p.day, p.value]))}"/>${s.points.map((p) => `<circle cx="${x(p.day).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="4"/>`).join("")}</svg>`;
}

/** Kartu pertumbuhan; null bila persentil belum boleh tampil sehingga grafik angka biasa yang dipakai. */
export function whoCards(w) {
  if (!w || w.gate) return null;
  return w.series.map((s) => {
    const p = s.points.at(-1);
    return `<section class="card grow"><h2>${esc(s.title)}</h2><p class="big">${num(p.value, 2)} ${s.unit}</p><small>Persentil ${p.percentile} · ${dateShort(p.date)}</small>${chart(s)}</section>`;
  }).join("") + (w.for_length ? `<section class="card grow"><h2>${esc(w.for_length.title)}</h2><p class="big">Persentil ${w.for_length.percentile}</p><small>${dateShort(w.for_length.date)}</small><details class="sources"><summary>Cara membacanya</summary><p>${esc(w.for_length.explain)}</p></details></section>` : "");
}

export function whoNotes(w) {
  if (!w) return "";
  const fix = { sex: "Isi jenis kelamin", weeks: "Isi usia kehamilan", birth: "Isi tanggal lahir" }[w.gate];
  return `${w.notes.map((n) => `<p class="notice">${icon("alert")}<span>${esc(n)}</span></p>`).join("")}${
    w.gate_text ? `<section class="card"><p>${esc(w.gate_text)}</p>${fix ? `<button class="btn wide" data-act="open-baby">${fix}</button>` : ""}</section>` : ""}`;
}
export const whoFoot = (w) =>
  w ? `<section class="card"><p><b>${esc(w.always)}</b></p>${w.explain ? `<details class="sources"><summary>Cara membaca persentil</summary><p>${esc(w.explain)}</p><p>${esc(w.edge_meaning)}</p></details>` : ""}</section>
    <p class="hint">${esc(w.source)} <a class="link" href="${esc(w.source_url)}" target="_blank" rel="noopener noreferrer">Buka situs WHO</a></p>` : "";

// --- Ringkasan dokter ---

export function reportPage(head) {
  const r = S.report;
  if (!r) return null;
  const list = (b) => `<section class="card"><h2>${esc(b.title)}</h2>${b.items.length ? `<ul class="plain">${b.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : `<p class="hint in">${esc(b.empty)}</p>`}</section>`;
  const cell = (c) => {
    const [first, ...more] = String(c).split(", ");
    return `${esc(first)}${more.length ? `<small>${esc(more.join(", "))}</small>` : ""}`;
  };
  const line = (row, n) => (row.slice(1).every((c, i) => (i ? !c : /^tidak ada/.test(c))) ? `<th scope="row">${cell(row[0])}</th><td colspan="${n - 1}" class="none">${esc(row[1])}</td>` : row.map((c, i) => (i ? `<td>${cell(c)}</td>` : `<th scope="row">${cell(c)}</th>`)).join(""));
  const table = (t) => `<section class="card"><h2>${esc(t.title)}</h2>${t.rows.length ? `<div class="scroll" tabindex="0" role="region" aria-label="${esc(t.title)}"><table><thead><tr>${t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((row) => `<tr>${line(row, t.head.length)}</tr>`).join("")}</tbody></table></div>` : `<p class="hint in">${esc(t.empty)}</p>`}</section>`;
  const [asks, ...others] = r.lists;
  return `<main class="print">${head}<div class="btns no-print"><button class="btn main" data-act="report-pdf">${icon("file")}Bagikan PDF</button><button class="btn" data-act="print">Cetak</button></div>
    <section class="card"><h2 class="report-name">${esc(r.name)}</h2><p>${esc(r.title)}${r.visit ? ` untuk ${esc(r.visit)}` : ""}</p><p class="hint in">${esc(r.made)}</p><dl class="facts-list">${r.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>
    ${list(asks)}${r.tables.map(table).join("")}${others.map(list).join("")}<p class="hint">${esc(r.footer)}</p></main>`;
}

// --- Otomatis ---

const AUTO = [
  ["suggest", "Tebakan berikutnya", "Tombol sekali ketuk di kartu Beranda, dari kebiasaan tiga hari terakhir"],
  ["morning", "Ringkasan pagi", "Yang tercatat semalam dan kemarin, pukul 05.00 sampai 11.00"],
  ["timers", "Timer yang terlupa", "Kartu di Beranda bila timer berjalan sangat lama"],
  ["visit", "Persiapan kontrol", "Ringkasan dokter muncul sehari sebelum jadwal"],
  ["vaccines", "Imunisasi", "Pengingat menanyakan vaksin yang belum tercatat"],
  ["recap", "Rekap bulanan", "Rancangan rekap di awal bulan, disimpan setelah Anda baca"],
  ["stock", "Stok ASI", "Setelah botol ASIP tercatat, aplikasi menanyakan wadahnya. Stok baru berkurang setelah Anda memastikan"],
  ["photo_titles", "Judul foto momen dari AI", "Salinan kecil foto momen dikirim ke AI Claude setelah masuk Album. Foto popok dan kulit tidak pernah"],
];

export function autoPage(head) {
  const a = S.home?.auto;
  const row = (id, on, name, text, act) => `<button class="row toggle" role="switch" aria-checked="${on}" data-act="${act}" data-id="${id}"><span class="row-main"><b>${name}</b><small>${text}</small></span><i class="switch" aria-hidden="true"></i></button>`;
  return `<main>${head}${a ? `<section class="card list">${AUTO.map(([k, n, t]) => row(k, a[k], n, t, "auto-toggle")).join("")}</section>` : ""}
    <section class="card list">${row("keep", readJson("fams.keep", true), "Simpan ringkasan terakhir di HP ini", "Terakhir menyusu, botol, dan jumlah hari ini tetap terlihat tanpa sinyal. Dihapus saat keluar", "keep-toggle")}</section>
    <p class="hint">Semua bekerja di dalam aplikasi. Tidak ada pesan Telegram baru.</p></main>`;
}

// --- Lembar ---

register({
  stockform: () => `${title("Tambah wadah ASI", "pump")}${field("s_ml", "Isi (ml)", 'inputmode="decimal" placeholder="80"')}${field("s_at", "Waktu diperah", `type="datetime-local" max="${toLocalInput(now(), S.tz)}"`)}
    <h3>Disimpan di</h3>${chips("s_place", Object.entries(PLACE))}${saveBtn("Masukkan ke stok", "form-save")}`,
  stockitem: () => {
    const i = F.item;
    const over = isOver(i);
    const warm = i.warmed_at || (i.place === "ruang" && i.placed_at !== i.at);
    const to = Object.entries(PLACE).filter(([k]) => k !== i.place && !(k === "freezer" && (i.frozen || warm)));
    const mark = (act, label) => `<button class="btn wide" data-act="stock-mark" data-value="${act}">${label}</button>`;
    return `${title(`${num(i.left)} ml`, "pump")}<p>Diperah ${pumped(i)} oleh ${esc(i.by)}, umur ${span(i.at, now())}. Di ${PLACE[i.place].toLowerCase()}${i.placed_at !== i.at ? ` sejak ${whenLabel(i.placed_at, S.tz, day())}` : ""}${i.frozen ? ", pernah beku" : ""}.</p>
      <p class="med-state ${over ? "late" : ""}"><b>${i.use_by == null ? "Batas belum bisa ditampilkan" : over ? `Lewat batas sejak ${until(i.use_by)}` : `Sampai ${until(i.use_by)}`}</b>${i.use_by == null ? "Pilih jenis freezer di halaman Stok ASI." : `Dihitung ${esc(i.why)}.${over ? " Jangan diberikan ke bayi." : ""}`}</p>
      ${over ? `<button class="btn main wide" data-act="stock-discard">${icon("trash")}Catat dibuang</button>` : `
      ${i.frozen && !i.thawed_at ? mark("thawed", "Sudah cair seluruhnya") : ""}${i.place !== "freezer" && !i.warmed_at ? mark("warmed", "Sudah dihangatkan") : ""}
      <h3>Pindahkan ke</h3><div class="btns">${to.map(([k, l]) => `<button class="btn" data-act="stock-move" data-value="${k}">${l}</button>`).join("")}</div>`}
      ${field("s_moved", over ? "Sebenarnya dipindah lebih awal? Isi jamnya" : "Jam kejadiannya (kosong = sekarang)", `type="datetime-local" min="${toLocalInput(i.placed_at, S.tz)}" max="${toLocalInput(now(), S.tz)}"`)}
      ${over ? `<div class="btns">${to.map(([k, l]) => `<button class="btn" data-act="stock-move" data-value="${k}">Pindah ke ${l.toLowerCase()}</button>`).join("")}</div>` : ""}
      ${problem()}${over ? "" : `<button class="btn danger wide" data-act="stock-discard">${icon("trash")}Catat dibuang</button>`}<p class="hint">Untuk ASI yang dibuang atau diberikan ke tempat lain. Yang diminum bayi dicatat lewat Botol.</p>`;
  },
  limits: () => {
    const l = S.stock.limits;
    const rule = (r) => field(`b_${r.key}`, `${r.name} (${r.unit})`, `inputmode="decimal" placeholder="${r.usual ?? "belum dipilih"}" data-redraw`);
    const longer = l.rules.filter((r) => Number(String(F[`b_${r.key}`]).replace(",", ".")) > (r.usual ?? Infinity));
    return `${title("Batas simpan ASI", "pump")}<h3>Jenis freezer</h3>${freezerPick(l.freezer || "-")}
      <h3>Angka dari bidan atau dokter</h3><p>Isi hanya yang berbeda. Yang kosong mengikuti angka bawaan.</p>
      <div class="pair">${l.rules.slice(0, 2).map(rule).join("")}</div>${l.rules.slice(2).map(rule).join("")}
      ${longer.length ? `<p class="med-state late"><b>Lebih lama dari angka bawaan</b>${longer.map((r) => r.name).join(", ")}. Pastikan sama dengan yang dikatakan bidan atau dokter.</p>` : ""}
      ${field("b_by", "Nama bidan atau dokter", 'maxlength="60" autocomplete="off"')}${field("b_on", "Tanggal diberikan", `type="date" max="${today()}"`)}
      <div class="end-bar">${saveBtn("Simpan", "form-save")}</div>${l.by ? '<button class="btn danger wide" data-act="limits-usual">Hapus, pakai angka bawaan</button>' : ""}`;
  },
  stockuse: () => {
    const chosen = picks();
    const total = chosen.reduce((n, p) => n + p.ml, 0);
    const had = F.items.some((i) => i.taken);
    const over = Math.round((F.items.reduce((n, i) => n + i.taken, 0) - F.bottle) * 10) / 10;
    const bad = F.items.find((i) => i.id === F.past);
    if (bad) {
      return `${title("Wadah ini lewat batas", "alert", "danger")}<p><b>${num(bad.left)} ml</b>, diperah ${pumped(bad)}, umur ${span(bad.at, now())}, di ${PLACE[bad.place].toLowerCase()}.</p>
        <p class="med-state late"><b>Lewat batas sejak ${until(bad.use_by)}</b>Dihitung ${esc(bad.why)}. Jangan diberikan ke bayi.</p>${problem()}
        <button class="btn main wide" data-act="past-discard">${icon("trash")}Catat dibuang</button><button class="btn wide" data-act="past-back">Pilih wadah lain</button>
        <button class="btn wide" data-act="past-drunk">Sudah telanjur diminum</button>${drunkText(F.texts.drunk)}`;
    }
    return `${title("Ambil dari stok", "bottle")}<p>Botol ${num(F.bottle)} ml sudah tersimpan. Wadah mana yang dipakai? Cek tanggal dan umurnya dulu.</p>
      ${F.drunk.length ? drunkText(F.texts.drunk) : ""}<p class="hint under">${esc(F.texts.leftover)}</p>
      <div class="boxes">${F.items.map((i, n) => box(i, n === 0 && F.items.length > 1, "stock-pick", `aria-pressed="${F.picked.includes(i.id)}"`, F.at)).join("")}</div>
      ${over > 0.05 ? `<p class="med-state"><b>Dari wadah tercatat ${num(F.bottle + over)} ml</b>${num(over)} ml lebih banyak daripada isi botolnya.</p><button class="btn wide" data-act="stock-back">Salah tulis, kembalikan ${num(over)} ml ke stok</button>` : ""}
      <div class="end-bar">${chosen.map(({ i, ml }) => `<p><b>${num(ml)} ml</b> dari wadah yang diperah ${pumped(i)}, umur ${span(i.at, now())}, di ${PLACE[i.place].toLowerCase()}.</p>`).join("")}
      ${total || had ? saveBtn(total ? `Ya, ambil ${num(total)} ml` : "Salah tulis, kembalikan semua ke stok", "stock-use-go") : problem()}<button class="btn wide" data-act="stock-use-no">${had ? "Tutup" : "Tidak dari stok"}</button></div>`;
  },
  /** Botol dikoreksi turun atau dihapus. Menutup lembar ini berarti stok tetap. */
  stockover: () => {
    const { taken, over } = F.gap;
    return `${title("Stok tidak berubah", "bottle")}<p>${F.gone ? `Catatan botolnya dihapus, tetapi ${num(taken)} ml yang sudah diambil dari wadah tetap dihitung terpakai.` : `Dari wadah tercatat ${num(taken)} ml, ${num(over)} ml lebih banyak daripada isi botolnya sekarang. Selisihnya tetap dihitung terpakai.`}</p>
      ${problem()}<button class="btn main wide" data-act="stock-use-no">Biarkan</button><button class="btn wide" data-act="stock-back">Salah tulis, kembalikan ${num(over)} ml ke stok</button>
      <p class="hint">Kembalikan hanya bila ASI itu memang tidak pernah keluar dari wadah. Sisa minum di botol jangan dikembalikan.</p>`;
  },
  vaccine: () => {
    const d = F.dose;
    const note = S.vaccines.notes[d.group];
    return `${title(esc(d.name), "calendar", "temp")}<p>${d.state === "ask" ? esc(S.vaccines.time_come.replace("{vaksin}", d.name).replace("{usia}", d.age)) : `Usia ${esc(d.age)}.`}</p>
      ${d.text ? `<p>${esc(d.text)}</p>` : ""}${note ? `<p class="med-state">${esc(note)}</p>` : ""}
      ${field("given_on", "Tanggal diberikan", `type="date" max="${today()}" min="${S.vaccines.birth_date}"`)}${field("v_where", "Tempat (boleh kosong)", 'maxlength="80" placeholder="Puskesmas"')}${field("v_product", "Nama vaksin di buku (boleh kosong)", 'maxlength="60"')}
      <div class="end-bar">${saveBtn("Simpan", "form-save")}</div>${d.state === "given" ? '<button class="btn danger wide" data-act="vaccine-empty">Kosongkan catatan ini</button>' : ""}`;
  },
  latefinish: () => `${title(`Selesai ${timerName(F.timer.kind).toLowerCase()} jam berapa?`, "clock", "temp")}<p>Dimulai ${whenLabel(F.timer.started_at, S.tz, S.home?.today || today())}.</p>
    ${field("late_end", "Jam selesai", `type="datetime-local" max="${toLocalInput(now(), S.tz)}" min="${toLocalInput(F.timer.started_at, S.tz)}"`)}${saveBtn("Simpan", "form-save")}
    ${F.timer.kind === "tummy" ? "" : `<button class="btn wide" data-act="timer" data-kind="${F.timer.kind}" data-op="cancel">Batalkan timer, jangan dicatat</button>`}`,
});

