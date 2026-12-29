// Antrean catatan. Setiap catatan disimpan di HP dulu, baru dikirim, jadi sinyal putus di tengah
// jalan tidak menghilangkan apa pun. Nomor `id` ikut dikirim; server menyimpannya bersama catatan
// dalam satu transaksi sehingga kiriman ulang tidak pernah menjadi dua catatan.
//
// Satu kunci penyimpanan per catatan: dua tab yang terbuka tidak saling menimpa.

const PREFIX = "fams.q.";

/** Hasil kirim: sent | later (coba lagi nanti) | refused (perlu dilihat orang). */
export function classify(error) {
  if (!error) return "sent";
  if (error.network || error.status >= 500 || error.status === 429) return "later";
  if (error.status === 401 || error.status === 403 || error.code === "identity_required") return "later";
  return "refused";
}

export function createQueue({ storage, send, uuid, now, onChange = () => {}, onDelivered = () => {} }) {
  let running = null;
  const awaited = new Set(); // catatan yang hasilnya ditunggu layar
  const results = new Map();

  function keys() {
    return Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k) => k?.startsWith(PREFIX));
  }

  function list() {
    const items = [];
    for (const k of keys()) {
      try {
        items.push(JSON.parse(storage.getItem(k)));
      } catch {
        storage.removeItem(k); // isi rusak tidak boleh menghentikan antrean
      }
    }
    return items.sort((a, b) => a.queued_at - b.queued_at || a.occurred_at - b.occurred_at);
  }

  const save = (item) => storage.setItem(PREFIX + item.id, JSON.stringify(item));

  function add(kind, data, { occurredAt, actor }) {
    const item = {
      id: uuid(), kind, data, occurred_at: occurredAt, actor_id: actor?.id ?? null, actor_name: actor?.name ?? "",
      queued_at: now(), error: "",
    };
    save(item);
    onChange();
    return item;
  }

  function remove(id) {
    storage.removeItem(PREFIX + id);
    onChange();
  }

  function retry(id) {
    const item = list().find((i) => i.id === id);
    if (item) save({ ...item, error: "" });
    return flush();
  }

  async function run() {
    let stop = null;
    for (const item of list()) {
      if (item.error) continue;
      if (storage.getItem(PREFIX + item.id) === null) continue; // dibatalkan saat menunggu giliran
      const body = { client_id: item.id, kind: item.kind, occurred_at: item.occurred_at, ...item.data };
      if (item.actor_id != null) body.actor_id = item.actor_id;
      let reply = null;
      let error = null;
      try {
        reply = await send(body);
      } catch (e) {
        error = e;
      }
      const outcome = classify(error);
      if (outcome === "sent") {
        remove(item.id);
        if (awaited.has(item.id)) results.set(item.id, reply);
        else onDelivered(item, reply);
      } else if (outcome === "later") {
        stop = error;
        break;
      } else if (storage.getItem(PREFIX + item.id) !== null) {
        save({ ...item, error: error.message || "Ditolak server" });
        onChange();
      }
    }
    return stop;
  }

  /** Kirim semua yang menunggu. Panggilan yang bersamaan memakai putaran yang sama. */
  function flush() {
    running ??= run().finally(() => (running = null));
    return running;
  }

  /** Tambahkan lalu kirim; menunggu nasib catatan ini saja. */
  async function submit(kind, data, opts) {
    const item = add(kind, data, opts);
    awaited.add(item.id);
    await flush();
    // Putaran yang sudah berjalan mungkin dimulai sebelum catatan ini ada
    if (storage.getItem(PREFIX + item.id) !== null && !list().find((i) => i.id === item.id)?.error) await flush();
    awaited.delete(item.id);
    if (results.has(item.id)) {
      const reply = results.get(item.id);
      results.delete(item.id);
      return { state: "sent", id: item.id, reply };
    }
    const left = list().find((i) => i.id === item.id);
    return left?.error ? { state: "refused", id: item.id, error: left.error } : { state: "waiting", id: item.id };
  }

  return { add, list, remove, retry, flush, submit, clear: () => keys().forEach((k) => storage.removeItem(k)) };
}
