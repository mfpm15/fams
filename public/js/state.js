// Keadaan aplikasi. Yang disimpan di HP hanya: nama pencatat, antrean, tema, dan pilihan terakhir.
import { newId, post } from "./api.js";
import { createQueue } from "./queue.js";

export const S = {
  phase: "boot", // boot | login | who | ready | away (dibuka tanpa sinyal)
  online: true,
  me: null, caregivers: [], bodyNote: "", tz: "Asia/Jakarta", skew: 0,
  home: null, homeAt: 0,
  logTab: "day", date: null, days: {}, history: null,
  healthTab: "med", meds: null, growth: null,
  photos: null, summary: "", chat: [], asking: false,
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

/** Hapus semua jejak keluarga dari HP ini. Tema dibiarkan karena bukan data keluarga. */
export function forgetEverything() {
  for (const k of Array.from({ length: storage.length }, (_, i) => storage.key(i))) {
    if (k?.startsWith("fams.") && k !== "fams.theme") storage.removeItem(k);
  }
  Object.assign(S, {
    me: null, caregivers: [], home: null, homeAt: 0, days: {}, history: null, meds: null, growth: null, photos: null, summary: "", chat: [],
  });
}
