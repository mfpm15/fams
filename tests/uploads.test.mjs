import assert from "node:assert/strict";
import test from "node:test";
import { createUploads, typeOf } from "../public/js/uploads.js";

const UNIT = 256 * 1024;
const tick = () => new Promise((r) => setTimeout(r, 5));

/** Arsip tiruan: satu berkas per id, bisa putus, bisa menolak jalur langsung. */
function archive({ directWorks = true } = {}) {
  const a = { got: new Map(), files: new Set(), direct: 0, relay: 0, cut: 0, starts: [], thumbs: 0 };
  const size = new Map();
  const at = (id) => {
    const offset = a.got.get(id) ?? 0;
    if (offset === size.get(id)) a.files.add(id);
    return { done: offset === size.get(id), offset, upload_url: `sesi:${id}` };
  };
  const take = (id, offset, blob) => {
    if (a.cut > 0 && (a.cut -= 1) === 0) throw Object.assign(new Error("putus"), { network: true });
    assert.equal(offset, a.got.get(id) ?? 0, "potongan harus menyambung");
    a.got.set(id, offset + blob.size);
  };
  a.api = {
    start: async (b) => { a.starts.push(b); size.set(b.id, b.size); return at(b.id); },
    progress: async (id) => at(id),
    part: async (id, offset, blob) => { a.relay += 1; take(id, offset, blob); return at(id); },
    direct: async (url, blob, range) => { a.direct += 1; if (!directWorks) throw new TypeError("CORS"); take(url.slice(5), Number(/bytes (\d+)-/.exec(range)[1]), blob); },
    thumb: async () => { a.thumbs += 1; },
  };
  return a;
}
function disk() {
  const m = new Map();
  return { m, all: async () => [...m.values()], put: async (i) => void m.set(i.id, i), remove: async (id) => void m.delete(id), clear: async () => m.clear() };
}
let n = 0;
const make = (a, store, extra = {}) => createUploads({ store, uuid: () => `u${++n}`, ...a.api, ...extra });
const file = (bytes) => Object.assign(new Blob([new Uint8Array(bytes)], { type: "video/mp4" }), { name: "a.mp4" });

test("langsung ke Google, lalu dibersihkan dari HP", async () => {
  const a = archive();
  const store = disk();
  const done = [];
  const u = make(a, store, { onDone: (i) => done.push(i.id) });
  await u.add(file(20 * 1024 * 1024), { category: "harian" });
  await u.run();
  assert.deepEqual([a.files.size, a.relay, a.direct, a.thumbs, done.length, store.m.size, u.list().length], [1, 0, 5, 1, 1, 0, 0]);
});

test("browser menolak jalur langsung: otomatis lewat server, potongan kelipatan 256 KB", async () => {
  const a = archive({ directWorks: false });
  const u = make(a, disk());
  await u.add(file(9 * UNIT + 5), { category: "harian" });
  await u.run();
  await u.add(file(100), { category: "harian" });
  await u.run();
  assert.deepEqual([a.files.size, a.direct, a.relay], [2, 2, 4]); // dicoba dua kali, lalu tidak lagi
});

test("putus di tengah, aplikasi ditutup, lalu dilanjutkan tanpa berkas kedua", async () => {
  const a = archive({ directWorks: false });
  const store = disk();
  a.cut = 3;
  const u = make(a, store);
  await u.add(file(12 * UNIT), { category: "harian" });
  await u.run();
  assert.equal(u.list()[0].state, "waiting");
  assert.equal(store.m.size, 1);
  const before = [...a.got.values()][0];
  assert.ok(before > 0 && before < 12 * UNIT);
  const reopened = make(a, store);
  await reopened.load();
  await reopened.run();
  assert.equal(a.files.size, 1);
  assert.equal(new Set(a.starts.map((s) => s.id)).size, 1);
  assert.equal(store.m.size, 0);
});

test("ditolak server tidak menghalangi berkas lain dan bisa dicoba lagi", async () => {
  const a = archive();
  const real = a.api.start;
  a.api.start = async (b) => { if (b.category === "salah") throw Object.assign(new Error("Jenis tidak dikenal"), { status: 400 }); return real(b); };
  const u = make(a, disk());
  await u.add(file(10), { category: "salah" });
  await u.add(file(10), { category: "harian" });
  await u.run();
  await tick();
  assert.equal(a.files.size, 1);
  assert.deepEqual(u.list().map((i) => [i.state, i.error]), [["failed", "Jenis tidak dikenal"]]);
  await u.drop(u.list()[0].id);
  assert.equal(u.list().length, 0);
});

test("unggahan yang tidak maju berhenti, bukan berputar selamanya", async () => {
  const a = archive();
  a.api.direct = async () => {};
  const u = make(a, disk());
  await u.add(file(10), { category: "harian" });
  await u.run();
  assert.deepEqual([a.files.size, a.relay], [1, 1]); // jalur langsung diam saja: dilanjutkan server
  a.api.part = async (id) => ({ done: false, offset: 0, upload_url: `sesi:${id}` });
  const stuck = make(a, disk());
  await stuck.add(file(10), { category: "harian" });
  await stuck.run();
  assert.equal(stuck.list()[0].state, "waiting");
});

test("sinyal putus saat mengirim langsung tidak mematikan jalur langsung", async () => {
  const a = archive();
  let offline = false;
  const { direct, progress, start } = a.api;
  const net = (fn) => async (...x) => { if (offline) throw Object.assign(new TypeError("putus"), { network: true }); return fn(...x); };
  Object.assign(a.api, { progress: net(progress), start: net(start), direct: async (...x) => { if (a.direct === 2) offline = true; return net(direct)(...x); } });
  const u = make(a, disk());
  await u.add(file(20 * 1024 * 1024), { category: "harian" });
  await u.run();
  assert.equal(u.list()[0].state, "waiting");
  offline = false;
  a.direct = 3;
  await u.run();
  assert.deepEqual([a.files.size, a.relay], [1, 0]);
});

test("jenis berkas dikenali dari namanya bila browser mengosongkannya", () => {
  assert.equal(typeOf({ type: "", name: "IMG_0001.HEIC" }), "image/heic");
  assert.equal(typeOf({ type: "", name: "IMG_0002.MOV" }), "video/quicktime");
  assert.equal(typeOf({ type: "image/png", name: "a.heic" }), "image/png");
  assert.equal(typeOf({ type: "", name: "surat.pdf" }), "");
});
