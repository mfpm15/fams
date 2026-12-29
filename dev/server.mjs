// Server lokal: berkas public/ dengan header dari netlify.toml + penerus /api.
// Meniru Netlify: satu alamat di browser, tanda tangan bila PWA_PROXY_SECRET diisi, batas 26 detik.
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = fileURLToPath(new URL("../public", import.meta.url));
const port = Number(process.env.PORT || 4310);
// Cookie berlaku untuk semua port di satu alamat. HOST=127.0.0.3 memisahkan percobaan dari aplikasi keluarga di laptop.
const host = process.env.HOST || "127.0.0.1";
const target = new URL(process.env.API_ORIGIN || "http://127.0.0.1:8099");
// Untuk mencoba jalur unggah langsung dengan Drive tiruan: EXTRA_CONNECT=http://127.0.0.1:8098
const extra = process.env.EXTRA_CONNECT ? ` ${process.env.EXTRA_CONNECT}` : "";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8" };

const rules = readFileSync(new URL("../netlify.toml", import.meta.url), "utf8").split("[[headers]]").slice(1).map((block) => ({
  prefix: /for = "(.*?)\*"/.exec(block)[1],
  headers: [...block.matchAll(/^\s+([\w-]+) = "(.*)"$/gm)].filter((m) => m[1] !== "for").map((m) => [m[1], m[2]]),
}));

function sign() {
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ iss: "netlify", exp: Math.floor(Date.now() / 1000) + 60 })}`;
  return `${head}.${createHmac("sha256", process.env.PWA_PROXY_SECRET).update(head).digest("base64url")}`;
}

createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname.startsWith("/api/")) {
    const headers = { ...req.headers, host: target.host };
    if (process.env.PWA_PROXY_SECRET) Object.assign(headers, { "x-nf-sign": sign(), "x-nf-client-connection-ip": req.socket.remoteAddress });
    const up = httpRequest({ host: target.hostname, port: target.port, path: req.url, method: req.method, headers, timeout: 26000 }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on("timeout", () => up.destroy());
    up.on("error", () => !res.headersSent && res.writeHead(502, { "Content-Type": "text/html" }).end("Bad Gateway"));
    req.pipe(up);
    return;
  }
  // Alat pemeriksa tampilan dari luar repo, hanya bila diminta: AUDIT=C:/folder-alat
  if (process.env.AUDIT && ["/periksa-tampilan.js", "/lembar.html", "/lembar.js"].includes(url.pathname)) {
    return res.writeHead(200, { "Content-Type": TYPES[extname(url.pathname)] }).end(readFileSync(join(process.env.AUDIT, url.pathname)));
  }
  const path = normalize(url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname));
  for (const r of rules) if (url.pathname.startsWith(r.prefix)) for (const [k, v] of r.headers) if (k !== "Strict-Transport-Security") res.setHeader(k, v.replace("connect-src 'self'", `connect-src 'self'${extra}`));
  if (process.env.AUDIT) {
    res.setHeader("Content-Security-Policy", String(res.getHeader("Content-Security-Policy")).replace("frame-ancestors 'none'", "frame-ancestors 'self'"));
    res.removeHeader("X-Frame-Options");
  }
  try {
    if (!join(root, path).startsWith(root)) throw new Error("di luar public/");
    res.setHeader("Content-Type", TYPES[extname(path)] || "application/octet-stream");
    let body = readFileSync(join(root, path));
    // Netlify memampatkan teks; ditiru supaya ukuran waktu buka di sini mirip
    if (/^(text|application\/manifest)/.test(TYPES[extname(path)] || "") && /gzip/.test(req.headers["accept-encoding"] || "")) {
      body = gzipSync(body);
      res.setHeader("Content-Encoding", "gzip");
    }
    res.end(body);
  } catch {
    res.writeHead(404).end("Tidak ada");
  }
}).listen(port, host, () => console.log(`http://${host}:${port} -> ${target.origin}`));
