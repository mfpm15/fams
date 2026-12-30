// Tulis daftar berkas dan sidik isinya ke sw.js supaya HP mengambil versi baru secara utuh.
// `node tools/stamp.mjs --check` hanya memeriksa.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public", import.meta.url));
const skip = new Set(["sw.js", "fonts/OFL.txt", "_headers", "_redirects"]);
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => relative(root, join(f.parentPath, f.name)).replaceAll("\\", "/"))
  .filter((f) => !skip.has(f))
  .sort();

const TAG = /(<meta name="app-version" content=")[^"]*(">)/; // nomor yang ikut di laporan galat; tidak ikut dihitung

export function stamp() {
  const path = join(root, "sw.js");
  const before = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  const page = join(root, "index.html");
  const pageBefore = readFileSync(page, "utf8").replaceAll("\r\n", "\n");
  if (!TAG.test(pageBefore)) throw new Error("index.html tidak punya app-version");
  const hash = createHash("sha256");
  for (const f of files) {
    const raw = readFileSync(join(root, f));
    hash.update(f).update(/\.(png|woff2)$/.test(f) ? raw : raw.toString("utf8").replaceAll("\r\n", "\n").replace(TAG, "$1$2"));
  }
  hash.update(before.replace(/^const (VERSION|ASSETS) = .*$/gm, ""));
  const assets = ["/", ...files.filter((f) => f !== "index.html").map((f) => `/${f}`)];
  const version = hash.digest("hex").slice(0, 12);
  const after = before
    .replace(/^const VERSION = .*$/m, `const VERSION = "${version}";`)
    .replace(/^const ASSETS = .*$/m, `const ASSETS = ${JSON.stringify(assets)};`);
  return [{ path, before, after }, { path: page, before: pageBefore, after: pageBefore.replace(TAG, `$1${version}$2`) }];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stale = stamp().filter((f) => f.before !== f.after);
  if (!stale.length) console.log("sw.js sudah cocok");
  else if (process.argv.includes("--check")) {
    console.error("sw.js belum cocok dengan isi public/. Jalankan: npm run stamp");
    process.exit(1);
  } else {
    for (const f of stale) writeFileSync(f.path, f.after);
    console.log("sw.js diperbarui");
  }
}
