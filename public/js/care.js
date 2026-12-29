// Layar timer, stok ASI, vaksin, grafik WHO, ringkasan dokter, dan sakelar otomatis.
import { clock, dateShort, num, SIDES, span, stopwatch, toLocalInput, whenLabel } from "./format.js";
import { icon } from "./icons.js";
import { chips, F, field, problem, register, saveBtn, title } from "./sheets.js";
import { now, readJson, repaint, S } from "./state.js";
import { blank, esc, sources, timerName } from "./ui.js";

const today = () => toLocalInput(now(), S.tz).slice(0, 10);

// --- Layar timer besar ---

/** Timer yang dipilih (#/timer?sleep); tanpa pilihan, menyusui didahulukan karena bayi bisa tertidur saat menyusu. */
export const bigTimer = () => {
  const live = (kind) => S.home?.timers.find((t) => t.kind === kind);
  return live(location.hash.split("?")[1]) || live("dbf") || live("sleep") || null;
};

export function timerPage() {
  const t = bigTimer();
  const close = `<a class="round" href="#/home" aria-label="Kembali ke Beranda">${icon("left")}</a>`;
  if (!t) return `<main class="focus">${close}<div class="focus-body"><p class="focus-name">Tidak ada timer yang berjalan</p><a class="btn main" href="#/home">Ke Beranda</a></div></main>`;
  const act = (op, label, name, cls = "") => `<button class="btn big ${cls}" data-act="timer" data-kind="${t.kind}" data-op="${op}">${icon(name)}${label}</button>`;
  const paused = t.state === "paused";
  return `<main class="focus">${close}<div class="focus-body"><p class="focus-name">${timerName(t.kind)}${t.kind === "dbf" ? `, sisi ${SIDES[t.side]}` : ""}</p>
    <p class="focus-time ${paused ? "paused" : ""}"><span data-tick="${t.state === "running" ? now() - t.elapsed : ""}" role="timer">${stopwatch(t.elapsed)}</span></p>
    <p>${paused ? "Dijeda" : `Mulai ${clock(t.started_at, S.tz)}`} · ${esc(t.by)}</p></div>
    <div class="focus-acts">${t.kind === "dbf" ? act("switch", `Ganti ke ${t.side === "left" ? "kanan" : "kiri"}`, "swap", "side") : ""}
      <div class="pair">${paused ? act("resume", "Lanjut", "play") : act("pause", "Jeda", "pause")}${act("finish", "Selesai", "check", "main")}</div>
      <p class="hint">${S.awake ? "Layar tetap menyala selama halaman ini terbuka." : "Layar bisa mati sendiri. Timernya tetap berjalan."}</p></div></main>`;
}

let lock = null;
/** Layar tetap menyala hanya di halaman timer. */
export async function keepAwake(on) {
  if (!on || document.hidden) {
    lock?.release().catch(() => {});
    lock = null;
    S.awake = false;
    return;
  }
  if (lock && !lock.released) return;
  try {
    lock = await navigator.wakeLock.request("screen");
    S.awake = true;
    repaint(); // kalimat di bawah tombol ikut benar
  } catch {
    S.awake = false; // peramban lama atau baterai hemat daya
  }
}

// --- Stok ASI perah ---

const PLACE = { ruang: "Suhu ruang", kulkas: "Kulkas", freezer: "Freezer" };
const NO_LIMITS = "Aplikasi belum menampilkan batas simpan. Tulis tanggal di wadahnya, dan ikuti petunjuk bidan.";
const pumped = (i) => whenLabel(i.at, S.tz, S.home?.today || today());

/** Satu wadah. Yang tertua hanya ditandai supaya dicek, tidak pernah dianjurkan. */
const box = (i, oldest, act, attrs = "") => `<button class="row t-pump box" data-act="${act}" data-id="${i.id}" data-key="wadah-${i.id}" ${attrs}><span class="dot">${icon("bottle")}</span>
  <span class="row-main"><b>${num(i.left)} ml${i.left < i.ml ? ` dari ${num(i.ml)}` : ""}</b><small>Diperah ${pumped(i)}</small>${i.thawed ? "<small>Pernah beku</small>" : ""}</span>
  <span class="row-side"><b>Umur ${span(i.at, now())}</b><small>${PLACE[i.place]}</small>${i.use_by ? `<small>sebelum ${whenLabel(i.use_by, S.tz, S.home?.today || today())}</small>` : ""}</span>${oldest ? '<em class="tag">paling lama, cek tanggalnya</em>' : ""}</button>`;

/** Berapa ml dari tiap wadah, menurut urutan pengguna mengetuknya. */
export function picks() {
  let need = F.need;
  return F.picked.flatMap((id) => {
    const i = F.items.find((x) => x.id === id);
    const ml = Math.round(Math.min(need, i.left) * 10) / 10;
    need = Math.round((need - ml) * 10) / 10;
    return ml > 0 ? [{ i, ml }] : [];
  });
}

export function stockPage(head) {
  const s = S.stock;
  const add = `<button class="btn main wide" data-act="open-stock">${icon("plus")}Tambah wadah</button>`;
  if (!s) return `<main>${head}<div class="ghost"></div></main>`;
  const small = s.small_baby ? `<p class="notice">${icon("alert")}<span>${esc(s.small_baby)}</span></p>` : "";
  if (!s.items.length) return `<main>${head}${small}<section class="card">${blank("pump", "Stok kosong", "Saat mencatat pompa, pilih tempat menyimpannya. Atau tambahkan wadah yang sudah ada.", add)}</section></main>`;
  const total = s.items.reduce((n, i) => n + i.left, 0);
  return `<main>${head}<section class="card sum t-pump"><p class="big">${num(total)} ml</p><p>${s.items.length} wadah, diurutkan dari yang paling lama diperah.</p></section>${small}
    <section class="card list">${s.items.map((i, n) => box(i, n === 0, "stock-item")).join("")}</section>${add}
    ${s.note ? `<p class="hint">${esc(s.note)}</p>${sources(s.sources)}` : `<p class="hint">${NO_LIMITS}</p>`}</main>`;
}

// --- Vaksin ---

export function vaccines() {
  const v = S.vaccines;
  if (!v) return null;
  if (!v.birth_date) return `<section class="card">${blank("calendar", "Isi tanggal lahir dulu", "Jadwal imunisasi mengikuti usia bayi sejak lahir.", '<button class="btn main" data-act="open-baby">Isi profil bayi</button>')}</section>`;
  const row = (d) => `<button class="row ${d.state === "given" ? "t-diaper" : d.state === "ask" ? "t-temp" : ""}" data-act="vaccine" data-id="${d.id}"><span class="dot">${icon(d.state === "given" ? "check" : "calendar")}</span>
    <span class="row-main"><b>${esc(d.name)}</b><small>${d.state === "given" ? esc([dateShort(d.given_on), d.place].filter(Boolean).join(" · ")) : `Usia ${esc(d.age)}`}</small></span><span class="row-side">${d.state === "ask" ? "<small>Belum tercatat</small>" : ""}</span></button>`;
  const list = (name, state) => {
    const items = v.doses.filter((d) => d.state === state);
    return items.length ? `<section class="card list"><h2>${name}</h2>${items.map(row).join("")}</section>` : "";
  };
  return `<p class="notice quiet">${icon("calendar")}<span>${esc(v.top)}</span></p>${v.ask_name ? `<p class="notice">${icon("alert")}<span>${esc(v.ask_name)}</span></p>` : ""}${list("Sudah waktunya ditanyakan", "ask")}${list("Berikutnya", "later")}${list("Sudah diberikan", "given")}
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
  const table = (t) => `<section class="card"><h2>${esc(t.title)}</h2>${t.rows.length ? `<div class="scroll" tabindex="0" role="region" aria-label="${esc(t.title)}"><table><thead><tr>${t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map((row) => `<tr>${row.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>` : `<p class="hint in">${esc(t.empty)}</p>`}</section>`;
  const [asks, ...others] = r.lists;
  return `<main class="print">${head}<div class="btns no-print"><button class="btn main" data-act="report-pdf">${icon("file")}Bagikan PDF</button><button class="btn" data-act="print">Cetak</button></div>
    <section class="card"><h2 class="report-name">${esc(r.name)}</h2><p>${esc(r.title)}${r.visit ? ` untuk ${esc(r.visit)}` : ""}</p><p class="hint in">${esc(r.made)}</p><dl class="facts-list">${r.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></section>
    ${list(asks)}${r.tables.map(table).join("")}${others.map(list).join("")}<p class="hint">${esc(r.footer)}</p></main>`;
}

// --- Otomatis ---

const AUTO = [
  ["suggest", "Tebakan berikutnya", "Tombol sekali ketuk di Beranda, dari kebiasaan tiga hari terakhir"],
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

// --- Kartu di Beranda ---

const LOOK = { morning: ["moon", "sleep"], timer: ["clock", "temp"], visit: ["calendar", "temp"], vaccine: ["calendar", "diaper"], recap: ["note", "photo"] };
export function homeCards(cards) {
  const gone = readJson("fams.closed", []);
  return cards.filter((c) => !gone.includes(c.id)).map((c) => {
    const [ic, color] = LOOK[c.kind];
    const go = c.kind === "timer" ? `<button class="btn" data-act="late-finish" data-kind="${c.timer}">Sudah selesai</button><button class="btn" data-act="card-close" data-id="${c.id}">Masih berjalan</button>`
      : c.go ? `<a class="btn" href="${c.go}" ${c.month ? `data-act="recap-open" data-month="${c.month}"` : ""}>Buka</a>` : "";
    return `<section class="card info t-${color}"><span class="dot">${icon(ic)}</span><div><h2>${esc(c.title)}</h2>${c.lines.map((l) => `<p>${esc(l)}</p>`).join("")}${go ? `<div class="btns">${go}</div>` : ""}</div>
      <button class="round flat" data-act="card-close" data-id="${c.id}" aria-label="Tutup ${esc(c.title)}">${icon("close")}</button></section>`;
  }).join("");
}

// --- Lembar ---

register({
  stockform: () => `${title("Tambah wadah ASI", "pump")}${field("s_ml", "Isi (ml)", 'inputmode="decimal" placeholder="80"')}${field("s_at", "Waktu diperah", `type="datetime-local" max="${toLocalInput(now(), S.tz)}"`)}
    <h3>Disimpan di</h3>${chips("s_place", Object.entries(PLACE))}${saveBtn("Masukkan ke stok", "form-save")}`,
  stockitem: () => {
    const i = F.item;
    const to = Object.entries(PLACE).filter(([k]) => k !== i.place && !(k === "freezer" && (i.thawed || i.place === "freezer")) && !(k === "ruang" && i.place === "ruang"));
    return `${title(`${num(i.left)} ml`, "pump")}<p>Diperah ${pumped(i)} oleh ${esc(i.by)}, umur ${span(i.at, now())}. Sekarang di ${PLACE[i.place].toLowerCase()}${i.thawed ? ", pernah beku" : ""}.</p>
      <h3>Pindahkan ke</h3><div class="btns">${to.map(([k, l]) => `<button class="btn" data-act="stock-move" data-value="${k}">${l}</button>`).join("")}</div>
      ${F.error ? `<p class="error" role="alert">${esc(F.error)}</p>` : ""}<button class="btn danger wide" data-act="stock-discard">${icon("trash")}Keluarkan dari stok</button><p class="hint">Untuk ASI yang dibuang atau diberikan ke tempat lain. Yang diminum bayi dicatat lewat Botol.</p>`;
  },
  stockuse: () => {
    const chosen = picks();
    const total = chosen.reduce((n, p) => n + p.ml, 0);
    const back = !total && F.items.some((i) => i.taken);
    return `${title("Ambil dari stok", "bottle")}<p>Botol ${num(F.need)} ml sudah tersimpan. Wadah mana yang dipakai? Cek tanggal dan umurnya dulu.</p>
      <div class="boxes">${F.items.map((i, n) => box(i, n === 0, "stock-pick", `aria-pressed="${F.picked.includes(i.id)}"`)).join("")}</div>
      ${F.note ? "" : `<p class="hint">${NO_LIMITS}</p>`}
      <div class="end-bar">${chosen.map(({ i, ml }) => `<p><b>${num(ml)} ml</b> dari wadah yang diperah ${pumped(i)}, umur ${span(i.at, now())}, di ${PLACE[i.place].toLowerCase()}.</p>`).join("")}
      ${total || back ? saveBtn(total ? `Ya, ambil ${num(total)} ml` : "Kembalikan ke stok", "stock-use-go") : problem()}<button class="btn wide" data-act="stock-use-no">${F.items.some((i) => i.taken) ? "Tutup" : "Tidak dari stok"}</button></div>`;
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

