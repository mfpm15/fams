// Laporan galat ke server, supaya gangguan di HP ketahuan tanpa menunggu diceritakan.
// Yang dikirim hanya jenis galat, berkas dan baris, versi aplikasi, dan halaman. Pesan galat tidak ikut, karena bisa memuat isi catatan.
// Laporan boleh hilang: tanpa sinyal atau sebelum masuk, tidak ada yang disimpan di HP.
import { csrfToken, watchCalls } from "./api.js";

const MOST = 10; // jenis galat yang berbeda selama aplikasi terbuka
const seen = new Set();
let waiting = [];
let timer = 0;

/** "main.js:120" dari alamat berkas atau jejak galat; alamat situsnya tidak ikut. */
export function placeOf(text, line) {
  const m = /\/js\/([a-z-]+\.js)(?::(\d+))?/.exec(String(text || ""));
  return m ? `${m[1]}:${line || m[2] || 0}` : "";
}
/** Jalur tanpa nomor dan tanpa isi pencarian: /api/events/:/delete */
export const pathOf = (path) => String(path).split("?")[0].split("/").map((p) => (/^[a-z][a-z.-]{0,19}$/.test(p) || !p ? p : ":")).join("/");

export function add(kind, name, place) {
  const page = /^#\/([a-z]+)/.exec(globalThis.location?.hash || "")?.[1] || "home";
  const version = globalThis.document?.querySelector('meta[name="app-version"]')?.content || "";
  const item = { kind, name, place, page, version };
  const key = [kind, name, place].join();
  if (seen.size >= MOST || seen.has(key)) return;
  seen.add(key);
  waiting.push(item);
  plan();
}
function plan() {
  if (waiting.length && csrfToken()) timer ||= setTimeout(send, 3000);
}
async function send() {
  timer = 0;
  const items = waiting.splice(0, 5);
  try {
    // fetch langsung, bukan call(): laporan yang gagal tidak boleh melaporkan dirinya sendiri
    await fetch("/api/client-error", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken() }, body: JSON.stringify({ items }), signal: AbortSignal.timeout(10000) });
  } catch {
    return; // tanpa sinyal: dibuang
  }
  plan();
}

watchCalls((path, name) => (path ? add("request", name, pathOf(path)) : plan()));
globalThis.window?.addEventListener("error", (ev) => add("error", ev.error?.name || "Error", placeOf(ev.filename, ev.lineno)));
globalThis.window?.addEventListener("unhandledrejection", (ev) => add("promise", ev.reason?.name || "Error", placeOf(ev.reason?.stack)));
