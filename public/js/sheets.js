// Lembar bawah: semua tombol berada di jangkauan ibu jari, simpan selalu di paling bawah.
import { clock, describe, duration, hm, lastTimeAt, minuteOfDay, num, SIDES, whenLabel } from "./format.js";
import { icon } from "./icons.js";
import { S, now, readJson, writeJson } from "./state.js";
import { esc, keepsRinging, tickText } from "./ui.js";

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
  Object.assign(F, patch);
  draw();
}
export const isOpen = () => el().open;

function draw() {
  const active = document.activeElement;
  const keep = el().contains(active) ? active.dataset.key || active.name : null;
  el().innerHTML = `<div class="grip" aria-hidden="true"></div><div class="sheet-body">${SHEETS[F.name]()}</div>`;
  if (keep) el().querySelector(`[data-key="${CSS.escape(keep)}"], [name="${CSS.escape(keep)}"]`)?.focus({ preventScroll: true });
}

function defaults(name) {
  const t = now();
  if (name === "bottle") return { milk: "ASIP", ml: 60, ...readJson("fams.bottle", {}) };
  if (name === "pump") return { ml: readJson("fams.pump", 80), minutes: null };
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

const title = (text, name, key) => `<h2 id="sheet-title" class="t-${key || name}">${name ? `<span class="dot">${icon(name)}</span>` : ""}${text}</h2>`;
const chip = (field, value, label, on) =>
  `<button type="button" class="chip" data-act="pick" data-field="${field}" data-value="${value}" data-key="${field}-${value}" aria-pressed="${on}">${label}</button>`;
const chips = (field, options) => `<div class="chips">${options.map(([v, l]) => chip(field, v, l, String(F[field]) === String(v))).join("")}</div>`;
const problem = () => (F.error ? `<p class="error" role="alert">${esc(F.error)}</p>` : "");
const saveBtn = (label = "Simpan", act = "save") => `${problem()}<button class="btn main wide" data-act="${act}" data-key="save" ${F.busy ? "disabled" : ""}>${F.busy ? "Menyimpan…" : label}</button>`;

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
    const all = [["breast", "Menyusui"], ["bottle", "Botol"], ["pump", "Pompa"], ["diaper", "Popok"], ["sleep", "Tidur"], ["med", "Obat"], ["temperature", "Suhu", "temp"], ["cry", "Tangis"], ["tummy", "Tummy time"], ["photo", "Foto"]];
    return `${title("Catat apa?")}<div class="grid">${all.map(([k, label, look]) => `<button class="t-${look || k}" data-act="open" data-sheet="${k}"><i>${icon(look || k)}</i>${label}</button>`).join("")}</div>`;
  },

  breast() {
    const t = liveTimer("dbf");
    if (t) return timerRunning(t, "breast");
    const next = S.home?.breastfeed?.next_side;
    const start = (side) => `<button class="btn big ${next === side ? "main" : ""}" data-act="timer" data-kind="dbf" data-op="start" data-side="${side}">${icon("play")}Mulai ${SIDES[side]}${next === side ? "<small>giliran ini</small>" : ""}</button>`;
    return `${title("Menyusui", "breast")}<div class="pair">${start("left")}${start("right")}</div>
      <h3>Sudah selesai? Catat durasinya</h3>${chips("minutes", [[10, "10m"], [15, "15m"], [20, "20m"], [30, "30m"]])}
      ${chips("side", [["left", "Kiri"], ["right", "Kanan"], ["both", "Keduanya"]])}${when("Selesai kapan")}${saveBtn()}`;
  },

  bottle() {
    return `${title("Botol", "bottle")}${chips("milk", [["ASIP", "ASIP"], ["Formula", "Formula"], ["Campuran", "Campuran"]])}
      <h3>Yang benar-benar diminum</h3>${stepper("ml", "ml", 5, 20)}${when()}${saveBtn(`Simpan ${num(F.ml)} ml`)}`;
  },

  pump() {
    return `${title("Pompa ASI", "pump")}<h3>Hasil</h3>${stepper("ml", "ml", 5, 20)}<h3>Durasi (boleh kosong)</h3>${chips("minutes", [[10, "10m"], [15, "15m"], [20, "20m"], [30, "30m"]])}${when()}${saveBtn(`Simpan ${num(F.ml)} ml`)}`;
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

  alert: () => `<div role="alertdialog" aria-labelledby="sheet-title">${title("Perhatikan", "alert", "med")}<p class="pre">${esc(F.text)}</p><button class="btn main wide" data-act="close">Saya mengerti</button></div>`,

  event() {
    const e = F.event;
    const d = describe(e);
    const at = e.at ? `${clock(e.at, S.tz)}${e.end_at && e.end_at !== e.at ? ` sampai ${clock(e.end_at, S.tz)}` : ""}` : "Jam tidak diketahui";
    const why = e.can_delete ? "" : `<p class="hint">Catatan ${d.key === "med" ? "obat" : "ini"} dikoreksi lewat Telegram supaya jadwalnya ikut benar.</p>`;
    return `${title(esc(d.title), d.key)}<p class="big">${esc(d.detail) || at}</p><p>${d.detail ? `${at} · ` : ""}dicatat ${esc(e.by)}</p>
      ${e.notes && d.key !== "med" && d.key !== "photo" ? `<p>${esc(e.notes)}</p>` : ""}
      ${e.photo_url?.startsWith("https://") ? `<a class="btn wide" href="${esc(e.photo_url)}" target="_blank" rel="noopener noreferrer">Buka foto</a>` : ""}
      ${e.can_move ? `<label for="move">Ubah jam</label><div class="inline"><input class="time" id="move" type="time" name="clock" value="${F.clock || clock(e.at, S.tz)}"><button class="btn" data-act="event-move">Simpan jam</button></div>` : ""}
      ${problem()}${why}<div class="btns">${e.can_delete ? `<button class="btn danger" data-act="event-delete">${icon("trash")}Hapus</button>` : ""}<button class="btn" data-act="close">Tutup</button></div>`;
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

  snooze() {
    return `${title("Tunda alarm", "clock", "med")}<p>Hanya menggeser alarm Telegram. Dosis tidak tercatat.</p>${problem()}
      <div class="btns">${[15, 30, 60].map((m) => `<button class="btn big" data-act="med-snooze" data-value="${m}">${duration(m)}</button>`).join("")}</div>`;
  },

  skip() {
    const m = F.med;
    return `${title("Belum diminum", "med")}<p>Tandai jadwal ${esc(m.name)} ini sebagai belum diminum?</p>
      <p>${keepsRinging(m) || m.mode === "fixed_times" ? "Alarm jadwal berikutnya tetap jalan." : "Alarm berikutnya baru aktif lagi setelah dosis dicatat."} Jangan menggandakan dosis; ikuti etiket atau tanyakan dokter dan apoteker.</p>${saveBtn("Tandai belum diminum", "med-skip")}`;
  },

  confirm: () => `${title(F.heading)}<p>${esc(F.text)}</p>${problem()}<div class="btns"><button class="btn" data-act="close">Batal</button><button class="btn danger" data-act="${F.go}" ${F.busy ? "disabled" : ""}>${F.label}</button></div>`,
};

function napSheet(kind, label) {
  const t = liveTimer(kind);
  if (t) return timerRunning(t, kind);
  return `${title(label, kind)}<button class="btn big main wide" data-act="timer" data-kind="${kind}" data-op="start">${icon("play")}Mulai sekarang</button>
    <h3>Sudah selesai? Isi jamnya</h3><div class="pair"><label>Mulai<input class="time" type="time" name="start" value="${F.start}"></label><label>Selesai<input class="time" type="time" name="end" value="${F.end}"></label></div>${saveBtn()}`;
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
    return { kind: "bottle", at, data: { milk: F.milk, ml: F.ml } };
  }
  if (F.name === "pump") {
    writeJson("fams.pump", F.ml);
    return { kind: "pump", at, data: F.minutes ? { ml: F.ml, minutes: F.minutes } : { ml: F.ml } };
  }
  return { kind: "temperature", at, data: { temp: F.temp.toFixed(1), site: F.site } };
}

export const LIMITS = { ml: [5, 500], temp: [32, 43] };
