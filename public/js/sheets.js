// Lembar bawah: semua tombol berada di jangkauan ibu jari, simpan selalu di paling bawah.
import { clock, dateShort, describe, duration, hm, lastTimeAt, minuteOfDay, num, SIDES, weightGrams, weightHint, whenLabel } from "./format.js";
import { T } from "./health-texts.js";
import { answer } from "./chat.js";
import { icon } from "./icons.js";
import { S, now, readJson, writeJson } from "./state.js";
import { esc, helpBox, sources, tickText } from "./ui.js";

const el = () => document.getElementById("sheet");
/** Isian lembar yang sedang terbuka. */
export let F = {};

export function open(name, data = {}) {
  F = { name, when: 0, clock: "", error: "", busy: false, ...defaults(name), ...data };
  draw();
  if (!el().open) el().showModal();
}
export function close() {
  if (el().open) el().close();
}
export function set(patch) {
  if ("error" in patch && !("errorAt" in patch)) patch.errorAt = "";
  Object.assign(F, patch);
  draw();
  if (F.errorAt) el().querySelector(`[name="${F.errorAt}"]`)?.focus();
}
/** Tampilkan galat isian di tempatnya. */
export const showError = (e) => set({ error: e.message, errorAt: e.at || "", ...(e.confirm ? { confirmed: e.confirm } : {}) });
export const isOpen = () => el().open;

function draw() {
  const active = document.activeElement;
  const keep = el().contains(active) ? active.dataset.key || active.name : null;
  el().innerHTML = `<div class="grip" aria-hidden="true"></div><div class="sheet-body">${SHEETS[F.name]()}</div>`;
  if (keep) el().querySelector(`[data-key="${CSS.escape(keep)}"], [name="${CSS.escape(keep)}"]`)?.focus({ preventScroll: true });
}

function defaults(name) {
  const t = now();
  if (name === "bottle") return { milk: "ASIP", ml: 60, ...readJson("fams.bottle", {}), from_stock: S.home?.auto?.stock !== false };
  if (name === "pump") return { ml: readJson("fams.pump", 80), minutes: null, stock: readJson("fams.stock", "") };
  if (name === "breast") return { side: S.home?.breastfeed?.next_side || "left", minutes: 15 };
  if (name === "temperature") return { temp: 36.7, site: "ketiak" };
  if (name === "sleep" || name === "cry") return { start: hm(minuteOfDay(t, S.tz) - (name === "sleep" ? 60 : 10)), end: hm(minuteOfDay(t, S.tz)) };
  return {};
}

/** Jam kejadian yang dipilih, dihitung saat disimpan supaya "sekarang" tetap sekarang. */
export function chosenTime() {
  if (F.when === "clock") return lastTimeAt(F.clock, now(), S.tz);
  return now() - F.when * 60;
}

/** Lembar tambahan dari modul lain. */
export const register = (more) => Object.assign(SHEETS, more);
export const title = (text, name, key) => `<h2 id="sheet-title" class="t-${key || name}">${name ? `<span class="dot">${icon(name)}</span>` : ""}${text}</h2>`;
const chip = (field, value, label, on) =>
  `<button type="button" class="chip" data-act="pick" data-field="${field}" data-value="${value}" data-key="${field}-${value}" aria-pressed="${on}">${label}</button>`;
export const chips = (field, options) => `<div class="chips">${options.map(([v, l]) => chip(field, v, l, String(F[field]) === String(v))).join("")}</div>`;
export const problem = () => (F.error && !F.errorAt ? `<p class="error" role="alert">${esc(F.error)}</p>` : "");
export const saveBtn = (label = "Simpan", act = "save") => `${problem()}<button class="btn main wide" data-act="${act}" data-key="save" ${F.busy ? "disabled" : ""}>${F.busy ? "Menyimpan…" : label}</button>`;

function when(label = "Kapan") {
  return `<h3>${label}</h3>${chips("when", [[0, "Sekarang"], [10, "10m lalu"], [30, "30m lalu"], [60, "1j lalu"], ["clock", "Jam lain"]])}
    ${F.when === "clock" ? `<input class="time" type="time" name="clock" aria-label="Jam kejadian" value="${F.clock}">` : ""}`;
}

function stepper(field, unit, step, big) {
  const b = (d) => `<button type="button" data-act="step" data-field="${field}" data-step="${d}" data-key="${field}${d}" aria-label="${d > 0 ? "Tambah" : "Kurangi"} ${num(Math.abs(d), 2)} ${unit}">${d > 0 ? "+" : "−"}${num(Math.abs(d), 2)}</button>`;
  return `<div class="stepper">${b(-big)}${b(-step)}<output aria-live="polite"><b>${num(F[field], 1)}</b> ${unit}</output>${b(step)}${b(big)}</div>`;
}

const liveTimer = (kind) => S.home?.timers.find((t) => t.kind === kind);
function timerRunning(t, name, key) {
  return `${title(t.kind === "dbf" ? "Sedang menyusui" : t.kind === "sleep" ? "Sedang tidur" : "Sedang menangis", name, key)}
    <p class="center big">${tickText(t)}</p><p class="center">Dimulai ${clock(t.started_at, S.tz)} oleh ${esc(t.by)}</p>${problem()}
    <button class="btn main wide" data-act="timer" data-kind="${t.kind}" data-op="finish">${icon("check")}Selesai</button>`;
}

const SHEETS = {
  quick() {
    const all = [["breast", "Menyusui"], ["bottle", "Botol"], ["pump", "Pompa"], ["diaper", "Popok"], ["sleep", "Tidur"], ["med", "Obat"], ["temperature", "Suhu", "temp"], ["cry", "Tangis"], ["tummy", "Tummy time"]];
    return `${title("Catat apa?")}<div class="grid">${all.map(([k, label, look]) => `<button class="t-${look || k}" data-act="open" data-sheet="${k}"><i>${icon(look || k)}</i>${label}</button>`).join("")}
      <label class="tile t-photo"><i>${icon("photo")}</i>Foto<input type="file" accept="image/*" data-pick="photo"></label>
      <button class="t-note" data-act="open" data-sheet="chat"><i>${icon("chat")}</i>Tanya</button></div>`;
  },

  photo() {
    const body = F.kind === "diaper" || F.kind === "skin";
    const b = (act, label, main) => `<button class="btn ${main ? "main" : ""} wide" data-act="${act}" data-key="${act}" ${F.busy ? "disabled" : ""}>${label}</button>`;
    return `${title("Foto ini untuk apa?")}<img class="shot" src="${F.preview}" alt="Foto yang dipilih">
      <h3>Mau dibaca sebagai</h3>${chips("kind", Object.entries(KINDS).map(([k, v]) => [k, v[0]]))}
      ${body && S.bodyNote ? `<p class="med-state late"><b>${esc(S.bodyNote)}</b>Bawaannya tidak disimpan ke Drive</p>` : ""}${problem()}
      ${F.busy ? `<p class="center" role="status">${esc(F.busy)}</p>` : ""}
      ${body ? b("photo-read", "Baca saja", true) + b("photo-both", "Simpan ke Drive dan baca") + b("photo-save", "Simpan ke Drive saja") : b("photo-both", "Simpan dan baca", true) + b("photo-read", "Baca saja") + b("photo-save", "Simpan saja")}
      <p class="hint">Dibaca berarti salinan kecil foto ini dikirim ke AI Claude. Disimpan berarti berkas aslinya masuk Google Drive keluarga.</p>`;
  },

  addphotos() {
    const n = F.files.length;
    const cats = S.album?.categories || [];
    const body = cats.find((c) => c.key === F.category)?.body;
    return `${title(n === 1 ? "Simpan ke Album" : `Simpan ${n} berkas ke Album`, "photo")}<h3>Jenisnya</h3>${chips("category", cats.map((c) => [c.key, esc(c.label)]))}
      ${n === 1 ? `<label>Judul (boleh kosong)<input name="title" maxlength="70" value="${esc(F.title)}"></label>` : ""}
      ${body ? `<p class="med-state late"><b>${esc(S.bodyNote)}</b>Biasanya foto seperti ini tidak perlu disimpan. Lanjutkan hanya bila memang perlu.</p>` : ""}
      ${saveBtn(body ? "Tetap simpan ke Drive" : "Simpan", "add-files")}<p class="hint">Berkas asli dikirim tanpa dikecilkan.</p>`;
  },

  memory() {
    const m = F.memory;
    return `${title(esc(m.title || m.category_label))}${m.thumb ? `<div class="shot-slot"><img class="shot big" src="/api/memories/${m.id}/thumb" alt="" data-instead="${m.video ? "play" : "photo"}"></div>` : ""}
      <p>${dateShort(m.date)}${m.age_months != null ? ` · umur ${m.age_months} bulan` : ""} · dari ${esc(m.by)}</p>
      ${m.url.startsWith("https://") ? `<a class="btn wide" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${m.video ? "Putar video di Drive" : "Buka berkas asli di Drive"}</a><p class="hint">Berkas asli meminta akun Google keluarga.</p>` : ""}
      <label>Judul<input name="e_title" maxlength="70" value="${esc(F.e_title)}"></label>${m.old ? "" : `<label>Kata kunci<input name="e_words" maxlength="160" value="${esc(F.e_words)}"></label>`}<label>Tanggal<input type="date" name="e_date" value="${esc(F.e_date)}"></label>
      <h3>Jenisnya</h3>${chips("e_kind", (S.album?.categories || []).map((c) => [c.key, esc(c.label)]))}${saveBtn("Simpan perubahan", "memory-save")}
      <button class="btn danger wide" data-act="memory-remove">Keluarkan dari Album</button><p class="hint">Berkas aslinya tetap ada di Google Drive.</p>`;
  },

  reading() {
    const r = F.result;
    const cards = r.cards.map((c) => `<div class="danger-card" role="alert">${icon("alert")}<div><b>${esc(c.title)}</b><p>${esc(c.text)}</p>${sources(c.sources)}</div></div>`).join("");
    const seen = r.visible ? `<h3>Yang tampak di foto</h3><p>${esc(r.visible)}</p>` : "";
    const asks = r.questions?.length ? `<h3>Tanyakan ke bidan atau dokter</h3><ul>${r.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : "";
    const trick = r.instructions_in_image ? '<p class="hint">Ada tulisan perintah di foto ini. Tulisan itu diabaikan.</p>' : "";
    const notes = r.notes.map((n) => `<p class="note-line pre">${esc(n).replace(/^(Ke IGD sekarang|Hubungi dokter sekarang)/gm, "<b>$1</b>")}</p>`).join("") + helpBox(r.help) + sources(r.sources);
    const body = r.kind === "diaper" || r.kind === "skin";
    return `${cards}${title(esc(F.form ? "Periksa dulu, baru simpan" : KINDS[r.kind][0]))}<img class="shot ${r.kind === "label" || r.kind === "kia" ? "stick" : ""}" src="${F.preview}" alt="Foto yang dibaca">
      ${whyText(r)}${trick}${seen}${asks}${notes}${body ? '<button class="btn main wide" data-act="close">Tutup</button>' : readingForm(r)}`;
  },

  breast() {
    const t = liveTimer("dbf");
    if (t) return timerRunning(t, "breast");
    const next = S.home?.breastfeed?.next_side;
    const start = (side) => `<button class="btn big ${next === side ? "main" : ""}" data-act="timer" data-kind="dbf" data-op="start" data-side="${side}">${icon("play")}Mulai ${SIDES[side]}${next === side ? "<small>giliran ini</small>" : ""}</button>`;
    return `${title("Menyusui", "breast")}<div class="pair">${start("left")}${start("right")}</div>
      <h3>Sudah selesai? Catat durasinya</h3>${chips("minutes", [[10, "10m"], [15, "15m"], [20, "20m"], [30, "30m"]])}
      ${chips("side", [["left", "Kiri"], ["right", "Kanan"], ["both", "Keduanya"]])}${when("Selesai kapan")}<div class="end-bar">${saveBtn()}</div>`;
  },

  bottle() {
    const s = S.home?.stock;
    const stock = F.milk === "ASIP" && s?.ml ? `<label class="check"><input type="checkbox" name="from_stock" ${F.from_stock ? "checked" : ""}><span>Ambil dari stok (${num(s.ml)} ml), pilih wadahnya setelah ini</span></label>` : "";
    return `${title("Botol", "bottle")}${chips("milk", [["ASIP", "ASIP"], ["Formula", "Formula"], ["Campuran", "Campuran"]])}
      <h3>Yang benar-benar diminum</h3>${stepper("ml", "ml", 5, 20)}${stock}${when()}<div class="end-bar">${saveBtn(`Simpan ${num(F.ml)} ml`)}</div>`;
  },

  pump() {
    return `${title("Pompa ASI", "pump")}<h3>Hasil</h3>${stepper("ml", "ml", 5, 20)}<h3>Durasi (boleh kosong)</h3>${chips("minutes", [[10, "10m"], [15, "15m"], [20, "20m"], [30, "30m"]])}<h3>Masukkan ke stok</h3>${chips("stock", [["", "Tidak"], ["ruang", "Suhu ruang"], ["kulkas", "Kulkas"], ["freezer", "Freezer"]])}${when()}<div class="end-bar">${saveBtn(`Simpan ${num(F.ml)} ml`)}</div>`;
  },

  diaper() {
    const one = (value, label, note) => `<button class="btn big" data-act="diaper" data-value="${value}">${label}${note ? `<small>${note}</small>` : ""}</button>`;
    return `${title("Ganti popok", "diaper")}${when()}<h3>Isinya? Sekali ketuk langsung tersimpan</h3>${problem()}
      ${one("poo", "BAB saja", "pipis tidak terlihat")}<div class="pair">${one("both", "Pipis + BAB")}${one("wet", "Pipis")}</div>`;
  },

  sleep: () => napSheet("sleep", "Tidur"),
  cry: () => napSheet("cry", "Tangis"),

  tummy() {
    return `${title("Tummy time", "tummy")}<p>Dampingi langsung selama bayi terjaga. Berhenti bila bayi lelah atau mengantuk.</p>${problem()}
      <button class="btn main wide" data-act="timer" data-kind="tummy" data-op="start">${icon("play")}Saya dampingi, mulai</button>`;
  },

  temperature() {
    return `${title("Suhu", "temp")}${stepper("temp", "°C", 0.1, 0.5)}${chips("site", [["ketiak", "Ketiak"], ["telinga", "Telinga"], ["dahi", "Dahi"], ["rektal", "Rektal"]])}${when()}${saveBtn(`Simpan ${num(F.temp)} °C`)}`;
  },

  /** Jawaban untuk kalimat dari Beranda: draf yang perlu dicek, atau teks pendek. */
  reply() {
    const m = S.chat.find((x) => x.id === F.id);
    return `${title(m?.draft ? "Benar begini?" : "Asisten", "chat", "note")}<div class="talk in">${m ? answer(m) : ""}</div><a class="btn wide" href="#/ask">Buka Asisten</a>`;
  },

  alert() {
    // Judulnya tindakan yang harus diambil, bukan sekadar "Perhatikan"
    const head = Object.values(T.head).find((h) => F.text.includes(h));
    const body = F.text.split("\n").filter((l) => !head || !l.includes(head)).join("\n").replace(/^[^\p{L}\p{N}\n]+(?=\p{L})/gmu, "").replace(/\n{3,}/g, "\n\n").trim();
    return `<div role="alertdialog" aria-labelledby="sheet-title">${title(head ? head[0] + head.slice(1).toLowerCase().replace("igd", "IGD") : "Perhatikan", "alert", head ? "danger" : "med")}<p class="pre alert-text">${esc(body)}</p>
      <div class="end-bar">${F.text.includes(T.callHelp) ? `<a class="btn wide" href="tel:119">${icon("phone")}Telepon 119</a>` : ""}<button class="btn main wide" data-act="close">Saya mengerti</button></div></div>`;
  },

  event() {
    const e = F.event;
    const d = describe(e);
    const at = e.at ? `${clock(e.at, S.tz)}${e.end_at && e.end_at !== e.at ? ` sampai ${clock(e.end_at, S.tz)}` : ""}` : "Jam tidak diketahui";
    return `${title(esc(d.title), d.key)}<p class="big">${esc(d.detail) || at}</p><p>${d.detail ? `${at} · ` : ""}dicatat ${esc(e.by)}</p>
      ${e.notes && d.key !== "med" && d.key !== "photo" ? `<p>${esc(e.notes)}</p>` : ""}
      ${e.photo_url?.startsWith("https://") ? `<a class="btn wide" href="${esc(e.photo_url)}" target="_blank" rel="noopener noreferrer">Buka foto</a>` : ""}
      ${problem()}<div class="btns">${d.key === "photo" ? `<button class="btn main" data-act="event-photo">${icon("edit")}Ubah di Album</button>` : `<button class="btn main" data-act="event-edit">${icon("edit")}Ubah</button>`}${e.subtype === "ASIP" && e.ml && S.home?.stock ? `<button class="btn" data-act="stock-use" data-id="${e.id}">${icon("bottle")}Dari stok</button>` : ""}${e.can_delete ? `<button class="btn danger" data-act="event-delete">${icon("trash")}Hapus</button>` : ""}</div>`;
  },

  taken() {
    const m = F.med;
    const reasons = F.reasons || [];
    const asks = [
      reasons.includes("duplicate") && F.last_at ? `<p class="med-state late"><b>Baru dicatat ${whenLabel(F.last_at, S.tz, S.home?.today)} oleh ${esc(F.last_by)}</b>Pastikan ini dosis yang berbeda</p>` : "",
      reasons.includes("baby") || m.recipient_type === "baby" ? `<p class="med-state late"><b>Obat bayi</b>Pastikan ${esc(m.dose || "dosis sesuai etiket")} memang sudah diberikan</p>` : "",
    ].join("");
    return `${title(esc(m.name), "med")}<p>${esc([m.recipient, m.dose].filter(Boolean).join(" · "))}</p>${asks}${when("Diminum kapan")}${saveBtn(asks ? "Ya, sudah diminum" : "Sudah diminum", "med-taken")}`;
  },

  confirm: () => `${title(F.heading)}<p>${esc(F.text)}</p>${problem()}<div class="btns"><button class="btn" data-act="close">Batal</button><button class="btn danger" data-act="${F.go}" ${F.busy ? "disabled" : ""}>${F.label}</button></div>`,
};

function napSheet(kind, label) {
  const t = liveTimer(kind);
  if (t) return timerRunning(t, kind);
  return `${title(label, kind)}<button class="btn big main wide" data-act="timer" data-kind="${kind}" data-op="start">${icon("play")}Mulai sekarang</button>
    <h3>Sudah selesai? Isi jamnya</h3><div class="pair"><label>Mulai<input class="time" type="time" name="start" value="${F.start}"></label><label>Selesai<input class="time" type="time" name="end" value="${F.end}"></label></div>${saveBtn()}`;
}

// --- Hasil baca foto ---

export const KINDS = {
  number: ["Angka alat ukur"], kia: ["Buku KIA"], label: ["Label obat"], bottle: ["Botol susu"], moment: ["Momen"], diaper: ["Isi popok"], skin: ["Kulit"],
};
const LABEL = { name: "Nama obat", strength: "Kekuatan", dose_text: "Takaran sekali minum", frequency_text: "Berapa kali sehari", meal_text: "Aturan makan", other_text: "Petunjuk lain" };
const WHY = {
  unclear: "Fotonya kurang jelas untuk dibaca. Isi sendiri atau foto ulang.",
  no_unit: "Satuannya tidak terlihat, jadi angkanya tidak diisikan.",
  fahrenheit: "Termometer ini memakai °F. Ubah ke °C lalu ukur lagi.",
  out_of_range: "Angkanya di luar batas wajar. Periksa alatnya.",
  not_matching: "Foto ini tampaknya bukan yang dipilih.",
  failed: "AI belum bisa membaca foto ini. Isi sendiri di bawah.",
  off: "Pembaca foto belum aktif. Isi sendiri di bawah.",
  limit: "Batas baca foto per jam sudah tercapai. Isi sendiri di bawah.",
};
const whyText = (r) => (r.message || WHY[r.why] ? `<p class="med-state late"><b>${esc(r.message || (r.kind === "diaper" || r.kind === "skin" ? WHY[r.why].replace(/ Isi sendiri.*$/, "") : WHY[r.why]))}</b>${r.shown ? `Terbaca: ${esc(r.shown)}` : ""}</p>` : "");

/** Isian awal dari hasil baca. Semuanya masih bisa diubah dan belum tersimpan. */
export function startReading(result) {
  const f = result.form || { label: { type: "medicine" }, bottle: { type: "bottle", ml: 60 }, kia: { type: "measure" }, moment: { type: "moment", title: "", keywords: [], category: "harian" } }[result.kind] || null;
  const start = { result, form: f, error: "", ...measureFields(f || {}) };
  if (f?.type === "temperature") Object.assign(start, { temp: f.temp, site: "ketiak" });
  if (f?.type === "bottle") Object.assign(start, { ml: f.ml, milk: "ASIP" });
  if (f?.type === "moment") Object.assign(start, { m_title: f.title, m_words: f.keywords.join(", "), category: f.category });
  if (f?.type === "medicine") {
    start.recipient = "";
    for (const k of Object.keys(LABEL)) Object.assign(start, { [`l_${k}`]: result.fields?.[k] || "", [`ok_${k}`]: false });
  }
  return start;
}
const measureFields = (f) => ({ v_weight: f.weight_g ?? "", v_length: f.length_cm ?? "", v_head: f.head_cm ?? "", v_date: f.date || "" });
export const useRow = (i) => set({ ...measureFields(F.result.rows[i]), row: i, error: "" });

export const field = (name, label, attrs = "") => {
  const bad = F.errorAt === name;
  return `<label>${label}<input name="${name}" value="${esc(F[name] ?? "")}" ${attrs} ${bad ? `aria-invalid="true" aria-describedby="err-${name}"` : ""}>${bad ? `<span class="error at" id="err-${name}" role="alert">${esc(F.error)}</span>` : ""}</label>`;
};
/** Isian berat dengan tafsirnya langsung di bawahnya. */
export const weightField = (name, label, placeholder) =>
  `<div>${field(name, label, `inputmode="decimal" autocomplete="off" placeholder="${placeholder}" data-weight`)}<p class="hint under" data-weight-of="${name}" aria-live="polite">${weightHint(F[name])}</p></div>`;
/** Galat yang tampil tepat di bawah isiannya. */
export function wrong(name, message) {
  return Object.assign(new Error(message), { at: name });
}
/** Angka yang jauh dari dugaan ditanyakan sekali lagi, bukan ditolak. */
export function sure(name, grams, expected) {
  if (F.confirmed === `${name}:${grams}` || !expected || (grams > expected * 0.6 && grams < expected * 1.7)) return grams;
  throw Object.assign(new Error(`Berat ${num(grams / 1000, 3)} kg jauh dari ${num(expected / 1000, 2)} kg. Bila memang benar, ketuk Simpan sekali lagi.`), { at: name, confirm: `${name}:${grams}` });
}
export function grams(name, low, high) {
  const g = weightGrams(F[name]);
  if (Number.isNaN(g)) throw wrong(name, "Berat belum terbaca. Contoh: 2,4 kg atau 2400 gram.");
  if (g !== null && (g < low || g > high)) throw wrong(name, `Berat ${num(g / 1000, 3)} kg di luar batas ${num(low / 1000, 1)} sampai ${num(high / 1000, 1)} kg. Periksa angkanya.`);
  return g;
}

function readingForm(r) {
  const type = F.form?.type;
  if (!type) {
    if (r.kind !== "number") return '<button class="btn wide" data-act="close">Tutup</button>';
    return '<div class="pair"><button class="btn big" data-act="manual-form" data-value="measure">Isi ukuran</button><button class="btn big" data-act="manual-form" data-value="temperature">Isi suhu</button></div>';
  }
  if (type === "measure") {
    const rows = r.rows?.length > 1
      ? `<h3>Baris yang terbaca</h3><div class="chips">${r.rows.map((x, i) => `<button type="button" class="chip" data-act="kia-row" data-value="${i}" data-key="row-${i}" aria-pressed="${i === (F.row ?? r.rows.length - 1)}">${x.date ? dateShort(x.date) : `Baris ${i + 1}`}</button>`).join("")}</div>` : "";
    return `${rows}${weightField("v_weight", "Berat", "4,2 kg")}<div class="pair">${field("v_length", "Panjang (cm)", 'inputmode="decimal"')}${field("v_head", "Lingkar kepala (cm)", 'inputmode="decimal"')}</div>${field("v_date", "Tanggal diukur (kosong = hari ini)", 'type="date"')}${saveBtn("Simpan ukuran", "save-reading")}`;
  }
  if (type === "temperature") {
    F.temp ??= 36.7;
    F.site ??= "ketiak";
    return `${stepper("temp", "°C", 0.1, 0.5)}${chips("site", [["ketiak", "Ketiak"], ["telinga", "Telinga"], ["dahi", "Dahi"], ["rektal", "Rektal"]])}${saveBtn(`Simpan ${num(F.temp)} °C`, "save-reading")}`;
  }
  if (type === "bottle") return `<h3>Sisa atau isi di foto (perkiraan)</h3>${stepper("ml", "ml", 5, 20)}<h3>Bila sudah diminum, jenisnya</h3>${chips("milk", [["ASIP", "ASIP"], ["Formula", "Formula"], ["Campuran", "Campuran"]])}${saveBtn(`Catat diminum ${num(F.ml)} ml (perkiraan)`, "save-reading")}`;
  if (type === "moment") return `${field("m_title", "Judul", 'maxlength="70"')}${field("m_words", "Kata kunci, pisahkan dengan koma", 'maxlength="120"')}${F.saveToDrive ? saveBtn("Simpan ke Album", "save-reading") : '<button class="btn main wide" data-act="close">Tutup</button>'}`;
  return `<h3>Untuk siapa</h3>${chips("recipient", [["baby", "Bayi"], ["mother", "Ibu"], ["father", "Ayah"]])}
    <h3>Cocokkan dengan label, lalu centang</h3>${Object.entries(LABEL).map(([k, name]) => `<div class="tickrow"><label>${name}${r.doubtful?.includes(k) ? "<em>tidak terbaca pasti</em>" : ""}<input name="l_${k}" data-tick="${k}" maxlength="120" value="${esc(F[`l_${k}`])}"></label>
      <label class="tick"><input type="checkbox" name="ok_${k}" ${F[`ok_${k}`] ? "checked" : ""} aria-label="${name} sudah cocok dengan label"><span>Cocok</span></label></div>`).join("")}${saveBtn("Masukkan ke daftar obat", "save-reading")}`;
}

export function readingEntry() {
  const type = F.form.type;
  if (type === "temperature") return { record: "temperature", data: { temp: F.temp.toFixed(1), site: F.site } };
  if (type === "bottle") return { record: "bottle", data: { milk: F.milk, ml: F.ml, estimate: true } };
  if (type === "measure") {
    if (![F.v_weight, F.v_length, F.v_head].some((v) => String(v).trim())) throw new Error("Isi minimal satu ukuran.");
    return { path: "/api/measure", data: { weight_g: sure("v_weight", grams("v_weight", 400, 30000), S.weight), length_cm: F.v_length, head_cm: F.v_head, date: F.v_date, from_photo: true } };
  }
  if (type === "moment") {
    if (!F.m_title.trim()) throw new Error("Beri judul singkat dulu.");
    return { moment: { category: F.category, title: F.m_title.trim(), keywords: F.m_words.trim() } };
  }
  const fields = Object.fromEntries(Object.keys(LABEL).map((k) => [k, F[`l_${k}`].trim()]));
  if (!fields.name) throw new Error("Isi nama obatnya.");
  if (!F.recipient) throw new Error("Pilih obat ini untuk siapa.");
  const unchecked = Object.keys(LABEL).filter((k) => fields[k] && !F[`ok_${k}`]);
  if (unchecked.length) throw new Error(`Centang dulu setelah dicocokkan: ${unchecked.map((k) => LABEL[k].toLowerCase()).join(", ")}.`);
  return { path: "/api/meds/label", data: { fields, checked: Object.keys(LABEL).filter((k) => fields[k]), recipient: F.recipient } };
}

/** Ubah isian lembar menjadi catatan siap kirim. */
export function buildEntry() {
  if (F.name === "sleep" || F.name === "cry") {
    const end = lastTimeAt(F.end, now(), S.tz);
    const start = lastTimeAt(F.start, now(), S.tz);
    if (!start || !end) throw new Error("Isi jam mulai dan selesai.");
    const from = start > end ? start - 86400 : start;
    if (from === end) throw new Error("Jam mulai dan selesai sama.");
    return { kind: F.name, at: from, data: { end_at: end } };
  }
  const at = chosenTime();
  if (!at) throw new Error("Isi jamnya dulu.");
  if (F.name === "breast") return { kind: "breast", at: at - F.minutes * 60, data: { minutes: F.minutes, side: F.side } };
  if (F.name === "bottle") {
    writeJson("fams.bottle", { ml: F.ml, milk: F.milk });
    return { kind: "bottle", at, data: { milk: F.milk, ml: F.ml }, stock: F.from_stock };
  }
  if (F.name === "pump") {
    writeJson("fams.pump", F.ml);
    writeJson("fams.stock", F.stock);
    return { kind: "pump", at, data: { ml: F.ml, ...(F.minutes ? { minutes: F.minutes } : {}), ...(F.stock ? { stock: F.stock } : {}) } };
  }
  return { kind: "temperature", at, data: { temp: F.temp.toFixed(1), site: F.site } };
}

export const LIMITS = { ml: [5, 500], temp: [32, 43] };
