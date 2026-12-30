// Susunan tampilan pilihan sendiri. Aturannya murni di sini supaya bisa diuji; penyimpanannya di state.js.
// Berlaku per HP dan tidak memuat data keluarga, jadi tetap ada setelah keluar.

/** Kartu yang bisa tampil di Beranda. Lima yang pertama tampil sejak awal. */
export const CARDS = { breast: "Menyusui", bottle: "Botol", diaper: "Popok", sleep: "Tidur", pump: "Pompa dan stok", temperature: "Suhu", tummy: "Tummy time", cry: "Tangis", med: "Obat" };
/** Isi dua tempat di menu bawah: [ikon, tulisan]. Beranda, tombol +, dan Lainnya selalu ada. */
export const SLOTS = { log: ["log", "Log"], health: ["health", "Kesehatan"], stock: ["pump", "Stok ASI"], photos: ["photo", "Album"], ask: ["chat", "Asisten"], summary: ["note", "Ringkasan"], danger: ["alert", "Bahaya"] };
/** Bagian Beranda yang boleh disembunyikan. Timer, peringatan, dan catatan yang belum terkirim tidak termasuk. */
export const PARTS = ["story", "recent", "art"];
export const COLORS = { malam: "Malam", laut: "Laut", daun: "Daun", ungu: "Ungu", beri: "Beri" };
export const SIZES = { normal: "Biasa", besar: "Besar", jumbo: "Paling besar" };
export const BOTTLES = [30, 60, 90, 120, 150];

export const USUAL = { cards: ["breast", "bottle", "diaper", "sleep", "pump"], hide: [], nav: ["log", "health"], color: "malam", size: "normal", diaper: "wet", bottle: "auto" };
export const READY = {
  lengkap: ["Lengkap", USUAL.cards],
  langsung: ["Menyusui langsung", ["breast", "diaper", "sleep", "tummy"]],
  botol: ["Botol dan pompa", ["bottle", "pump", "diaper", "sleep"]],
};

const only = (list, known) => (Array.isArray(list) ? [...new Set(list)].filter((x) => known.includes(x)) : null);
const pick = (value, known, otherwise) => (known.includes(value) ? value : otherwise);

/** Isi yang rusak atau dari versi lain tidak pernah membuat Beranda kosong. */
export function clean(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const cards = only(r.cards, Object.keys(CARDS));
  const nav = only(r.nav, Object.keys(SLOTS));
  return {
    cards: cards?.length ? cards : [...USUAL.cards],
    hide: only(r.hide, PARTS) || [],
    nav: nav?.length === 2 ? nav : [...USUAL.nav],
    color: pick(r.color, Object.keys(COLORS), USUAL.color),
    size: pick(r.size, Object.keys(SIZES), USUAL.size),
    diaper: pick(r.diaper, ["wet", "both"], USUAL.diaper),
    bottle: pick(r.bottle, BOTTLES, "auto"),
  };
}
export function move(cards, id, step) {
  const from = cards.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= cards.length) return cards;
  const out = [...cards];
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}
/** Memilih isi yang sudah dipakai tempat sebelahnya berarti keduanya bertukar. */
export function setSlot(nav, at, id) {
  const out = [...nav];
  if (out[1 - at] === id) out[1 - at] = out[at];
  out[at] = id;
  return out;
}
