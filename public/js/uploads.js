// Unggah berkas asli ke arsip, sepotong demi sepotong. Berkas disimpan di HP sampai Drive menerimanya,
// jadi sinyal putus atau aplikasi ditutup hanya menunda. Nomor `id` membuat kiriman ulang tetap satu berkas.
//
// Potongan dikirim langsung ke sesi Google. Bila dua kali tidak sampai padahal server terjangkau, sisanya lewat server.

const UNIT = 256 * 1024;
export const DIRECT_PART = 16 * UNIT; // 4 MB

// Banyak browser tidak mengenali HEIC dan mengosongkan jenisnya; tanpa ini fotonya ditolak server
const TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif", heic: "image/heic", heif: "image/heif", mp4: "video/mp4", m4v: "video/x-m4v", mov: "video/quicktime", webm: "video/webm", "3gp": "video/3gpp" };
export const typeOf = (file) => file.type || TYPES[String(file.name || "").split(".").pop().toLowerCase()] || "";

/** Tempat menyimpan berkas yang belum selesai. */
export function browserStore() {
  const open = () =>
    new Promise((ok, no) => {
      const r = indexedDB.open("fams-uploads", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "id" });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  const act = async (mode, fn) => {
    const db = await open();
    try {
      return await new Promise((ok, no) => {
        const t = db.transaction("files", mode);
        const r = fn(t.objectStore("files"));
        t.oncomplete = () => ok(r?.result);
        t.onerror = t.onabort = () => no(t.error);
      });
    } finally {
      db.close();
    }
  };
  return {
    all: () => act("readonly", (s) => s.getAll()),
    put: (item) => act("readwrite", (s) => s.put(item)),
    remove: (id) => act("readwrite", (s) => s.delete(id)),
    clear: () => act("readwrite", (s) => s.clear()),
  };
}

export function createUploads({ store, start, progress, part, direct, thumb, uuid, onChange = () => {}, onDone = () => {} }) {
  const items = new Map(); // id -> { id, file, meta, sent, state: waiting|sending|failed, error }
  let useDirect = true;
  let missed = 0; // kiriman langsung berturut-turut yang tidak sampai
  let running = null;

  const list = () => [...items.values()];
  const mark = (item, patch) => {
    Object.assign(item, patch);
    onChange();
  };

  async function load() {
    for (const saved of await store.all().catch(() => [])) if (!items.has(saved.id)) items.set(saved.id, { ...saved, sent: 0, state: "waiting", error: "" });
    onChange();
  }

  async function add(file, meta) {
    const item = { id: uuid(), file, meta, sent: 0, state: "waiting", error: "" };
    items.set(item.id, item);
    onChange();
    // Penyimpanan penuh atau ditutup: tetap dikirim, hanya tidak bertahan bila aplikasi ditutup
    await store.put({ id: item.id, file, meta }).catch(() => {});
    run();
    return item.id;
  }

  async function sendOne(item) {
    const { file } = item;
    let at = await start({ id: item.id, name: file.name || "foto", mime: typeOf(file), size: file.size, ...item.meta });
    let lost = 0;
    while (!at.done) {
      mark(item, { sent: at.offset });
      if (!items.has(item.id)) return; // dibatalkan
      const before = at.offset;
      if (useDirect && at.upload_url) {
        const end = Math.min(file.size, before + DIRECT_PART);
        // Gagal di sini bisa berarti sinyal putus atau browser menolak alamat Google. Bila sinyal putus,
        // progress ikut gagal dan unggahan menunggu, jadi jalur langsung tidak ikut dimatikan.
        await direct(at.upload_url, file.slice(before, end), `bytes ${before}-${end - 1}/${file.size}`).catch(() => {});
        at = await progress(item.id); // posisi sebenarnya hanya bisa dibaca server
        missed = at.done || at.offset > before ? 0 : missed + 1;
        if (missed >= 2) useDirect = false;
      } else {
        const url = at.upload_url;
        try {
          at = { upload_url: url, ...(await part(item.id, before, file.slice(before, Math.min(file.size, before + 4 * UNIT)))) };
        } catch (e) {
          if (e.code !== "session_gone" && e.code !== "bad_part") throw e;
          at = await progress(item.id);
        }
      }
      if (!at.done && at.offset <= before && (lost += 1) > 4) throw Object.assign(new Error("Unggahan tidak maju"), { network: true });
      if (at.offset > before) lost = 0;
    }
    mark(item, { sent: file.size });
    await thumb(item.id, file, item.meta).catch(() => {}); // album tetap jalan tanpa gambar kecil
    items.delete(item.id);
    await store.remove(item.id).catch(() => {});
    onChange();
    onDone(item);
  }

  async function loop() {
    for (const item of list()) {
      if (item.state === "failed") continue;
      mark(item, { state: "sending", error: "" });
      try {
        await sendOne(item);
      } catch (e) {
        const later = e.network || e.status >= 500 || e.status === 401 || e.status === 403 || e.code === "identity_required";
        mark(item, { state: later && e.code !== "archive_off" ? "waiting" : "failed", error: e.message || "" });
        if (later) return; // sinyal atau sesi bermasalah: yang lain juga menunggu
      }
    }
  }

  /** Kirim semua yang menunggu; panggilan bersamaan memakai putaran yang sama. */
  function run() {
    running ??= loop().finally(() => {
      running = null;
      if (list().some((i) => i.state === "waiting" && i.sent === 0 && !i.error)) run();
    });
    return running;
  }

  async function drop(id) {
    items.delete(id);
    onChange();
    await store.remove(id).catch(() => {});
  }
  function retry(id) {
    if (items.has(id)) mark(items.get(id), { state: "waiting", error: "" });
    return run();
  }
  return { add, list, load, run, drop, retry, clear: async () => { items.clear(); await store.clear().catch(() => {}); } };
}
