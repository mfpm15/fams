import assert from "node:assert/strict";
import test, { mock } from "node:test";

mock.timers.enable({ apis: ["setTimeout"] });
const sent = [];
let status = 200;
globalThis.fetch = async (url, opts) => {
  if (url === "/api/client-error") {
    sent.push({ body: JSON.parse(opts.body), token: opts.headers["X-CSRF-Token"] });
    if (status === 0) throw new TypeError("putus");
    return new Response("{}");
  }
  if (status === 0) throw Object.assign(new Error("lama"), { name: "TimeoutError" });
  return new Response("<html>rahasia</html>", { status });
};
const api = await import("../public/js/api.js");
const report = await import("../public/js/report.js");
const flush = async () => { mock.timers.tick(3000); await new Promise((ok) => setImmediate(ok)); };

test("laporan hanya memuat jenis, tempat, halaman, dan versi, dan menunggu sampai sudah masuk", async () => {
  status = 502;
  await api.call("/api/events/123/delete?nama=ayah").catch(() => {});
  await flush();
  assert.equal(sent.length, 0); // belum masuk
  api.setCsrf("abc");
  await flush();
  assert.deepEqual(sent, [{ token: "abc", body: { items: [{ kind: "request", name: "502", place: "/api/events/:/delete", page: "home", version: "" }] } }]);
});

test("galat yang sama dikirim sekali, dan penolakan biasa tidak dilaporkan", async () => {
  sent.length = 0;
  await api.call("/api/events/999/delete").catch(() => {});
  status = 400;
  await api.call("/api/log").catch(() => {});
  await flush();
  assert.equal(sent.length, 0);
});

test("tanpa sinyal laporannya dibuang, tidak melaporkan dirinya sendiri, dan jumlahnya dibatasi", async () => {
  sent.length = 0;
  status = 0;
  await api.call("/api/home").catch(() => {});
  await flush();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].body.items[0].name, "lama");
  await flush();
  assert.equal(sent.length, 1);
  status = 200;
  for (let i = 0; i < 40; i += 1) report.add("error", "TypeError", `main.js:${i}`);
  for (let i = 0; i < 10; i += 1) await flush();
  assert.equal(sent.slice(1).flatMap((s) => s.body.items).length, 8); // 10 jenis selama aplikasi terbuka, dua sudah terpakai
});

test("tempat galat tidak memuat alamat situs", () => {
  assert.equal(report.placeOf("https://situs.example/js/main.js", 12), "main.js:12");
  assert.equal(report.placeOf("render@https://situs.example/js/pages.js:40:7\nx"), "pages.js:40");
  assert.equal(report.placeOf("TypeError: nama bayi"), "");
  assert.equal(report.pathOf("/api/memories/0a1b-22/thumb"), "/api/memories/:/thumb");
});
