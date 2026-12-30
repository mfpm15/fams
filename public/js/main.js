// Titik masuk: alur masuk, pengambilan data, dan ketukan di layar pertama. Sisanya di extra.js, dimuat sesudah layar pertama tampil.
import "./report.js"; // paling awal, supaya galat bagian lain ikut terlaporkan
import { call, post, setCsrf, newId } from "./api.js";
import { clock, describe, shiftDay, weightHint } from "./format.js";
import { icon } from "./icons.js";
import * as sheet from "./sheets.js";
import { keepHome, now, onDelivered, onPaint, queue, readJson, repaint, S, savedHome, storage, syncClock, uploads, writeJson } from "./state.js";
import { offlineTemperatureAlert } from "./temperature.js";
import { loading, localEvent, refreshClocks } from "./ui.js";
import * as views from "./views.js";

export { setCsrf };
const $ = (id) => document.getElementById(id);
const PAGES = ["home", "log", "health", "more", "photos", "ask", "summary", "recap", "danger", "family", "medlog", "timer", "stock", "auto", "status", "look"];
export const page = () => PAGES.find((p) => location.hash.split("?")[0] === `#/${p}`) || "home";
const TITLES = { log: "Log", health: "Kesehatan", more: "Lainnya", photos: "Album", ask: "Asisten", summary: "Ringkasan untuk dokter", recap: "Rekap bulan", danger: "Tanda bahaya", family: "Keluarga", medlog: "Riwayat minum", timer: "Timer", stock: "Stok ASI perah", auto: "Otomatis", status: "Kesehatan Zera", look: "Atur tampilan" };

// --- Bagian yang dimuat belakangan ---

let extra = null;
let extraLoading = null;
/** Semua layar dan tindakan lain. Gagal hanya mungkin saat pertama kali membuka aplikasi lalu sinyalnya hilang. */
export function more() {
  extraLoading ??= import("./extra.js").then((m) => {
    extra = m;
    m.chat.showWaiting();
    repaint();
    return m;
  }).catch((e) => {
    extraLoading = null;
    throw e;
  });
  return extraLoading;
}
sheet.onMissing(more);

// --- Gambar ---

let shown = "";
let pressing = false;
/** Penyegaran di tengah ketukan mengganti tombolnya dan ketukan itu hilang. Gambar ulang menunggu jari diangkat. */
document.addEventListener("pointerdown", () => (pressing = true), true);
for (const done of ["pointerup", "pointercancel"]) {
  document.addEventListener(done, () => setTimeout(() => {
    pressing = false;
    repaint();
  }, 80), true);
}
function render() {
  if (pressing && !render.force) return;
  const gate = { login: views.login, who: views.who, away: views.away }[S.phase];
  const p = page();
  $("nav").hidden = Boolean(gate) || S.phase === "boot" || p === "timer";
  document.body.classList.toggle("on-timer", !gate && p === "timer");
  keepAwake(!gate && p === "timer" && Boolean(extra?.bigTimer()));
  let html = "";
  if (gate) html = gate();
  else if (S.phase === "ready") {
    const draw = views[p] || extra?.pages[p];
    if (draw) html = draw();
    else {
      html = `<main>${loading(3)}</main>`;
      more().catch(() => {
        S.online = false;
        toast("Halaman ini belum termuat. Coba lagi saat tersambung.");
      });
    }
  }
  // Isian yang sedang diketik tidak boleh hilang karena penyegaran berkala
  const typing = $("app").contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (typing && shown === S.phase + p && !render.force) return;
  render.force = false;
  const focus = document.activeElement?.dataset?.act ? [document.activeElement.dataset.act, document.activeElement.dataset.id || document.activeElement.dataset.value || ""] : null;
  if (render.last !== html) {
    // Kelompok yang sudah dibuka tetap terbuka setelah penyegaran
    const open = [...$("app").querySelectorAll("details[data-keep]")].map((d) => [d.dataset.keep, d.open]);
    $("app").innerHTML = render.last = html;
    for (const [k, on] of open) $("app").querySelector(`details[data-keep="${CSS.escape(k)}"]`)?.toggleAttribute("open", on);
  }
  if (!gate) $("nav").innerHTML = views.nav(p);
  if (shown !== S.phase + p) {
    window.scrollTo(0, 0);
    document.title = !gate && TITLES[p] ? `${TITLES[p]} · Zera` : "Zera";
    $("app").classList.remove("enter");
    requestAnimationFrame(() => $("app").classList.add("enter")); // hanya saat pindah halaman, bukan tiap penyegaran
    // Pembaca layar mulai dari judul halaman baru, bukan dari tombol yang sudah hilang
    const h1 = shown && $("app").querySelector("h1");
    if (h1 && !gate) {
      h1.tabIndex = -1;
      h1.focus({ preventScroll: true });
    }
  } else if (focus) [...$("app").querySelectorAll(`[data-act="${focus[0]}"]`)].find((x) => (x.dataset.id || x.dataset.value || "") === focus[1])?.focus({ preventScroll: true });
  shown = S.phase + p;
}
let queued = false;
onPaint(() => {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    render();
  });
});
export const forceRender = () => {
  render.force = true;
  repaint();
};

let toastTimer;
/** Selama pesan tampil, halaman mendapat ruang tambahan di bawah supaya semua isi tetap bisa digulir ke atasnya. */
function hideToast() {
  clearTimeout(toastTimer);
  $("toast").hidden = true;
  document.body.classList.remove("has-toast");
}
export function toast(text, undo) {
  const t = $("toast");
  t.replaceChildren(Object.assign(document.createElement("span"), { textContent: text }));
  if (undo) {
    const b = Object.assign(document.createElement("button"), { textContent: undo.label || "Urungkan" });
    b.addEventListener("click", () => {
      hideToast();
      undo.run();
    });
    t.append(b);
  }
  t.hidden = false;
  document.body.classList.add("has-toast");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, undo ? 6000 : 3000);
}

let lock = null;
/** Layar tetap menyala hanya di halaman timer. */
async function keepAwake(on) {
  if (!on || document.hidden) {
    lock?.release().catch(() => {});
    lock = null;
    S.awake = false;
    return;
  }
  if (lock && !lock.released) return;
  try {
    lock = await navigator.wakeLock.request("screen");
    S.awake = true;
    repaint(); // kalimat di bawah tombol ikut benar
  } catch {
    S.awake = false; // browser lama atau baterai hemat daya
  }
}

// --- Data ---

const FAR = { offline: "HP ini sedang tanpa internet.", server: "Server sedang bermasalah, bukan sinyal HP Anda. Coba lagi sebentar.", unknown: "Belum tersambung ke server." };
/** Satu pintu untuk galat: sinyal putus, server bermasalah, sesi habis, atau pesan biasa. */
export function trouble(e, { quiet = false } = {}) {
  if (e.network || e.status >= 500) {
    S.online = false;
    S.why = e.status ? "server" : navigator.onLine === false ? "offline" : "unknown";
    repaint();
    return FAR[S.why];
  }
  S.online = true;
  if (e.status === 401 && e.code === "login_required") {
    S.phase = "login";
    S.error = "Sesi habis. Masukkan PIN lagi, catatan yang belum terkirim tetap aman.";
    sheet.close();
    forceRender();
    return "Sesi habis. Masuk lagi.";
  }
  if (e.code === "identity_required") {
    S.phase = "who";
    sheet.close();
    forceRender();
    return e.message;
  }
  if (!quiet) toast(e.message);
  return e.message;
}

export async function get(path) {
  const data = await call(path);
  S.online = true;
  takeTime(data);
  return data;
}
function takeTime(data) {
  if (data.server_now) syncClock(data.server_now);
  if (data.timezone) S.tz = data.timezone;
  if (data.today) newDay(data.today);
}
/** Aplikasi yang dibiarkan terbuka melewati tengah malam ikut pindah ke hari yang baru. */
function newDay(today) {
  if (S.today && S.today !== today && S.date === S.today) S.date = today;
  S.today = today;
  S.date ||= today;
}

/** Tautan bisa menunjuk satu bagian halaman: #/health?vaccine atau #/log?history. */
function takeTab() {
  const [path, tab] = location.hash.split("?");
  if (path === "#/health" && ["med", "grow", "vaccine", "visit"].includes(tab)) S.healthTab = tab;
  if (path === "#/log" && ["day", "history"].includes(tab)) S.logTab = tab;
}

let early = null;
export async function loadHome() {
  const first = early;
  early = null;
  S.home = (await first) || (await get("/api/home"));
  takeTime(S.home);
  S.homeAt = Date.now();
  S.weight = S.home.weight_g;
  keepHome(S.home);
}
async function loadPage() {
  const p = page();
  if (p === "log" && S.logTab === "day") {
    if (!S.home || S.home.saved) await loadHome();
    const { date } = S;
    const day = await get(`/api/day?date=${date}`);
    S.days = { [date]: day }; // satu hari saja di memori
  } else if (p === "log") {
    const many = S.history?.days.length > 14 ? S.history.days.length : 14;
    S.history = await get(`/api/history?days=${Math.min(31, many)}`);
  } else if (p === "health" && S.healthTab === "med") {
    if (!S.home || S.home.saved) await loadHome();
    S.meds = await get("/api/meds");
  } else if (p === "health" && S.healthTab === "vaccine") S.vaccines = await get("/api/vaccines");
  else if (p === "health") {
    const [who, growth] = await Promise.all([S.healthTab === "grow" ? get("/api/growth/who") : S.who, get("/api/growth")]);
    Object.assign(S, { who, growth });
    S.weight = S.growth.measurements.filter((m) => m.weight_g).at(-1)?.weight_g || S.growth.birth_weight_g;
  } else if (p === "family") S.family = await get("/api/settings");
  else if (p === "medlog") {
    const id = Number(location.hash.split("?")[1]);
    if (!id) return toMeds();
    if (S.medlog?.id !== id) S.medlog = { id };
    try {
      S.medlog = { id, ...(await get(`/api/meds/${id}/history`)) };
    } catch (e) {
      if (e.status === 404) return toMeds("Obat ini tidak ada di daftar.");
      throw e;
    }
    if (!S.home || S.home.saved) await loadHome();
  } else if (p === "photos") S.album = await get(`/api/memories?q=${encodeURIComponent(S.albumQuery)}`);
  else if (p === "recap" && !S.recap?.dirty) S.recap = await get(`/api/recap?month=${S.recap?.month || S.today?.slice(0, 7) || ""}`);
  else if (p === "summary") S.report = await get("/api/report");
  else if (p === "status") {
    // Bertanya ke Google Drive juga, jadi penyegaran berkala cukup tiap dua menit
    if (!S.status || now() - S.status.server_now > 120) S.status = await get("/api/status");
  } else if (p === "stock") S.stock = await get("/api/stock");
  else if (p === "ask") await (await more()).chat.loadThread();
  else if (p === "timer" || p === "auto") await loadHome();
  return undefined;
}
/** Riwayat minum tanpa obat yang dikenal kembali ke daftar obatnya. */
function toMeds(message) {
  S.healthTab = "med";
  location.replace("#/health");
  if (message) toast(message);
}

let refreshing = null;
export const settled = () => refreshing;
export function refresh() {
  if (S.phase !== "ready") return Promise.resolve();
  refreshing ??= (async () => {
    const mine = page() + S.logTab + S.healthTab;
    try {
      const stop = await queue.flush();
      if (stop) throw stop;
      if (extra) await extra.chat.sendWaiting();
      uploads.run();
      await Promise.all([page() === "home" ? loadHome() : null, loadPage()]);
      S.fail = "";
    } catch (e) {
      const text = trouble(e, { quiet: true });
      // Tersambung tetapi ditolak: katakan apa adanya, jangan menyuruh menunggu sinyal
      if (S.online && S.phase === "ready" && mine === page() + S.logTab + S.healthTab) S.fail = text;
    } finally {
      refreshing = null;
      repaint();
    }
  })();
  return refreshing;
}
/** Data tab lama yang masih dimuat tidak boleh menahan tab atau halaman baru. */
export function reload() {
  refreshing = null;
  S.fail = "";
  repaint();
  return refresh();
}
export async function refreshAgain() {
  await refreshing;
  S.history = null;
  await Promise.all([page() === "home" ? null : loadHome(), refresh()]).catch((e) => trouble(e, { quiet: true }));
  repaint();
}

/** Data sesi yang juga dipakai tanpa sinyal; dibaca ulang setelah profil atau kontak diubah. */
export function takeSession(s) {
  setCsrf(s.csrf);
  syncClock(s.server_now);
  Object.assign(S, { setup: s.setup_needed === true, owner: s.owner === true, online: true, bodyNote: s.body_photo_note || "", birth: s.birth_date || null, contacts: s.emergency_contacts || "", me: s.me, caregivers: s.caregivers, tz: s.timezone, error: "" });
  writeJson("fams.me", s.me);
  writeJson("fams.tz", s.timezone);
  writeJson("fams.birth", S.birth);
  writeJson("fams.contacts", S.contacts);
}
export function acceptSession(s) {
  takeSession(s);
  S.phase = s.me ? "ready" : "who";
  forceRender();
  return refresh();
}

async function boot() {
  S.me = readJson("fams.me");
  S.tz = readJson("fams.tz", S.tz);
  S.skew = readJson("fams.skew", 0);
  S.birth = readJson("fams.birth");
  S.contacts = readJson("fams.contacts", "");
  // HP yang sudah dikenal langsung bisa mencatat; sesi diperiksa sambil jalan
  if (S.me) S.phase = "ready";
  S.home = savedHome();
  takeTab();
  repaint();
  shortcut();
  // HP yang sudah masuk: data Beranda diminta bersamaan dengan sesinya, tidak bergiliran. Ada catatan yang menunggu: kirim dulu.
  if (S.me && page() === "home" && !queue.list().length) early = call("/api/home").catch(() => null);
  try {
    await acceptSession(await call("/api/session", { timeout: 8000 }));
  } catch (e) {
    if (e.status === 401) S.phase = "login";
    else {
      S.online = false;
      S.phase = S.me ? "ready" : "away";
    }
    forceRender();
  }
}

/** Setelah sinyal kembali, sesi dicek dulu karena CSRF tidak disimpan di HP. */
async function reconnect() {
  if (S.phase === "away") return boot();
  if (S.phase !== "ready") return undefined;
  if (S.online) return refresh();
  try {
    return await acceptSession(await call("/api/session"));
  } catch (e) {
    return trouble(e, { quiet: true });
  }
}

// --- Simpan ---

// Tanda bahaya tidak boleh hilang hanya karena catatannya terlambat terkirim
onDelivered((item, reply) => {
  if (reply.red_flag && reply.alert) sheet.open("alert", { text: `Catatan pukul ${clock(item.occurred_at, S.tz)} baru terkirim.\n\n${reply.alert}` });
});

const todayHere = () => new Date(now() * 1000).toLocaleDateString("en-CA", { timeZone: S.tz });

export async function record(kind, at, data, stock = false) {
  if (sheet.isOpen()) sheet.set({ busy: true, error: "" }); // tebakan di Beranda mencatat tanpa lembar
  const done = await queue.submit(kind, data, { occurredAt: at, actor: S.me });
  if (done.state === "refused") {
    queue.remove(done.id);
    if (sheet.isOpen()) sheet.set({ busy: false, error: done.error });
    else toast(done.error);
    return;
  }
  navigator.vibrate?.(12);
  const local = done.state === "waiting" && kind === "temperature" && offlineTemperatureAlert(Number(data.temp), { birth: S.birth, today: todayHere(), contacts: S.contacts });
  if (done.state === "sent" && done.reply.red_flag && done.reply.alert) sheet.open("alert", { text: done.reply.alert });
  else if (local) sheet.open("alert", { text: local.text });
  else sheet.close();
  if (done.state === "waiting") {
    S.online = false;
    toast("Tersimpan di HP, menunggu sinyal", { run: () => queue.remove(done.id) });
    reconnect();
    return;
  }
  const d = describe(localEvent({ kind, data, occurred_at: at, actor_name: "" })); // istilahnya sama dengan tombolnya
  const said = () => toast(`Tercatat: ${[d.title, d.detail].filter(Boolean).join(", ")}`, { run: () => changeEvent(done.reply.event_id, done.reply.rev, "delete", {}, "Catatan dibatalkan") });
  said();
  refreshAgain();
  if (stock && kind === "bottle" && data.milk === "ASIP" && S.home?.stock?.ml) more().then((m) => m.askStock(done.reply.event_id, said)).catch(() => {});
}

/** Perintah yang butuh server saat itu juga (timer, obat, koreksi). */
export async function command(path, body, message) {
  if (F().busy) return null;
  if (sheet.isOpen()) sheet.set({ busy: true, error: "" });
  try {
    const out = await post(path, { client_id: newId(), ...body });
    S.online = true;
    navigator.vibrate?.(12);
    sheet.close();
    if (message) toast(typeof message === "function" ? message(out) : message);
    return out;
  } catch (e) {
    if (e.code === "confirm_required") {
      const { reasons, last_at, last_by } = e.data;
      if (sheet.isOpen()) sheet.set({ busy: false, reasons, last_at, last_by });
      else S.confirm = { reasons, last_at, last_by };
      return null;
    }
    const text = trouble(e, { quiet: sheet.isOpen() });
    if (sheet.isOpen()) sheet.set({ busy: false, error: e.network ? "Butuh sinyal untuk ini. Coba lagi saat tersambung." : text });
    else if (e.network) toast("Butuh sinyal untuk ini.");
    return null;
  } finally {
    refreshAgain();
  }
}
export const F = () => (sheet.isOpen() ? sheet.F : {});

export async function changeEvent(id, rev, action, extra, message) {
  const out = await command(`/api/events/${id}/${action}`, { rev, ...extra });
  if (!out) return;
  const said = () => toast(message, action === "delete" ? { label: "Kembalikan", run: () => changeEvent(id, out.rev, "restore", {}, "Catatan dikembalikan") } : undefined);
  said();
  if (out.stock_over) more().then((m) => m.tellOver(out.stock_over, { gone: true, after: said })).catch(() => {});
}

/** Perintah tanpa lembar, dengan pesan dari server. */
export const change = (path, body) => command(path, body, (out) => out.message);

export const findEvent = (id) => [...(S.medlog?.events || []), ...(S.days[S.date]?.events || []), ...(S.home?.recent || [])].find((e) => e.id === Number(id));

function goDay(step) {
  const today = S.today || S.home?.today;
  if (!today || !S.date) return;
  const next = shiftDay(S.date, step);
  if (next > today) return;
  S.date = next;
  reload();
}

const DIAPER = { wet: ["yes", "no"], both: ["yes", "yes"], poo: ["unknown", "yes"] };

export const actions = {
  quick: () => sheet.open("quick"),
  open: (el) => {
    const name = el.dataset.sheet;
    if (name === "med" || name === "chat") {
      sheet.close();
      if (name === "med") S.healthTab = "med";
      location.hash = name === "med" ? "#/health" : "#/ask";
    } else sheet.open(name);
  },
  close: () => sheet.close(),
  pick: (el) => {
    const { field, value } = el.dataset;
    const v = value !== "" && !Number.isNaN(Number(value)) ? Number(value) : value;
    sheet.set({ [field]: field === "minutes" && sheet.F.name === "pump" && sheet.F.minutes === v ? null : v, error: "" });
  },
  step: (el) => {
    const { field, step } = el.dataset;
    const [min, max] = sheet.LIMITS[field];
    sheet.set({ [field]: Math.min(max, Math.max(min, Math.round((sheet.F[field] + Number(step)) * 10) / 10)) });
  },
  /** Tombol sekali ketuk di kartu Beranda. Semuanya bisa diurungkan dari pesannya. */
  now: (el) => {
    const { kind, side } = el.dataset;
    if (kind === "bottle") return record("bottle", now(), views.oneBottle(S.home), S.home.auto.stock);
    if (kind === "diaper") return record("diaper", now(), views.oneDiaper().data);
    if (!S.online) return toast("Timer butuh sinyal. Catat jam mulai dan selesainya nanti.");
    el.disabled = true;
    return command("/api/timer", { kind, op: "start", side }, "Timer dimulai").then((out) => (out ? undoStart(kind) : (el.disabled = false)));
  },
  save: () => {
    let entry;
    try {
      entry = sheet.buildEntry();
    } catch (e) {
      return sheet.showError(e);
    }
    return record(entry.kind, entry.at, entry.data, entry.stock);
  },
  diaper: (el) => {
    const at = sheet.chosenTime();
    if (sheet.F.busy) return undefined;
    if (!at) return sheet.set({ error: "Isi jamnya dulu." });
    const [wet, stool] = DIAPER[el.dataset.value];
    return record("diaper", at, { wet, stool });
  },
  timer: async (el) => {
    const { kind, op, side } = el.dataset;
    const live = S.home?.timers.find((t) => t.kind === kind);
    if (op === "start" && !S.home) return toast("Timer butuh sinyal. Catat jam mulai dan selesainya nanti.");
    el.disabled = true;
    const ref = kind === "tummy" ? { rev: S.home.tummy_rev } : live ? { id: live.id, rev: live.rev } : {};
    const out = await command("/api/timer", { kind, op, side, ...ref }, (o) => o.message);
    el.disabled = false;
    if (!out) return undefined;
    if (S.home && out.timers) Object.assign(S.home, { timers: out.timers, resumable: out.resumable, tummy_rev: out.tummy_rev });
    // Menyusui dan tidur langsung ke layar besar; dari sana satu ketukan untuk ganti sisi atau selesai
    if (op === "start" && kind === "dbf") {
      await loadHome().catch(() => {}); // supaya layar besar langsung menunjukkan timer yang benar
      location.hash = "#/timer?dbf";
    }
    if (["finish", "cancel", "unknown"].includes(op) && page() === "timer") location.hash = "#/home";
    return undefined;
  },
  "queue-drop": (el) => queue.remove(el.dataset.id),
  "queue-retry": (el) => queue.retry(el.dataset.id).then(refreshAgain),
  event: (el) => {
    const event = findEvent(el.dataset.id);
    if (event) sheet.open("event", { event });
  },
  "event-delete": () => changeEvent(sheet.F.event.id, sheet.F.event.rev, "delete", {}, "Catatan dihapus"),
  "log-tab": (el) => {
    S.logTab = el.dataset.value;
    reload();
  },
  "health-tab": (el) => {
    S.healthTab = el.dataset.value;
    reload();
  },
  "day-step": (el) => goDay(Number(el.dataset.step)),
  "open-day": (el) => {
    S.logTab = "day";
    S.date = el.dataset.date;
    window.scrollTo(0, 0);
    reload();
  },
  "more-days": async () => {
    const h = S.history;
    h.busy = true;
    repaint();
    try {
      const next = await get(`/api/history?days=14&until=${shiftDay(h.days.at(-1).date, -1)}`);
      h.days.push(...next.days);
    } catch (e) {
      trouble(e);
    }
    h.busy = false;
    repaint();
  },
  theme: (el) => {
    storage.setItem("fams.theme", el.dataset.value);
    window.famsTheme();
    repaint();
  },
  who: () => {
    S.phase = "who";
    return forceRender();
  },
  identity: async (el) => {
    try {
      const s = await post("/api/identity", { user_id: Number(el.dataset.id) });
      location.hash = "#/home"; // sebelum data dimuat, supaya tidak menarik pengguna yang sudah pindah halaman
      await acceptSession(s);
    } catch (e) {
      toast(trouble(e, { quiet: true }));
    }
  },
  reboot: boot,
  install: async () => {
    await S.install?.prompt();
    S.install = null;
    repaint();
  },
  "card-close": (el) => {
    writeJson("fams.closed", [...readJson("fams.closed", []), el.dataset.id].slice(-40));
    repaint();
  },
  retry: () => reload(),
};

/** Timer yang baru dimulai dari Beranda bisa langsung dibatalkan. */
async function undoStart(kind) {
  await refreshing;
  toast("Timer dimulai", {
    run: async () => {
      await loadHome().catch(() => {});
      const live = S.home.timers.find((t) => t.kind === kind);
      if (live) change("/api/timer", { kind, op: "cancel", id: live.id, rev: live.rev });
    },
  });
}

export const forms = {
  login: async (form) => {
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const s = await post("/api/login", { pin: form.pin.value, remember: form.remember.checked });
      await acceptSession(s);
    } catch (e) {
      S.error = e.code === "locked" ? `Terlalu banyak salah. Coba lagi ${Math.ceil(e.data.retry_after / 60)} menit lagi.` : e.network ? "Belum tersambung ke server." : e.message;
      forceRender();
      requestAnimationFrame(() => $("pin")?.focus());
    }
  },
  first: async (form) => {
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      const made = await post("/api/caregivers", { client_id: newId(), name: form.name.value.trim() });
      await acceptSession(await post("/api/identity", { user_id: made.id }));
    } catch (e) {
      S.error = trouble(e, { quiet: true });
      forceRender();
    }
  },
};

// --- Peristiwa ---

// Ketukan kedua dalam setengah detik di halaman adalah ketuk ganda, bukan catatan kedua. Lembar punya penjaganya sendiri (`busy`).
const REPEAT = new Set(["day-step", "recap-month", "auto-toggle", "keep-toggle", "theme", "look-move", "look-part"]);
let lastTap = ["", 0];
document.addEventListener("click", async (ev) => {
  if (ev.target === $("sheet")) return sheet.leave(); // ketuk di luar lembar
  const el = ev.target.closest("[data-act]");
  if (!el || el.disabled) return undefined;
  const { act } = el.dataset;
  const key = [act, el.dataset.id, el.dataset.kind, el.dataset.op, el.dataset.value].join();
  if (!sheet.isOpen() && !REPEAT.has(act) && key === lastTap[0] && ev.timeStamp - lastTap[1] < 500) return undefined;
  lastTap = [key, ev.timeStamp];
  if (!actions[act] && !(await loadedMore())) return undefined;
  return actions[act]?.(el, ev);
});
const loadedMore = () => more().then(() => true, () => void toast("Bagian ini belum termuat. Coba lagi saat tersambung."));
document.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const name = ev.target.dataset.form;
  if (forms[name] || (await loadedMore())) forms[name]?.(ev.target);
});
$("sheet").addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.name) Object.assign(sheet.F, { [el.name]: el.type === "checkbox" ? el.checked : el.value, ...(el.type === "checkbox" ? {} : { dirty: true }) });
  if ("weight" in el.dataset) $("sheet").querySelector(`[data-weight-of="${el.name}"]`).textContent = weightHint(el.value);
  if ("redraw" in el.dataset) sheet.set({});
  if (el.dataset.tick) $("sheet").querySelector(`[name="ok_${el.dataset.tick}"]`).checked = sheet.F[`ok_${el.dataset.tick}`] = false; // isi berubah, cek ulang
});
document.addEventListener("change", async (ev) => {
  const { pick } = ev.target.dataset;
  if (!pick) return;
  const files = [...ev.target.files];
  ev.target.value = "";
  if (!files.length || !(await loadedMore())) return;
  if (pick === "photo") extra.pickPhoto(files[0]);
  else sheet.open("addphotos", { files, category: "", title: "" });
});
$("sheet").addEventListener("close", () => {
  if (sheet.F.preview) URL.revokeObjectURL(sheet.F.preview);
});
$("app").addEventListener("input", (ev) => {
  if (ev.target.name === "text" && S.recap) Object.assign(S.recap, { text: ev.target.value, dirty: true });
});

// Gambar kecil yang belum siap atau tidak bisa dibuka diganti ikon, bukan gambar rusak
document.addEventListener("error", (ev) => {
  const img = ev.target;
  if (img.tagName !== "IMG" || !img.dataset.instead) return;
  const box = document.createElement("span");
  box.innerHTML = icon(img.dataset.instead);
  img.replaceWith(box);
  // Drive baru membuat gambar kecil beberapa detik setelah unggahan
  const again = (waits) => waits.length && setTimeout(() => {
    if (!box.isConnected) return;
    const next = Object.assign(new Image(), { alt: img.alt, className: img.className });
    next.onload = () => box.replaceWith(next);
    next.onerror = () => again(waits.slice(1));
    next.src = img.src;
  }, waits[0]);
  again([12000, 20000, 60000]);
}, true);

let touch = null;
document.addEventListener("touchstart", (ev) => {
  touch = ev.target.closest("[data-swipe]") && ev.touches.length === 1 ? [ev.touches[0].clientX, ev.touches[0].clientY] : null;
}, { passive: true });
document.addEventListener("touchend", (ev) => {
  if (!touch) return;
  const dx = ev.changedTouches[0].clientX - touch[0];
  const dy = ev.changedTouches[0].clientY - touch[1];
  if (Math.abs(dx) > 70 && Math.abs(dy) < 45) goDay(dx > 0 ? -1 : 1);
}, { passive: true });

$("toast").addEventListener("click", hideToast); // ketuk untuk menutup lebih cepat
window.addEventListener("hashchange", () => {
  sheet.close();
  takeTab();
  reload();
  shortcut();
});
/** Pintasan dari ikon aplikasi: #/home?catat=breast */
function shortcut() {
  const kind = new URLSearchParams(location.hash.split("?")[1] || "").get("catat");
  if (S.phase !== "ready" || !["breast", "bottle", "diaper", "sleep"].includes(kind)) return;
  history.replaceState(null, "", "#/home");
  sheet.open(kind);
}
window.addEventListener("online", reconnect);
window.addEventListener("offline", () => {
  S.online = false;
  S.why = "offline";
  repaint();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  reconnect();
  keepAwake(page() === "timer" && Boolean(extra?.bigTimer()));
});
setInterval(() => !document.hidden && refreshClocks(), 1000);
setInterval(() => !document.hidden && reconnect(), 30000);

window.addEventListener("beforeinstallprompt", (ev) => {
  ev.preventDefault();
  S.install = ev;
  repaint();
});

if ("serviceWorker" in navigator) {
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading) location.reload();
  });
  navigator.serviceWorker.register("/sw.js").then((reg) => {
    const offer = (worker) => {
      if (!worker || !navigator.serviceWorker.controller) return;
      toast("Versi baru siap", { label: "Perbarui", run: () => { reloading = true; worker.postMessage("activate"); } });
    };
    offer(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w?.addEventListener("statechange", () => w.state === "installed" && offer(w));
    });
  }).catch(() => {});
}

// Keyboard HP menutupi bagian bawah layar tanpa mengubah tinggi halaman; lembar dan kotak tulis ikut naik.
const eye = window.visualViewport;
const lift = () => {
  const kb = Math.max(0, Math.round(window.innerHeight - eye.height - eye.offsetTop));
  document.documentElement.style.setProperty("--kb", `${kb > 80 && eye.scale < 1.05 ? kb : 0}px`);
  document.body.classList.toggle("typing", kb > 80 && eye.scale < 1.05);
};
eye?.addEventListener("resize", lift);
eye?.addEventListener("scroll", lift);

uploads.load().then(() => uploads.run());
boot();
// Sisanya menyusul setelah layar pertama selesai, supaya halaman lain langsung terbuka
(window.requestIdleCallback || ((fn) => setTimeout(fn, 600)))(() => more().catch(() => {}), { timeout: 2500 });
