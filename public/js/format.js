// Waktu dan kalimat pendek. Semua fungsi murni supaya mudah diuji.

const cache = new Map();
function dtf(tz, opts) {
  const key = tz + JSON.stringify(opts);
  if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat("id-ID", { timeZone: tz, ...opts }));
  return cache.get(key);
}

function parts(ts, tz, opts) {
  return Object.fromEntries(dtf(tz, opts).formatToParts(new Date(ts * 1000)).map((p) => [p.type, p.value]));
}

/** Menit sejak 00:00 di zona waktu keluarga. */
export function minuteOfDay(ts, tz) {
  const p = parts(ts, tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return Number(p.hour) * 60 + Number(p.minute);
}

export function clock(ts, tz) {
  const m = minuteOfDay(ts, tz);
  return hm(m);
}

export function hm(minute) {
  const m = ((Math.round(minute) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Durasi ringkas: 45m, 2j, 2j 47m. */
export function duration(minutes) {
  const m = Math.max(0, Math.floor(minutes));
  const h = Math.floor(m / 60);
  if (!h) return `${m}m`;
  return m % 60 ? `${h}j ${m % 60}m` : `${h}j`;
}

/** Umur wadah ASI. Jam tetap disebut setelah berhari-hari, supaya tidak terbaca lebih muda dari sebenarnya. */
export function span(ts, now) {
  const m = Math.max(0, Math.floor((now - ts) / 60));
  if (m < 60) return `${m} menit`;
  const [d, h] = [Math.floor(m / 1440), Math.floor((m % 1440) / 60)];
  return [d && `${d} hari`, h && `${h} jam`].filter(Boolean).join(" ");
}

export function ago(ts, now) {
  const m = Math.floor((now - ts) / 60);
  if (m < 1) return "baru saja";
  if (m < 2880) return `${duration(m)} lalu`;
  return `${Math.floor(m / 1440)} hari lalu`;
}

/** Hitungan timer: 4:05 atau 1:04:05. */
export function stopwatch(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const rest = `${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
  return h ? `${h}:${rest}` : rest;
}

const noon = (iso) => Date.parse(`${iso}T12:00:00Z`) / 1000;

export function shiftDay(iso, days) {
  return new Date((noon(iso) + days * 86400) * 1000).toISOString().slice(0, 10);
}

export function dayName(iso, today, { long = false } = {}) {
  if (iso === today) return "Hari ini";
  if (iso === shiftDay(today, -1)) return "Kemarin";
  return dtf("UTC", { weekday: long ? "long" : "short", day: "numeric", month: "short" }).format(new Date(noon(iso) * 1000));
}

export function dateLong(iso) {
  return dtf("UTC", { weekday: "long", day: "numeric", month: "long" }).format(new Date(noon(iso) * 1000));
}

export function dateShort(iso) {
  return dtf("UTC", { day: "numeric", month: "short" }).format(new Date(noon(iso) * 1000));
}

/** Tanggal + jam singkat di tengah kalimat: "hari ini 11:00", "Kam, 17 Des 11:00". */
export function whenLabel(ts, tz, today) {
  const p = parts(ts, tz, { year: "numeric", month: "2-digit", day: "2-digit" });
  const iso = `${p.year}-${p.month}-${p.day}`;
  const name = iso === shiftDay(today, 1) ? "besok" : dayName(iso, today);
  return `${/^(Hari ini|Kemarin)$/.test(name) ? name.toLowerCase() : name} ${clock(ts, tz)}`;
}

export function age(a) {
  if (!a) return "";
  if (!a.months) return `${a.days} hari`;
  return a.days ? `${a.months} bulan ${a.days} hari` : `${a.months} bulan`;
}

export function partOfDay(minute) {
  if (minute < 300 || minute >= 1110) return "malam";
  if (minute < 660) return "pagi";
  if (minute < 900) return "siang";
  return "sore";
}

export function num(n, digits = 1) {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(n);
}

/** Jam terakhir yang menunjukkan HH:MM, selalu di masa lalu (paling lama 24 jam). */
export function lastTimeAt(text, now, tz) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text || "");
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const back = (minuteOfDay(now, tz) - (Number(m[1]) * 60 + Number(m[2])) + 1440) % 1440;
  return back === 0 ? now : now - (now % 60) - back * 60;
}

/** Waktu untuk <input type="datetime-local">, menurut zona waktu keluarga: 2026-12-29T14:05. */
export function toLocalInput(ts, tz) {
  const p = parts(ts, tz, { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Kebalikan toLocalInput; null bila isiannya belum lengkap. */
export function fromLocalInput(text, tz) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text || "")) return null;
  const wall = Date.parse(`${text.slice(0, 16)}:00Z`) / 1000;
  let ts = wall;
  for (let i = 0; i < 2; i += 1) ts -= Date.parse(`${toLocalInput(ts, tz)}:00Z`) / 1000 - wall;
  return ts;
}

/**
 * Berat yang ditulis orang: "2,4 kg", "2,4", "2.4", "2400", "2.400 g". Tanpa satuan, angka sampai 30 berarti kg.
 * null = kosong, NaN = tidak terbaca.
 */
export function weightGrams(text) {
  const s = String(text ?? "").trim().toLowerCase();
  if (!s) return null;
  const m = /^(\d{1,5})(?:([.,])(\d{1,3}))?\s*(kg|kilo(?:gram)?|g|gr|gram)?$/.exec(s);
  if (!m) return NaN;
  const [, whole, , rest = "", unit = ""] = m;
  const n = Number(rest ? `${whole}.${rest}` : whole);
  // "2.400 g" dan "4.120" dengan tiga angka di belakang pemisah: ribuan gram, nilainya sama dengan membacanya sebagai kg
  const kg = unit.startsWith("k") || (!unit && n <= 30) || (unit && rest.length === 3);
  return Math.round(kg ? n * 1000 : n);
}

/** Tafsir yang ditunjukkan sebelum disimpan. */
export function weightHint(text) {
  const g = weightGrams(text);
  if (g === null) return "";
  if (Number.isNaN(g)) return "Belum terbaca. Contoh: 2,4 kg atau 2400 gram.";
  return `Terbaca ${num(g / 1000, 3)} kg (${num(g)} gram)`;
}

export const SIDES = { left: "kiri", right: "kanan", both: "kiri & kanan" };
const MILK = { ASIP: "ASIP", Formula: "Formula", Campuran: "Campuran", Unknown: "jenis tidak tahu" };

/** Kunci warna & ikon untuk satu kejadian. */
export function look(e) {
  if (e.type === "feeding") return e.subtype === "DBF" ? "breast" : "bottle";
  if (e.type === "medication") return "med";
  if (e.type === "temperature") return "temp";
  if (e.type === "care" && e.subtype === "tummy") return "tummy";
  if (String(e.subtype).startsWith("photo:")) return "photo";
  return ["pump", "diaper", "sleep", "cry"].includes(e.type) ? e.type : "note";
}

const NAMES = {
  breast: "Menyusui", bottle: "Botol", pump: "Pompa", diaper: "Popok", sleep: "Tidur", cry: "Tangis",
  med: "Obat", temp: "Suhu", tummy: "Tummy time", photo: "Foto", note: "Catatan",
};
export const typeName = (key) => NAMES[key] || NAMES.note;

function diaperText(e) {
  if (e.wet === "yes" && e.stool === "yes") return "Pipis + BAB";
  if (e.stool === "yes") return e.wet === "unknown" ? "BAB, pipis tidak terlihat" : "BAB";
  if (e.wet === "yes") return "Pipis";
  return e.wet === "no" && e.stool === "no" ? "Kering" : "";
}

/** Server menulis "catatan [nama-berkas]"; nama berkas tidak berguna bagi orang tua. */
export const photoNote = (notes) => String(notes || "").replace(/\s*\[[^\]]*\]$/, "").replace(/^\S+\.(jpe?g|png|webp|heic)$/i, "");

/** Judul dan rincian satu kejadian dalam bahasa sehari-hari. */
export function describe(e) {
  const key = look(e);
  const bits = [];
  if (key === "breast") bits.push(SIDES[e.side], e.minutes ? duration(e.minutes) : "");
  else if (key === "bottle") bits.push(e.ml != null ? `${num(e.ml)} ml` : "jumlah tidak dicatat", MILK[e.subtype]);
  else if (key === "pump") bits.push(e.ml != null ? `${num(e.ml)} ml` : "", e.minutes ? duration(e.minutes) : "");
  else if (key === "diaper") bits.push(diaperText(e));
  else if (key === "sleep" || key === "cry" || key === "tummy") {
    if (e.minutes != null) bits.push(duration(e.minutes));
    else if (e.subtype === "ended_unknown_end") bits.push("jam selesai tidak diketahui");
  } else if (key === "med") return { key, title: e.title, detail: [e.recipient, e.notes].filter(Boolean).join(" · ") };
  else if (key === "temp") bits.push(`${num(e.temp_c)} °C`, e.site);
  else if (key === "photo") bits.push(photoNote(e.notes));
  else return { key, title: e.title || typeName(key), detail: e.notes || "" };
  return { key, title: typeName(key), detail: bits.filter(Boolean).join(" · ") };
}
