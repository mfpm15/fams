// Potongan tampilan yang dipakai berulang.
import { ago, clock, describe, duration, stopwatch, typeName } from "./format.js";
import { icon } from "./icons.js";
import { S, now } from "./state.js";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Teks yang memperbarui dirinya sendiri tanpa menggambar ulang layar. */
export const agoText = (ts) => `<span data-ago="${ts}">${ago(ts, now())}</span>`;
export const tickText = (t) =>
  `<span class="tick" data-tick="${t.state === "running" ? now() - t.elapsed : ""}" role="timer">${stopwatch(t.elapsed)}</span>`;

export function refreshClocks(root = document) {
  const t = now();
  for (const el of root.querySelectorAll("[data-ago]")) {
    const text = ago(Number(el.dataset.ago), t);
    if (el.textContent !== text) el.textContent = text;
  }
  for (const el of root.querySelectorAll('[data-tick]:not([data-tick=""])')) el.textContent = stopwatch(t - Number(el.dataset.tick));
}

export const blank = (name, title, text, extra = "") =>
  `<div class="blank">${icon(name)}<strong>${title}</strong><p>${text}</p>${extra}</div>`;

export const loading = (rows = 3) =>
  `<div class="ghosts" role="status" aria-label="Memuat">${'<div class="ghost"></div>'.repeat(rows)}</div>`;

export function eventRow(e, { showBy = true } = {}) {
  const d = describe(e);
  const time = e.at == null ? "jam ?" : clock(e.at, S.tz);
  const range = e.end_at && (d.key === "sleep" || d.key === "cry") ? `sampai ${clock(e.end_at, S.tz)}` : "";
  return `<button class="row t-${d.key}" data-act="event" data-id="${e.id}">
    <span class="dot">${icon(d.key)}</span>
    <span class="row-main"><b>${esc(d.title)}</b><small>${esc(d.detail || (showBy ? e.by : ""))}</small></span>
    <span class="row-side"><b>${time}</b><small>${range || (e.at ? agoText(e.at) : "")}</small></span>
  </button>`;
}

export function waitingRow(item) {
  const e = localEvent(item);
  const d = describe(e);
  return `<div class="row t-${d.key} waiting">
    <span class="dot">${icon(d.key)}</span>
    <span class="row-main"><b>${esc(d.title)}</b><small>${esc(item.error || [d.detail, "menunggu sinyal"].filter(Boolean).join(" · "))}</small></span>
    <span class="row-side"><b>${clock(item.occurred_at, S.tz)}</b>
      ${item.error ? `<button class="link" data-act="queue-retry" data-id="${item.id}">Coba lagi</button>` : ""}
      <button class="link" data-act="queue-drop" data-id="${item.id}">Hapus</button></span>
  </div>`;
}

/** Bentuk catatan di antrean sama seperti kejadian dari server supaya kalimatnya sama. */
export function localEvent({ kind, data, occurred_at, actor_name }) {
  const base = { at: occurred_at, end_at: data.end_at ?? null, by: actor_name, minutes: data.minutes ?? null, side: data.side };
  if (kind === "breast") return { ...base, type: "feeding", subtype: "DBF" };
  if (kind === "bottle") return { ...base, type: "feeding", subtype: data.milk, ml: data.ml ?? null };
  if (kind === "temperature") return { ...base, type: "temperature", temp_c: Number(String(data.temp).replace(",", ".")), site: data.site };
  if (kind === "sleep" || kind === "cry") return { ...base, type: kind, minutes: Math.floor((data.end_at - occurred_at) / 60) };
  return { ...base, type: kind, ml: data.ml ?? null, wet: data.wet, stool: data.stool };
}

const LANE = { sleep: 0, feeding: 1, diaper: 2 };
/** Pita 24 jam: tidur sebagai balok, menyusu/botol dan popok sebagai garis di jalurnya. */
export function ribbon(marks, start, { hours = false, current = null } = {}) {
  let out = "";
  for (const m of marks) {
    const lane = LANE[m.type];
    if (lane === undefined || m.at == null) continue;
    const x = Math.max(0, (m.at - start) / 60);
    const to = m.end_at ? Math.min(1440, (m.end_at - start) / 60) : x;
    if (x > 1440 || to < 0) continue;
    const wide = m.type === "sleep" ? Math.max(4, to - x) : 16;
    out += `<rect class="r-${m.type}" x="${x.toFixed(1)}" y="${lane * 12 + 1}" width="${wide.toFixed(1)}" height="10" rx="${m.type === "sleep" ? 4 : 3}"/>`;
  }
  if (current != null) {
    const x = Math.min(1440, Math.max(0, (current - start) / 60));
    out += `<rect class="r-now" x="${x.toFixed(1)}" y="0" width="4" height="36"/>`;
  }
  const grid = [360, 720, 1080].map((x) => `<rect class="r-grid" x="${x}" y="0" width="2" height="36"/>`).join("");
  return `<div class="ribbon"><svg viewBox="0 0 1440 36" preserveAspectRatio="none" role="img" aria-label="Pola 24 jam: tidur, minum, popok">${grid}${out}</svg>
    ${hours ? '<div class="hours" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>' : ""}</div>`;
}

export function totalsLine(t) {
  const bits = [];
  const feeds = t.breastfeeds + t.bottles;
  if (feeds) bits.push(`<span class="t-breast">${feeds}× minum</span>`);
  if (t.bottle_ml) bits.push(`<span class="t-bottle">${Math.round(t.bottle_ml)} ml</span>`);
  if (t.diaper_changes) bits.push(`<span class="t-diaper">${t.diaper_changes} popok</span>`);
  if (t.sleep_minutes) bits.push(`<span class="t-sleep">${duration(t.sleep_minutes)} tidur</span>`);
  return bits.length ? `<div class="totals">${bits.join("")}</div>` : "";
}

export const segments = (act, chosen, options) =>
  `<div class="seg" role="tablist" aria-label="Bagian halaman ini">${options
    .map(([k, label]) => `<button role="tab" aria-selected="${k === chosen}" data-act="${act}" data-value="${k}">${label}</button>`)
    .join("")}</div>`;

export const sources = (list) =>
  list?.length ? `<details class="sources"><summary>Sumber</summary><ul>${list.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a></li>`).join("")}</ul></details>` : "";
/** Cara meminta pertolongan, sama di semua kartu tingkat IGD. */
export const helpBox = (lines) =>
  lines?.length ? `<div class="help-box">${lines.map((l) => `<p>${esc(l)}</p>`).join("")}<a class="btn wide" href="tel:119">${icon("phone")}Telepon 119</a></div>` : "";

export const timerName = (kind) => typeName({ dbf: "breast" }[kind] || kind);
