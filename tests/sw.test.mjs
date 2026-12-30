import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { apiRedirect } from "../plugins/api-proxy/rule.js";
import * as plugin from "../plugins/api-proxy/index.js";
import { stamp } from "../tools/stamp.mjs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/** Jalankan sw.js dengan caches dan fetch tiruan. */
async function boot({ online = true } = {}) {
  const stores = new Map([["fams-lama", new Map()], ["milik-lain", new Map()]]);
  const net = [];
  const key = (r) => new URL(typeof r === "string" ? r : r.url, "https://fams.test").pathname;
  const fetchFake = async (r) => {
    net.push(key(r));
    if (!ctx.online) throw new TypeError("putus");
    return { from: "net", path: key(r) };
  };
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return { match: async (r) => m.get(key(r)), addAll: async (rs) => { for (const r of rs) m.set(key(r), { ...(await fetchFake(r)), from: "cache" }); } };
  };
  const on = {};
  const ctx = {
    online, URL, console, fetch: fetchFake,
    Request: class { constructor(url) { this.url = new URL(url, "https://fams.test").href; } },
    caches: { open, keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k) },
  };
  ctx.self = { addEventListener: (k, fn) => (on[k] = fn), location: { origin: "https://fams.test" }, clients: { claim: async () => {} }, skipWaiting() {} };
  vm.runInNewContext(read("public/sw.js"), ctx);
  const life = async (name) => { let p; on[name]({ waitUntil: (x) => (p = x) }); await p; };
  const get = async (path, { method = "GET", mode = "cors" } = {}) => {
    let answer = null;
    on.fetch({ request: { url: `https://fams.test${path}`, method, mode }, respondWith: (p) => (answer = p) });
    return answer ? await answer : "tidak disentuh";
  };
  return { ctx, stores, net, life, get };
}

test("kerangka terbuka tanpa jaringan dan versi lama dibersihkan", async () => {
  const sw = await boot();
  await sw.life("install");
  await sw.life("activate");
  assert.ok(!sw.stores.has("fams-lama") && sw.stores.has("milik-lain"));
  sw.ctx.online = false;
  for (const path of ["/", "/?a=1", "/js/main.js", "/app.css", "/fonts/nunito.woff2"]) assert.equal((await sw.get(path, { mode: path[1] === "?" || path === "/" ? "navigate" : "cors" })).from, "cache", path);
});

test("/api tidak pernah disentuh atau disimpan", async () => {
  const sw = await boot();
  await sw.life("install");
  for (const path of ["/api/home", "/api/session", "/api/day?date=2026-01-01", "/api/export/csv"]) {
    assert.equal(await sw.get(path), "tidak disentuh");
    assert.equal(await sw.get(path, { mode: "navigate" }), "tidak disentuh");
  }
  assert.equal(await sw.get("/", { method: "POST" }), "tidak disentuh");
  for (const m of sw.stores.values()) assert.ok([...m.keys()].every((k) => !k.startsWith("/api")));
});

test("daftar berkas di sw.js cocok dengan isi public/", () => {
  for (const { before, after } of stamp()) assert.equal(before, after, "jalankan: npm run stamp");
});

test("modul layar pertama diminta sejak awal; sisanya hanya lewat extra.js, dan semuanya tetap ada tanpa sinyal", () => {
  const html = read("public/index.html");
  const need = (f, seen = new Set()) => {
    if (seen.has(f)) return seen;
    seen.add(f);
    for (const m of read(`public/js/${f}`).matchAll(/^(?:import|export)[^;]*? from "\.\/([\w-]+\.js)";|^import "\.\/([\w-]+\.js)";/gm)) need(m[1] || m[2], seen);
    return seen;
  };
  const first = need("main.js");
  for (const f of first) assert.ok(html.includes(`/js/${f}"`), `${f} belum diminta di index.html`);
  const later = readdirSync(new URL("../public/js", import.meta.url)).filter((f) => !first.has(f) && f !== "theme.js");
  assert.deepEqual(later.sort(), ["care.js", "chat.js", "custom.js", "extra.js", "forms.js", "pages.js", "photo-sheets.js"]);
  for (const f of later) assert.ok(!html.includes(`/js/${f}"`) && need("extra.js").has(f), f);
  const listed = JSON.parse(/^const ASSETS = (.*);$/m.exec(read("public/sw.js"))[1]);
  for (const f of [...first, ...later]) assert.ok(listed.includes(`/js/${f}`), f);
});

test("aturan proxy butuh alamat dan rahasia, dan selalu bertanda tangan", () => {
  const ok = { API_ORIGIN: "https://server.example/", PWA_PROXY_SECRET: "x".repeat(32) };
  assert.deepEqual(apiRedirect(ok), { from: "/api/*", to: "https://server.example/api/:splat", status: 200, force: true, signed: "PWA_PROXY_SECRET" });
  assert.deepEqual(Object.keys(plugin), ["onPreBuild"], "Netlify menolak ekspor lain");
  for (const bad of [{ ...ok, API_ORIGIN: "" }, { ...ok, API_ORIGIN: "http://server.example" }, { ...ok, PWA_PROXY_SECRET: "pendek" }]) assert.throws(() => apiRedirect(bad));
});

test("tidak ada alamat server, IP publik, atau kata sandi di berkas yang diunggah", () => {
  const files = ["netlify.toml", ".env.example", "plugins/api-proxy/index.js", "plugins/api-proxy/rule.js", "public/index.html", "public/sw.js", ...readdirSync(new URL("../public/js", import.meta.url)).map((f) => `public/js/${f}`)];
  for (const f of files) assert.doesNotMatch(read(f), /\.ts\.net|\b(?!127\.)(?:\d{1,3}\.){3}\d{1,3}\b|\d{8,}:[\w-]{30,}/, f);
});
