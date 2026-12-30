// Penyimpan kerangka aplikasi. Hanya berkas dalam ASSETS yang dilayani dari HP.
// /api tidak pernah disentuh: tidak ada jawaban data keluarga yang tersimpan di cache.
// Dua baris berikut ditulis oleh `npm run stamp`.
const VERSION = "43f42dcae930";
const ASSETS = ["/","/app.css","/fonts/nunito.woff2","/icons/apple-touch-icon.png","/icons/icon-192.png","/icons/icon-32.png","/icons/icon-512.png","/icons/icon-maskable-512.png","/js/api.js","/js/care.js","/js/chat.js","/js/custom.js","/js/extra.js","/js/format.js","/js/forms.js","/js/health-texts.js","/js/icons.js","/js/look.js","/js/main.js","/js/pages.js","/js/photo-sheets.js","/js/queue.js","/js/report.js","/js/sheets.js","/js/state.js","/js/temperature.js","/js/theme.js","/js/ui.js","/js/uploads.js","/js/views.js","/manifest.webmanifest"];

const CACHE = `fams-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((url) => new Request(url, { cache: "reload" })))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name.startsWith("fams-") && name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "activate") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = request.mode === "navigate" && url.pathname === "/index.html" ? "/" : url.pathname;
  if (!ASSETS.includes(path)) return;
  event.respondWith(caches.open(CACHE).then(async (c) => (await c.match(path)) || fetch(request)));
});
