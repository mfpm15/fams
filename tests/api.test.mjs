import assert from "node:assert/strict";
import test from "node:test";
import { call } from "../public/js/api.js";

const answer = (status, body) => (globalThis.fetch = async () => new Response(body, { status }));
const fails = (path = "/api/x") => call(path).then(() => assert.fail("harus gagal"), (e) => ({ status: e.status, network: e.network, code: e.code }));

test("galat server, alamat tak dikenal, dan sinyal putus dibedakan", async () => {
  answer(400, JSON.stringify({ error: "Ditolak", code: "invalid" }));
  assert.deepEqual(await fails(), { status: 400, network: false, code: "invalid" });
  answer(404, "404: Not Found"); // server lama belum punya jalurnya: bukan masalah sinyal
  assert.deepEqual(await fails(), { status: 404, network: false, code: "not_found" });
  answer(502, "<html>Bad Gateway</html>");
  assert.deepEqual(await fails(), { status: 502, network: true, code: "" });
  globalThis.fetch = async () => { throw new TypeError("putus"); };
  assert.deepEqual(await fails(), { status: 0, network: true, code: "" });
});
