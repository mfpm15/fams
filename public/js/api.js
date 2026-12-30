// Panggilan ke /api. Jawaban tidak pernah disimpan; hanya dipegang di memori selama aplikasi terbuka.

export class ApiError extends Error {
  constructor(message, { status = 0, code = "", network = false, data = {} } = {}) {
    super(message);
    Object.assign(this, { status, code, network, data });
  }
}

let csrf = "";
let watcher = null; // laporan galat (report.js); api.js sendiri tidak tahu isinya
export const watchCalls = (fn) => (watcher = fn);
export const csrfToken = () => csrf;
export const setCsrf = (value) => {
  csrf = value || "";
  if (csrf) watcher?.("", "");
};

async function once(path, { method, body, form, raw, timeout }) {
  const headers = { Accept: "application/json" };
  if (method !== "GET") headers["X-CSRF-Token"] = csrf;
  if (body) headers["Content-Type"] = "application/json";
  let res;
  try {
    res = await fetch(path, {
      method, headers, body: raw || form || (body ? JSON.stringify(body) : undefined),
      credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(timeout),
    });
  } catch (e) {
    if (navigator.onLine !== false) watcher?.(path, e?.name === "TimeoutError" ? "lama" : "putus");
    throw new ApiError("Belum tersambung ke server", { network: true });
  }
  if (res.status >= 500) watcher?.(path, String(res.status));
  let data = null;
  try {
    data = await res.json();
  } catch {
    // Alamat yang tidak dikenal server bukan masalah sinyal
    if (res.status === 404) throw new ApiError("Server belum mengenal bagian ini.", { status: 404, code: "not_found" });
    // Halaman galat dari perantara (bukan dari server kita) diperlakukan seperti sinyal putus
    throw new ApiError("Server belum bisa dihubungi", { status: res.status, network: true });
  }
  if (!res.ok) throw new ApiError(data.error || "Permintaan ditolak", { status: res.status, code: data.code, data });
  return data;
}

export async function call(path, { method = "GET", body, form, raw, timeout = 15000 } = {}) {
  const opts = { method, body, form, raw, timeout };
  try {
    return await once(path, opts);
  } catch (e) {
    if (e.code !== "bad_csrf") throw e;
    setCsrf((await once("/api/session", { method: "GET", timeout })).csrf);
    return once(path, opts);
  }
}

/** Ambil berkas (CSV, halaman ringkasan) sebagai Response mentah. */
export async function download(path) {
  let res;
  try {
    res = await fetch(path, { credentials: "same-origin", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(20000) });
  } catch {
    throw new ApiError("Belum tersambung ke server", { network: true });
  }
  // Sesi habis: jalur ekspor lama mengalihkan ke halaman masuk
  if (res.type === "opaqueredirect") throw new ApiError("Belum masuk", { status: 401, code: "login_required" });
  if (!res.ok) throw new ApiError("Berkas belum bisa diambil", { status: res.status, network: res.status >= 500 });
  return res;
}

export const post = (path, body = {}, opts = {}) => call(path, { method: "POST", body, ...opts });

export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}
