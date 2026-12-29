// Keadaan aplikasi. Yang disimpan di HP hanya: nama pencatat, antrean, tema, pilihan terakhir, serta tanggal
// lahir dan kontak darurat supaya tanda bahaya tetap bisa dinilai tanpa sinyal. Semua dihapus saat keluar.
import { call, newId, post } from "./api.js";
import { createQueue } from "./queue.js";
import { browserStore, createUploads, typeOf } from "./uploads.js";

export const S = {
  phase: "boot", // boot | login | who | ready | away (dibuka tanpa sinyal)
  online: true,
  me: null, caregivers: [], bodyNote: "", setup: false, birth: null, contacts: "", tz: "Asia/Jakarta", skew: 0,
  home: null, homeAt: 0,
  logTab: "day", date: null, days: {}, history: null,
  healthTab: "med", meds: null, growth: null, medlog: null, family: null,
  album: null, albumQuery: "", recap: null, summary: "", chat: [], asking: false,
  error: "", install: null, update: null,
};

const memory = new Map();
const fallback = {
  get length() { return memory.size; },
  key: (i) => [...memory.keys()][i] ?? null,
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, String(v)),
  removeItem: (k) => void memory.delete(k),
};
export const storage = (() => {
  try {
    localStorage.setItem("fams.probe", "1");
    localStorage.removeItem("fams.probe");
    return localStorage;
  } catch {
    return fallback; // mode privat: antrean hanya bertahan selama aplikasi terbuka
  }
})();
export const persistent = storage !== fallback;

export function readJson(key, otherwise = null) {
  try {
    return JSON.parse(storage.getItem(key)) ?? otherwise;
  } catch {
    return otherwise;
  }
}
export const writeJson = (key, value) => storage.setItem(key, JSON.stringify(value));

export const now = () => Math.floor(Date.now() / 1000) + S.skew;
export function syncClock(serverNow) {
  S.skew = serverNow - Math.floor(Date.now() / 1000);
  writeJson("fams.skew", S.skew);
}

let paint = () => {};
let delivered = () => {};
/** Catatan dari antrean yang baru sampai di server, lama setelah ditulis. */
export const onDelivered = (fn) => (delivered = fn);
export const onPaint = (fn) => (paint = fn);
export const repaint = () => paint();

export const queue = createQueue({
  storage, now, uuid: newId, onChange: () => paint(), onDelivered: (item, reply) => delivered(item, reply),
  send: (body) => post("/api/log", body),
});

let arrived = () => {};
export const onArchived = (fn) => (arrived = fn);
let makeThumb = async () => null;
/** Pembuat gambar kecil; diisi oleh main.js karena butuh canvas. */
export const thumbWith = (fn) => (makeThumb = fn);

export const uploads = createUploads({
  store: browserStore(), uuid: () => newId(), onChange: () => paint(), onDone: (item) => arrived(item),
  start: (body) => post("/api/memories", body, { timeout: 25000 }),
  progress: (id) => post(`/api/memories/${id}/progress`, {}, { timeout: 25000 }),
  part: (id, offset, blob) => call(`/api/memories/${id}/part?offset=${offset}`, { method: "PUT", raw: blob, timeout: 25000 }),
  async direct(url, blob, range) {
    // Google menjawab 308 untuk potongan yang belum terakhir. Browser menganggapnya pengalihan dan menyembunyikan
    // isinya, padahal potongannya diterima; posisinya selalu ditanyakan server sesudah ini.
    await fetch(url, { method: "PUT", headers: { "Content-Range": range }, body: blob, redirect: "manual", signal: AbortSignal.timeout(180000) });
  },
  async thumb(id, file, meta) {
    const blob = typeOf(file).startsWith("image/") && !["popok", "kesehatan"].includes(meta.category) ? await makeThumb(file) : null;
    if (blob) await call(`/api/memories/${id}/thumb`, { method: "PUT", raw: blob });
  },
});

/** Hapus semua jejak keluarga dari HP ini. Tema dibiarkan karena bukan data keluarga. */
export function forgetEverything() {
  uploads.clear();
  for (const k of Array.from({ length: storage.length }, (_, i) => storage.key(i))) {
    if (k?.startsWith("fams.") && k !== "fams.theme") storage.removeItem(k);
  }
  Object.assign(S, {
    me: null, birth: null, contacts: "", caregivers: [], home: null, homeAt: 0, days: {}, history: null, meds: null, growth: null, medlog: null, family: null, album: null, albumQuery: "", recap: null, summary: "", chat: [],
  });
}
