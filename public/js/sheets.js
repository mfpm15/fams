// Lembar bawah: semua tombol berada di jangkauan ibu jari, simpan selalu di paling bawah.
import { clock, dateShort, describe, duration, hm, lastTimeAt, minuteOfDay, num, SIDES, weightGrams, weightHint, whenLabel } from "./format.js";
import { T } from "./health-texts.js";
import { icon } from "./icons.js";
import { look, S, now, readJson, writeJson } from "./state.js";
import { esc, helpBox, sources, tickText } from "./ui.js";

const el = () => document.getElementById("sheet");
/** Isian lembar yang sedang terbuka. */
export let F = {};

let fetchMore = async () => {};
/** Lembar yang belum termuat diambil dulu; diisi oleh main.js. */
export const onMissing = (fn) => (fetchMore = fn);
export function open(name, data = {}) {
  if (!SHEETS[name]) {
    fetchMore().then(() => SHEETS[name] && open(name, data), () => {});
    return;
  }
  F = { name, when: 0, clock: "", error: "", busy: false, ...defaults(name), ...data };
  draw();
  if (!el().open) el().showModal();
}
export function close() {
  if (el().open) el().close();
}
/** Ditutup dengan ketuk di luar, geser ke bawah, atau tombol kembali: yang sudah diketik tidak hilang tanpa peringatan. */
export function leave() {
  if (!F.dirty || F.warned) return close();
  return set({ warned: true, error: "Isian belum disimpan. Tutup sekali lagi untuk membuangnya." });
}
{
  const sheet = el();
  sheet.addEventListener("cancel", (ev) => {
    if (ev.target !== sheet || !F.dirty || F.warned) return;
    ev.preventDefault();
    leave();
  });
  // Geser ke bawah dari bagian atas lembar untuk menutupnya
  let from = null;
  const reset = () => {
    from = null;
    sheet.style.transform = "";
  };
  sheet.addEventListener("touchstart", (ev) => {
    from = sheet.scrollTop <= 0 && ev.touches.length === 1 && !ev.target.closest("input, textarea, select") ? [ev.touches[0].clientX, ev.touches[0].clientY] : null;
  }, { passive: true });
  sheet.addEventListener("touchmove", (ev) => {
    if (!from) return;
    const dy = ev.touches[0].clientY - from[1];
    if (sheet.scrollTop > 0 || Math.abs(ev.touches[0].clientX - from[0]) > Math.max(24, dy)) return reset();
    sheet.style.transform = dy > 0 ? `translateY(${dy}px)` : "";
    return undefined;
  }, { passive: true });
  sheet.addEventListener("touchend", (ev) => {
    if (!from) return;
    const far = ev.changedTouches[0].clientY - from[1] > 110;
    reset();
    if (far) leave();
  });
  sheet.addEventListener("touchcancel", reset);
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

export function when(label = "Kapan") {
  return `<h3>${label}</h3>${chips("when", [[0, "Sekarang"], [10, "10m lalu"], [30, "30m lalu"], [60, "1j lalu"], ["clock", "Jam lain"]])}
    ${F.when === "clock" ? `<input class="time" type="time" name="clock" aria-label="Jam kejadian" value="${F.clock}">` : ""}`;
}

export function stepper(field, unit, step, big) {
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
    // Yang dipasang di Beranda berada di depan dengan urutan yang sama; sisanya tetap ada
    const { cards } = look();
    const place = (k) => (cards.includes(k) ? cards.indexOf(k) : 99);
    all.sort((a, b) => place(a[0]) - place(b[0]));
    return `${title("Catat apa?")}<div class="grid">${all.map(([k, label, look]) => `<button class="t-${look || k}" data-act="open" data-sheet="${k}"><i>${icon(look || k)}</i>${label}</button>`).join("")}
      <label class="tile t-photo"><i>${icon("photo")}</i>Foto<input type="file" accept="image/*" data-pick="photo"></label>
      <button class="t-note" data-act="open" data-sheet="chat"><i>${icon("chat")}</i>Tanya</button></div>`;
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

  confirm: () => `${title(F.heading)}<p>${esc(F.text)}</p>${problem()}<div class="btns"><button class="btn" data-act="close">Batal</button><button class="btn ${F.tone || "danger"}" data-act="${F.go}" ${F.busy ? "disabled" : ""}>${F.label}</button></div>`,
};

function napSheet(kind, label) {
  const t = liveTimer(kind);
  if (t) return timerRunning(t, kind);
  return `${title(label, kind)}<button class="btn big main wide" data-act="timer" data-kind="${kind}" data-op="start">${icon("play")}Mulai sekarang</button>
    <h3>Sudah selesai? Isi jamnya</h3><div class="pair"><label>Mulai<input class="time" type="time" name="start" value="${F.start}"></label><label>Selesai<input class="time" type="time" name="end" value="${F.end}"></label></div>${saveBtn()}`;
}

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
