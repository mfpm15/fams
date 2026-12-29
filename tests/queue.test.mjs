import assert from "node:assert/strict";
import test from "node:test";
import { classify, createQueue } from "../public/js/queue.js";

class Store {
  m = new Map();
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.get(k) ?? null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

/** Server tiruan: menyimpan sekali per client_id, seperti server sungguhan. */
function server() {
  const saved = new Map();
  const s = { saved, mode: "ok", calls: 0 };
  s.send = async (body) => {
    s.calls += 1;
    await null;
    if (s.mode === "down") throw Object.assign(new Error("putus"), { network: true });
    if (s.mode === "refuse") throw Object.assign(new Error("Jam tidak valid"), { status: 400 });
    const duplicate = saved.has(body.client_id);
    if (!duplicate) saved.set(body.client_id, body);
    if (s.mode === "lost") throw Object.assign(new Error("jawaban hilang"), { network: true });
    return { event_id: [...saved.keys()].indexOf(body.client_id) + 1, duplicate };
  };
  return s;
}
let n = 0;
function make(srv, storage = new Store(), extra = {}) {
  let t = 5000;
  return createQueue({ storage, send: srv.send, uuid: () => `uji-${++n}`, now: () => (t += 1), ...extra });
}
const MOM = { id: 2, name: "Bunda" };

test("offline: tersimpan, lalu terkirim sekali dengan jam dan pencatat asli", async () => {
  const srv = server();
  const store = new Store();
  srv.mode = "down";
  const q = make(srv, store);
  assert.equal((await q.submit("diaper", { wet: "yes", stool: "no" }, { occurredAt: 1000, actor: MOM })).state, "waiting");
  // Aplikasi ditutup dan dibuka lagi: antrean dibaca dari penyimpanan
  srv.mode = "ok";
  const reopened = make(srv, store);
  await reopened.flush();
  await reopened.flush();
  assert.equal(srv.saved.size, 1);
  const [body] = srv.saved.values();
  assert.deepEqual([body.occurred_at, body.actor_id, body.wet], [1000, 2, "yes"]);
  assert.equal(reopened.list().length, 0);
});

test("jawaban hilang di jalan: kiriman ulang memakai nomor yang sama", async () => {
  const srv = server();
  srv.mode = "lost";
  const q = make(srv);
  assert.equal((await q.submit("bottle", { ml: 60 }, { occurredAt: 1, actor: MOM })).state, "waiting");
  srv.mode = "ok";
  await q.flush();
  assert.equal(srv.saved.size, 1);
  assert.equal(q.list().length, 0);
});

test("dua tab dan panggilan bersamaan tidak menggandakan", async () => {
  const srv = server();
  const store = new Store();
  const a = make(srv, store);
  const b = make(srv, store);
  a.add("pump", { ml: 80 }, { occurredAt: 1, actor: MOM });
  await Promise.all([a.flush(), a.flush(), b.flush()]);
  assert.equal(srv.saved.size, 1);
  assert.equal(store.length, 0);
});

test("catatan yang ditambahkan saat pengiriman berjalan tetap terkirim", async () => {
  const srv = server();
  const q = make(srv);
  q.add("pump", {}, { occurredAt: 1, actor: MOM });
  const busy = q.flush();
  const second = await q.submit("pump", {}, { occurredAt: 2, actor: MOM });
  await busy;
  assert.equal(second.state, "sent");
  assert.equal(srv.saved.size, 2);
});

test("ditolak: tidak menghalangi yang lain dan tidak dikirim terus-menerus", async () => {
  const srv = server();
  const q = make(srv);
  srv.mode = "refuse";
  const bad = await q.submit("sleep", {}, { occurredAt: 1, actor: MOM });
  assert.deepEqual([bad.state, bad.error], ["refused", "Jam tidak valid"]);
  srv.mode = "ok";
  assert.equal((await q.submit("pump", {}, { occurredAt: 2, actor: MOM })).state, "sent");
  const calls = srv.calls;
  await q.flush();
  assert.equal(srv.calls, calls);
  assert.equal(q.list().length, 1);
});

test("hasil kiriman tertunda dilaporkan agar tanda bahaya tidak hilang", async () => {
  const srv = server();
  const seen = [];
  const q = make(srv, new Store(), { onDelivered: (item, reply) => seen.push([item.kind, reply.event_id]) });
  q.add("temperature", { temp: "38.5" }, { occurredAt: 1, actor: MOM });
  await q.flush();
  await q.submit("pump", {}, { occurredAt: 2, actor: MOM });
  assert.deepEqual(seen, [["temperature", 1]]);
});

test("isi rusak dibuang, kunci lain tidak tersentuh, clear hanya antrean", async () => {
  const srv = server();
  const store = new Store();
  store.setItem("fams.q.rusak", "{");
  store.setItem("fams.theme", "dark");
  const q = make(srv, store);
  q.add("pump", {}, { occurredAt: 1, actor: MOM });
  assert.equal(q.list().length, 1);
  q.clear();
  assert.deepEqual([...store.m.keys()], ["fams.theme"]);
});

test("sesi habis atau belum pilih nama menahan antrean, bukan membuangnya", () => {
  for (const e of [{ status: 401 }, { status: 403 }, { status: 409, code: "identity_required" }, { status: 503 }, { network: true }]) assert.equal(classify(e), "later");
  assert.equal(classify({ status: 409, code: "duplicate" }), "refused");
  assert.equal(classify(null), "sent");
});
