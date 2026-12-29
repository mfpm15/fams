// Titik masuk: alur masuk, pengambilan data, dan semua ketukan.
import { call, download, newId, post, setCsrf } from "./api.js";
import { typeOf } from "./uploads.js";
import { bigTimer, keepAwake, picks } from "./care.js";
import * as chat from "./chat.js";
import { clock, describe, shiftDay, toLocalInput, weightHint } from "./format.js";
import * as fill from "./forms.js";
import { T } from "./health-texts.js";
import { icon } from "./icons.js";
import * as sheet from "./sheets.js";
import { forgetEverything, keepHome, now, onArchived, onDelivered, onPaint, queue, readJson, repaint, S, savedHome, storage, syncClock, thumbWith, uploads, writeJson } from "./state.js";
import { contactsLine, offlineTemperatureAlert } from "./temperature.js";
import { localEvent, refreshClocks } from "./ui.js";
import * as views from "./views.js";

const $ = (id) => document.getElementById(id);
const PAGES = ["home", "log", "health", "more", "photos", "ask", "summary", "recap", "danger", "family", "medlog", "timer", "stock", "auto"];
const page = () => PAGES.find((p) => location.hash.split("?")[0] === `#/${p}`) || "home";
const theme = () => storage.getItem("fams.theme") || "auto";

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
  keepAwake(!gate && p === "timer" && Boolean(bigTimer()));
  let html = "";
  if (gate) html = gate();
  else if (S.phase === "ready") html = p === "more" ? views.more(theme()) : views[p]();
  // Isian yang sedang diketik tidak boleh hilang karena penyegaran berkala
  const typing = $("app").contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if (typing && shown === S.phase + p && !render.force) return;
  render.force = false;
  const focus = document.activeElement?.dataset?.act ? [document.activeElement.dataset.act, document.activeElement.dataset.id || document.activeElement.dataset.value || ""] : null;
  if (render.last !== html) $("app").innerHTML = render.last = html;
  if (!gate) $("nav").innerHTML = views.nav(p);
  if (shown !== S.phase + p) {
    window.scrollTo(0, 0);
    $("app").classList.remove("enter");
    requestAnimationFrame(() => $("app").classList.add("enter")); // hanya saat pindah halaman, bukan tiap penyegaran
  }
  else if (focus) [...$("app").querySelectorAll(`[data-act="${focus[0]}"]`)].find((x) => (x.dataset.id || x.dataset.value || "") === focus[1])?.focus({ preventScroll: true });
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
const forceRender = () => {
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
function toast(text, undo) {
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

// --- Data ---

/** Satu pintu untuk galat: sinyal putus, sesi habis, atau pesan biasa. */
function trouble(e, { quiet = false } = {}) {
  if (e.network || e.status >= 500) {
    S.online = false;
    repaint();
    return "Belum tersambung ke server.";
  }
  S.online = true;
  if (e.status === 401 && e.code === "login_required") {
    S.phase = "login";
    S.error = "";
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

async function get(path) {
  const data = await call(path);
  S.online = true;
  if (data.server_now) syncClock(data.server_now);
  if (data.timezone) S.tz = data.timezone;
  return data;
}

async function loadHome() {
  S.home = await get("/api/home");
  S.homeAt = Date.now();
  S.date ||= S.home.today;
  S.weight = S.home.weight_g;
  keepHome(S.home);
}
async function loadPage() {
  const p = page();
  if (p === "log" && S.logTab === "day") {
    if (!S.home) await loadHome();
    const date = S.date;
    S.days[date] = await get(`/api/day?date=${date}`);
  } else if (p === "log") {
    const more = S.history?.days.length > 14 ? S.history.days.length : 14;
    S.history = await get(`/api/history?days=${Math.min(31, more)}`);
  } else if (p === "health" && S.healthTab === "med") {
    if (!S.home) await loadHome();
    S.meds = await get("/api/meds");
  } else if (p === "health" && S.healthTab === "vaccine") S.vaccines = await get("/api/vaccines");
  else if (p === "health") {
    if (S.healthTab === "grow") S.who = await get("/api/growth/who");
    S.growth = await get("/api/growth");
    S.weight = S.growth.measurements.filter((m) => m.weight_g).at(-1)?.weight_g || S.growth.birth_weight_g;
  }
  else if (p === "family") S.family = await get("/api/settings");
  else if (p === "medlog") {
    const id = location.hash.split("?")[1];
    if (S.medlog?.id !== id) S.medlog = { id };
    if (!S.home) await loadHome();
    S.medlog = { id, ...(await get(`/api/meds/${Number(id)}/history`)) };
  } else if (p === "photos") S.album = await get(`/api/memories?q=${encodeURIComponent(S.albumQuery)}`);
  else if (p === "recap" && !S.recap?.dirty) S.recap = await get(`/api/recap?month=${S.recap?.month || S.home?.today.slice(0, 7) || ""}`);
  else if (p === "summary") S.report = await get("/api/report");
  else if (p === "stock") S.stock = await get("/api/stock");
  else if (p === "ask") await chat.loadThread();
  else if (p === "timer" || p === "auto") await loadHome();
}

let refreshing = null;
function refresh() {
  if (S.phase !== "ready") return Promise.resolve();
  refreshing ??= (async () => {
    try {
      const stop = await queue.flush();
      if (stop) throw stop;
      await chat.sendWaiting();
      uploads.run();
      await Promise.all([page() === "home" ? loadHome() : null, loadPage()]);
    } catch (e) {
      trouble(e, { quiet: true });
    } finally {
      refreshing = null;
      repaint();
    }
  })();
  return refreshing;
}
async function refreshAgain() {
  await refreshing;
  S.history = null;
  await Promise.all([loadHome(), refresh()]).catch((e) => trouble(e, { quiet: true }));
  repaint();
}

/** Data sesi yang juga dipakai tanpa sinyal; dibaca ulang setelah profil atau kontak diubah. */
function takeSession(s) {
  setCsrf(s.csrf);
  syncClock(s.server_now);
  Object.assign(S, { setup: s.setup_needed === true, online: true, bodyNote: s.body_photo_note || "", birth: s.birth_date || null, contacts: s.emergency_contacts || "", me: s.me, caregivers: s.caregivers, tz: s.timezone, error: "" });
  writeJson("fams.me", s.me);
  writeJson("fams.tz", s.timezone);
  writeJson("fams.birth", S.birth);
  writeJson("fams.contacts", S.contacts);
}
function acceptSession(s) {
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
  chat.showWaiting();
  repaint();
  shortcut();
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

async function record(kind, at, data, stock = false) {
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
  if (stock && kind === "bottle" && data.milk === "ASIP" && S.home?.stock?.ml) askStock(done.reply.event_id, said);
}

/** Botol sudah tersimpan; stoknya baru berkurang setelah pengguna memilih dan memastikan wadahnya. */
async function askStock(id, after) {
  try {
    const s = await get(`/api/stock?event=${id}`);
    if (sheet.isOpen()) return;
    if (!s.need || !s.items.length) return after ? undefined : toast(s.need ? "Stok kosong." : "Catatan botolnya sudah dihapus.");
    sheet.open("stockuse", { event: id, items: s.items, note: s.note, need: s.need, picked: s.items.filter((i) => i.taken).map((i) => i.id), after });
    return undefined;
  } catch (e) {
    toast(e.network ? "Botol tersimpan. Stok belum berkurang, butuh sinyal." : trouble(e, { quiet: true }));
    return undefined;
  }
}

/** Perintah yang butuh server saat itu juga (timer, obat, koreksi). */
async function command(path, body, message) {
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
      else lastConfirm = { reasons, last_at, last_by };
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
const F = () => (sheet.isOpen() ? sheet.F : {});

async function changeEvent(id, rev, action, extra, message) {
  const out = await command(`/api/events/${id}/${action}`, { rev, ...extra });
  if (!out) return;
  toast(message, action === "delete" ? { label: "Kembalikan", run: () => changeEvent(id, out.rev, "restore", {}, "Catatan dikembalikan") } : undefined);
}

const findEvent = (id) => [...(S.medlog?.events || []), ...(S.days[S.date]?.events || []), ...(S.home?.recent || [])].find((e) => e.id === Number(id));
const findMed = (id) => S.meds?.meds.find((m) => m.id === Number(id));

function goDay(step) {
  const today = S.home?.today;
  if (!today || !S.date) return;
  const next = shiftDay(S.date, step);
  if (next > today) return;
  S.date = next;
  repaint();
  refreshing = null;
  refresh();
}

async function leave(path, text) {
  sheet.set({ busy: true, error: "" });
  try {
    await post(path);
  } catch (e) {
    if (e.status !== 401) return sheet.set({ busy: false, error: e.network ? "Butuh sinyal untuk keluar dengan aman." : e.message });
  }
  forgetEverything();
  setCsrf("");
  sheet.close();
  S.phase = "login";
  location.hash = "#/home";
  forceRender();
  toast(text);
}
const unsent = () => {
  const bits = [[queue.list().length, "catatan"], [uploads.list().length, "foto atau video"]].filter(([n]) => n).map(([n, what]) => `${n} ${what}`);
  return bits.length ? ` ${bits.join(" dan ")} belum terkirim dan akan ikut terhapus.` : "";
};

const DIAPER = { wet: ["yes", "no"], both: ["yes", "yes"], poo: ["unknown", "yes"] };

const actions = {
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
  next: (el) => {
    const n = S.home.next[Number(el.dataset.id)];
    if (n.do === "log") return record(n.kind, now(), n.data, S.home.auto.stock);
    el.disabled = true;
    return command("/api/timer", { kind: n.kind, op: n.op, side: n.side }, "Timer dimulai").then((out) => out && undoStart(n.kind));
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
  "event-edit": () => sheet.open("edit", fill.editStart(sheet.F.event)),
  "event-photo": async () => {
    const { id } = sheet.F.event;
    try {
      const found = await get(`/api/memories?event=${id}`);
      if (!found.items.length) return sheet.set({ error: "Foto ini tidak ada di Album." });
      S.album ??= found;
      return openMemory(found.items[0]);
    } catch (e) {
      return sheet.set({ error: trouble(e, { quiet: true }) });
    }
  },
  "form-save": async () => {
    const name = sheet.F.name;
    if (name === "pin") return changePin();
    let req;
    try {
      req = fill.requests[name]();
    } catch (e) {
      return sheet.showError(e);
    }
    const out = await command(req.path, req.body, (o) => o.message);
    if (!out) return undefined;
    // Daftar "Lengkapi dulu" langsung benar, tanpa menunggu sesi dibaca ulang
    if (name === "caregiver" && out.id) S.caregivers = [...S.caregivers, { id: out.id, name: req.body.name }];
    if (name === "baby") S.setup = false;
    if (name === "contacts") S.contacts = req.body.text.trim();
    if (["baby", "contacts", "caregiver"].includes(name)) await rereadSession();
    // Koreksi yang mengenai tanda bahaya memunculkan peringatan yang sama seperti saat mencatat
    if (out.alert) sheet.open("alert", { text: out.alert });
    else if (out.ask_stock) askStock(out.event_id);
    return undefined;
  },
  "open-baby": () => withFamily((f) => sheet.open("baby", fill.babyStart(f.baby))),
  "open-contacts": () => withFamily((f) => sheet.open("contacts", { c_text: f.contacts })),
  "open-person": (el) => withFamily((f) => {
    const person = f.caregivers.find((c) => c.id === Number(el.dataset.id)) || null;
    if (person && !person.active) return change(`/api/caregivers/${person.id}`, { active: true }).then(rereadSession);
    return sheet.open("caregiver", { person, p_name: person?.name || "", p_tele: "" });
  }),
  "person-active": async () => {
    const { person } = sheet.F;
    const out = await command(`/api/caregivers/${person.id}`, { active: false });
    if (!out) return;
    await rereadSession();
    toast(out.message, { label: "Aktifkan lagi", run: () => change(`/api/caregivers/${person.id}`, { active: true }).then(rereadSession) });
  },
  "open-pin": () => sheet.open("pin", { pin_old: "", pin_new: "", pin_again: "" }),
  "open-med": () => sheet.open("medform", fill.medStart()),
  "open-medmenu": (el) => sheet.open("medmenu", { med: findMed(el.dataset.id) }),
  "med-resume": (el) => {
    const m = findMed(el.dataset.id);
    return change(`/api/meds/${m.id}/edit`, { rev: m.rev, status: "active" });
  },
  "med-menu": async (el) => {
    const { med } = sheet.F;
    const op = el.dataset.op;
    if (op === "edit") return sheet.open("medform", fill.medStart(med));
    if (op === "history") {
      sheet.close();
      S.medlog = null;
      location.hash = `#/medlog?${med.id}`;
      return undefined;
    }
    const out = await command(`/api/meds/${med.id}/edit`, { rev: med.rev, status: op });
    if (!out) return undefined;
    await refreshing;
    const back = med.ended ? "ended" : med.paused ? "paused" : "active";
    return toast(out.message, { run: () => change(`/api/meds/${med.id}/edit`, { rev: findMed(med.id)?.rev, status: back }) });
  },
  "time-add": () => {
    if (!sheet.F.new_time) return sheet.set({ error: "Pilih jamnya dulu." });
    return sheet.set({ times: [...new Set([...sheet.F.times, sheet.F.new_time])].sort(), new_time: "", error: "" });
  },
  "time-drop": (el) => sheet.set({ times: sheet.F.times.filter((t) => t !== el.dataset.value) }),
  "open-measure": (el) => sheet.open("measureform", fill.measureStart(S.growth?.measurements.find((m) => m.id === Number(el.dataset.id)))),
  "measure-delete": async () => {
    const { m } = sheet.F;
    const out = await command(`/api/measurements/${m.id}/delete`, { rev: m.rev });
    if (out) toast(out.message, { label: "Kembalikan", run: () => change(`/api/measurements/${m.id}/restore`, { rev: out.rev }) });
  },
  "open-visit": () => sheet.open("visitform", fill.visitStart()),
  visit: (el) => sheet.open("visitmenu", { v: S.growth.appointments.find((a) => a.id === Number(el.dataset.id)) }),
  "visit-menu": async (el) => {
    const { v } = sheet.F;
    const op = el.dataset.op;
    if (op === "edit") return sheet.open("visitform", fill.visitStart(v));
    const out = await command(`/api/visits/${v.id}/${op}`, { rev: v.rev });
    if (!out) return undefined;
    const back = v.status === "completed" ? "done" : "reopen";
    return toast(out.message, op === "reopen" ? undefined : { label: op === "cancel" ? "Kembalikan" : "Urungkan", run: () => change(`/api/visits/${v.id}/${back}`, { rev: out.rev }) });
  },
  "to-meds": () => (S.healthTab = "med"),
  med: (el) => {
    const med = findMed(el.dataset.id);
    if (!med) return;
    const op = el.dataset.op;
    if (op === "taken" && med.recipient_type !== "baby") {
      command(`/api/meds/${med.id}/taken`, { rev: med.rev, occurred_at: now() }, "Dosis dicatat").then((out) => {
        // Ada catatan yang baru: minta kepastian lewat lembar
        if (!out && !sheet.isOpen() && S.online && S.phase === "ready" && lastConfirm) sheet.open("taken", { med, ...lastConfirm });
        lastConfirm = null;
      });
    } else sheet.open("taken", { med, when: op === "other" ? "clock" : 0 });
  },
  "med-taken": () => {
    const { med, reasons = [] } = sheet.F;
    const at = sheet.chosenTime();
    if (!at) return sheet.set({ error: "Isi jamnya dulu." });
    const confirmed = [...new Set([...reasons, ...(med.recipient_type === "baby" ? ["baby"] : [])])];
    return command(`/api/meds/${med.id}/taken`, { rev: med.rev, occurred_at: at, confirmed }, "Dosis dicatat");
  },
  "log-tab": (el) => {
    S.logTab = el.dataset.value;
    repaint();
    refreshing = null; // data tab lama yang masih dimuat tidak boleh menahan tab baru
    refresh();
  },
  "health-tab": (el) => {
    S.healthTab = el.dataset.value;
    repaint();
    refreshing = null; // data tab lama yang masih dimuat tidak boleh menahan tab baru
    refresh();
  },
  "day-step": (el) => goDay(Number(el.dataset.step)),
  "open-day": (el) => {
    S.logTab = "day";
    S.date = el.dataset.date;
    repaint();
    window.scrollTo(0, 0);
    refreshing = null; // data tab lama yang masih dimuat tidak boleh menahan tab baru
    refresh();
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
      await acceptSession(await post("/api/identity", { user_id: Number(el.dataset.id) }));
      location.hash = "#/home";
    } catch (e) {
      toast(trouble(e, { quiet: true }));
    }
  },
  reboot: boot,
  print: () => window.print(),
  export: async () => {
    try {
      const blob = await (await download("/api/export/csv?period=30d")).blob();
      await giveFile(new File([blob], `catatan-${S.home?.today || "30-hari"}.csv`, { type: "text/csv" }));
    } catch (e) {
      if (e.name !== "AbortError") trouble(e.name === "ApiError" || e.status !== undefined ? e : new Error("Berkas belum bisa disimpan."));
    }
  },
  install: async () => {
    await S.install?.prompt();
    S.install = null;
    repaint();
  },
  logout: () => sheet.open("confirm", { heading: "Keluar dari HP ini?", text: `Nama dan antrean di HP ini dihapus.${unsent()}`, go: "logout-go", label: "Keluar" }),
  "logout-go": () => leave("/api/logout", "Sudah keluar"),
  revoke: () => sheet.open("confirm", { heading: "Keluarkan semua HP?", text: `Semua HP dan browser, termasuk ini, harus memasukkan PIN lagi.${unsent()}`, go: "revoke-go", label: "Keluarkan semua" }),
  "revoke-go": () => leave("/api/devices/revoke", "Semua HP sudah dikeluarkan"),
  "photo-read": () => usePhoto({ read: true }),
  "photo-save": () => usePhoto({ save: true }),
  "photo-both": () => usePhoto({ save: true, read: true }),
  "kia-row": (el) => sheet.useRow(Number(el.dataset.value)),
  "manual-form": (el) => sheet.set({ form: { type: el.dataset.value }, error: "" }),
  "save-reading": async () => {
    let entry;
    try {
      entry = sheet.readingEntry();
    } catch (e) {
      return sheet.showError(e);
    }
    if (entry.record) return record(entry.record, now(), entry.data);
    if (entry.moment) {
      archive(sheet.F.file, entry.moment.category, { title: entry.moment.title, keywords: entry.moment.keywords });
      sheet.close();
      return toast("Foto dikirim ke Album");
    }
    const out = await command(entry.path, entry.data, (o) => o.message);
    if (out) chat.addNote("Foto dibaca", `Tersimpan: ${out.message}`);
    return forceRender();
  },
  "add-files": () => {
    const { files, category, title } = sheet.F;
    if (!category) return sheet.set({ error: "Pilih dulu jenis fotonya." });
    for (const f of files) archive(f, category, { title: files.length === 1 ? (title || "").trim() : "" });
    sheet.close();
    return toast(`${files.length} berkas dikirim ke Album`);
  },
  "upload-retry": (el) => uploads.retry(el.dataset.id),
  "upload-drop": (el) => uploads.drop(el.dataset.id),
  memory: (el) => {
    const m = [...(S.album?.items || []), ...(S.album?.on_this_day || [])].find((x) => x.id === el.dataset.id);
    if (m) openMemory(m);
  },
  "memory-save": async () => {
    const { memory, e_title, e_words, e_date, e_kind } = sheet.F;
    await command(memory.old ? `/api/memories/old/${memory.event_id}/edit` : `/api/memories/${memory.id}/edit`, { title: e_title, keywords: e_words, taken_on: e_date, category: e_kind }, "Kenangan diperbarui");
  },
  "memory-remove": async () => {
    const { memory } = sheet.F;
    const out = await command(`/api/memories/event/${memory.event_id}/remove`, {});
    if (out) toast(out.message, { label: "Kembalikan", run: () => change(`/api/memories/event/${memory.event_id}/restore`, {}) });
  },
  "album-more": async () => {
    const a = S.album;
    try {
      const next = await get(`/api/memories?q=${encodeURIComponent(S.albumQuery)}&page=${Math.ceil(a.items.length / 60)}`);
      a.items.push(...next.items);
      a.more = next.more;
    } catch (e) {
      trouble(e);
    }
    repaint();
  },
  "album-clear": () => {
    S.albumQuery = "";
    S.album = null;
    forceRender();
    refresh();
  },
  "recap-month": async (el) => {
    const [y, m] = S.recap.month.split("-").map(Number);
    const next = new Date(Date.UTC(y, m - 1 + Number(el.dataset.step), 1)).toISOString().slice(0, 7);
    if (next > (S.home?.today || "9").slice(0, 7)) return;
    S.recap = { month: next };
    forceRender();
    refreshing = null;
    refresh();
  },
  "ask-preset": (el) => talk(el.textContent, { preset: el.dataset.value }),
  "chat-undo": async (el) => {
    el.disabled = true;
    try {
      await chat.change(el.dataset.id, "undo");
      toast("Diurungkan");
    } catch (e) {
      toast(trouble(e, { quiet: true }));
    }
    if (F().name === "reply") sheet.set({});
    refreshAgain();
  },
  "chat-save": async (el) => {
    el.disabled = true;
    try {
      const m = await chat.change(el.dataset.id, "save");
      navigator.vibrate?.(12);
      if (F().name === "reply") {
        sheet.close();
        saidDone(m);
      }
    } catch (e) {
      toast(trouble(e, { quiet: true }));
      if (e.status === 409) chat.skip(el.dataset.id);
    }
    refreshAgain();
  },
  "chat-skip": (el) => {
    chat.skip(el.dataset.id);
    if (F().name === "reply") sheet.close();
  },
  "chat-drop": (el) => chat.dropWaiting(el.dataset.id),
  "chat-clear": async () => {
    await change("/api/chat/clear", {});
    S.chat = [];
    forceRender();
  },
  "card-close": (el) => {
    writeJson("fams.closed", [...readJson("fams.closed", []), el.dataset.id].slice(-40));
    repaint();
  },
  "late-finish": (el) => sheet.open("latefinish", { timer: S.home.timers.find((t) => t.kind === el.dataset.kind), late_end: toLocalInput(now(), S.tz) }),
  "recap-open": (el) => (S.recap = { month: el.dataset.month }),
  "open-stock": () => sheet.open("stockform", { s_ml: "", s_at: toLocalInput(now(), S.tz), s_place: "" }),
  "stock-use": (el) => {
    if (sheet.isOpen()) sheet.close();
    return askStock(Number(el.dataset.id));
  },
  "stock-pick": (el) => {
    const id = Number(el.dataset.id);
    const { picked, need } = sheet.F;
    // Wadah kedua hanya menambah bila yang pertama kurang; selain itu menggantikan, supaya yang tersorot selalu yang diambil
    const enough = picks().reduce((n, p) => n + p.ml, 0) >= need - 0.05;
    sheet.set({ picked: picked.includes(id) ? picked.filter((x) => x !== id) : enough ? [id] : [...picked, id], error: "" });
  },
  "stock-use-go": async () => {
    const { event: id } = sheet.F;
    const out = await command("/api/stock/use", { event_id: id, picks: picks().map(({ i, ml }) => ({ id: i.id, rev: i.rev, ml })) });
    if (out) toast(out.message, out.used ? { run: () => change("/api/stock/use", { event_id: id, picks: [] }) } : undefined);
  },
  "stock-use-no": () => {
    const { after } = sheet.F;
    sheet.close();
    after?.();
  },
  "stock-item": (el) => sheet.open("stockitem", { item: S.stock.items.find((i) => i.id === Number(el.dataset.id)) }),
  "stock-move": (el) => change(`/api/stock/${sheet.F.item.id}/move`, { rev: sheet.F.item.rev, place: el.dataset.value }),
  "stock-discard": async () => {
    const { item } = sheet.F;
    const out = await command(`/api/stock/${item.id}/discard`, { rev: item.rev });
    if (out) toast(out.message, { label: "Kembalikan", run: () => change(`/api/stock/${item.id}/restore`, { rev: out.rev }) });
  },
  vaccine: (el) => {
    const dose = S.vaccines.doses.find((d) => d.id === el.dataset.id);
    sheet.open("vaccine", { dose, given_on: dose.given_on || "", v_where: dose.place, v_product: dose.product });
  },
  "vaccine-empty": () => change(`/api/vaccines/${sheet.F.dose.id}`, { rev: sheet.F.dose.rev, given_on: "" }),
  "auto-toggle": async (el) => {
    const key = el.dataset.id;
    const out = await command("/api/auto", { changes: { [key]: !S.home.auto[key] } });
    if (out) S.home.auto = out.auto;
    repaint();
  },
  "keep-toggle": () => {
    writeJson("fams.keep", !readJson("fams.keep", true));
    if (S.home) keepHome(S.home);
    repaint();
  },
  "report-pdf": async (el) => {
    el.disabled = true;
    try {
      const blob = await (await download("/api/report.pdf")).blob();
      await giveFile(new File([blob], `ringkasan-${S.home?.today || "7-hari"}.pdf`, { type: "application/pdf" }));
    } catch (e) {
      if (e.name !== "AbortError") trouble(e.name === "ApiError" || e.status !== undefined ? e : new Error("PDF belum bisa dibuat."));
    }
    el.disabled = false;
  },
};
let lastConfirm = null;

/** iPhone yang aplikasinya terpasang tidak punya tombol unduh; lembar bagikan bisa mengirim atau menyimpan ke Berkas. */
async function giveFile(file) {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return undefined;
}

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

// --- Asisten ---

const saidDone = (m) => toast(`Tersimpan: ${chat.savedLines(m.done || { events: [], timers: [] }).join("; ") || m.saved || "selesai"}`, m.can_undo ? { run: () => actions["chat-undo"]({ dataset: { id: m.id } }) } : undefined);

/** Kirim ke asisten dari mana pun. Di Beranda hasilnya muncul sebagai pesan pendek atau lembar, bukan pindah halaman. */
async function talk(text, opts = {}) {
  const here = page();
  if (here === "ask") requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
  let m;
  try {
    m = await chat.send(text, { ...opts, onStart: () => here !== "ask" && toast("Asisten sedang menyiapkan. Boleh ditinggal.") });
  } catch (e) {
    return toast(trouble(e, { quiet: true }));
  }
  if (!m) {
    S.online = false;
    repaint();
    return here === "ask" ? undefined : toast("Tersimpan di HP dengan jam sekarang, menunggu sinyal");
  }
  if (m.alert) sheet.open("alert", { text: [m.alert, m.note].filter(Boolean).join("\n\n") });
  if (m.done) refreshAgain();
  if (page() === "ask") {
    requestAnimationFrame(() => document.querySelector(`[data-turn="${m.id}"]`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    return undefined;
  }
  if (m.done) {
    saidDone(m);
    // Satu botol saja yang langsung ditanyakan; sisanya lewat tombol di obrolan
    if (m.done.ask_stock?.length && !m.alert) await askStock(m.done.ask_stock[0], () => saidDone(m));
    return undefined;
  }
  // Lembar lain yang sedang dipakai tidak ditimpa
  if (!sheet.isOpen() && m.text) return sheet.open("reply", { id: m.id });
  return undefined;
}

/** Perintah tanpa lembar, dengan pesan dari server. */
const change = (path, body) => command(path, body, (out) => out.message);

async function rereadSession() {
  try {
    takeSession(await call("/api/session"));
  } catch (e) {
    trouble(e, { quiet: true });
  }
  repaint();
}

/** Data keluarga selalu dibaca ulang sebelum diubah, supaya tidak menimpa perubahan pasangan. */
async function withFamily(open) {
  try {
    S.family = await get("/api/settings");
    return open(S.family);
  } catch (e) {
    return toast(trouble(e, { quiet: true }));
  }
}

async function changePin() {
  const { pin_old, pin_new, pin_again } = sheet.F;
  if (pin_new !== pin_again) return sheet.set({ error: "PIN baru yang diulang tidak sama." });
  sheet.set({ busy: true, error: "" });
  try {
    const s = await post("/api/pin", { old: pin_old, new: pin_new });
    sheet.close();
    await acceptSession(s);
    return toast("PIN diganti. HP lain perlu masuk lagi.");
  } catch (e) {
    const text = e.code === "locked" ? `Terlalu banyak salah. Coba lagi ${Math.ceil(e.data.retry_after / 60)} menit lagi.` : e.network ? "Butuh sinyal untuk ini." : trouble(e, { quiet: true });
    return sheet.isOpen() ? sheet.set({ busy: false, error: text }) : undefined;
  }
}

function openMemory(m) {
  sheet.open("memory", { memory: m, e_title: m.title, e_words: m.keywords, e_date: m.date, e_kind: m.category });
  if (!m.thumb) return;
  // Gambar kecil tampil dulu, lalu diganti yang jelas begitu siap
  const big = Object.assign(new Image(), { className: "shot big", alt: m.title || m.category_label });
  big.onload = () => sheet.isOpen() && sheet.F.memory === m && $("sheet").querySelector(".shot-slot")?.replaceChildren(big);
  big.src = `/api/memories/${m.id}/view`;
}

/** Salinan kecil untuk AI saja. Berkas asli tidak pernah dikecilkan sebelum masuk arsip. */
async function smaller(file, MAX, quality) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", quality));
    if (blob) return blob;
  } catch {
    // jatuh ke pesan di bawah
  }
  throw new Error("Browser ini tidak bisa membuka format fotonya.");
}

// --- Foto: pilih, simpan, baca ---

const ARCHIVE = { number: "susu_kontrol", kia: "obat_kia", label: "obat_kia", bottle: "susu_kontrol", moment: "harian", diaper: "popok", skin: "kesehatan" };

function pickPhoto(file) {
  if (!file) return;
  if (F().preview) URL.revokeObjectURL(F().preview);
  sheet.open("photo", { file, preview: URL.createObjectURL(file), kind: "", busy: false });
}

thumbWith((file) => smaller(file, 480, 0.75));
/** Hanya bila sakelarnya dihidupkan, hanya foto momen yang belum berjudul. Gagal = dibiarkan tanpa judul. */
async function nameMoment(item) {
  const { file, meta, id } = item;
  if (!S.home?.auto?.photo_titles || meta.title || !["harian", "milestone"].includes(meta.category) || !typeOf(file).startsWith("image/")) return;
  try {
    const form = new FormData();
    form.append("kind", "moment");
    form.append("photo", await smaller(file, 1568, 0.88), "foto.jpg");
    const r = await call("/api/photo/read", { method: "POST", form, timeout: 25000 });
    if (r.form?.type !== "moment" || !r.form.title) return;
    await post(`/api/memories/${id}/edit`, { client_id: newId(), title: r.form.title, keywords: r.form.keywords.join(", "), category: r.form.category === "milestone" ? "milestone" : meta.category, taken_on: meta.taken_on });
    if (page() === "photos") refreshAgain();
  } catch {
    // foto aslinya sudah aman; judul bisa diisi kapan saja
  }
}
onArchived((item) => {
  nameMoment(item);
  toast(item.meta.title ? `Tersimpan di Album: ${item.meta.title}` : "Foto asli tersimpan di Album");
  if (page() === "photos") refreshAgain();
});

/** Tanggal ambil dari berkas; HP tanpa keterangan memberi tanggal hari ini. */
function takenOn(file) {
  const today = S.home?.today || new Date().toISOString().slice(0, 10);
  const day = new Date(file.lastModified || Date.now()).toLocaleDateString("en-CA", { timeZone: S.tz });
  return day > today ? today : day;
}
const archive = (file, category, extra = {}) => uploads.add(file, { category, title: "", keywords: "", taken_on: takenOn(file), keep: true, ...extra });

/** save dan read dipilih pengguna untuk foto ini saja. */
async function usePhoto({ save, read }) {
  const { file, kind } = sheet.F;
  if (read && !kind) return sheet.set({ error: "Pilih dulu apa yang mau dibaca." });
  // Judul momen baru ada setelah dibaca, jadi penyimpanannya menyusul di lembar hasil
  const later = save && read && kind === "moment";
  if (save && !later) archive(file, ARCHIVE[kind] || "harian");
  if (!read) {
    sheet.close();
    return toast("Foto dikirim ke Album. Boleh ditutup, nanti dilanjutkan.");
  }
  sheet.set({ busy: "Membaca foto…", error: "" });
  let result;
  try {
    const form = new FormData();
    form.append("kind", kind);
    form.append("photo", await smaller(file, 1568, 0.88), "foto.jpg");
    result = await call("/api/photo/read", { method: "POST", form, timeout: 25000 });
  } catch (e) {
    // Teks wajib untuk foto popok dan kulit tetap tampil walau server tidak menjawab
    const body = kind === "diaper" || kind === "skin";
    const notes = body ? [T.unreadable, T.bodyWatch, ...(kind === "skin" ? [T.skinYellow] : [])] : [];
    result = {
      ok: false, why: "failed", kind, cards: [], notes, message: e.network ? "" : e.message,
      sources: body ? [...T.bodySources, ...(kind === "skin" ? T.skinSources.filter((x) => !T.bodySources.some((y) => y.url === x.url)) : [])] : [],
      help: body ? [T.callHelp, contactsLine(S.contacts)] : [],
    };
    if (e.network || e.status === 401) trouble(e, { quiet: true });
  }
  if (sheet.isOpen()) sheet.set({ ...sheet.startReading(result), name: "reading", busy: false, saveToDrive: later });
  return undefined;
}

const forms = {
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
  search: (form) => {
    S.albumQuery = form.q.value.trim();
    S.album = null;
    document.activeElement?.blur();
    forceRender();
    refreshing = null;
    refresh();
  },
  recap: async (form) => {
    const text = form.text.value.trim();
    const out = await command("/api/recap", { month: S.recap.month, text }, "Rekap tersimpan");
    if (!out) return;
    S.recap = { ...S.recap, text, dirty: false, approved_by: S.me?.name || "Anda" };
    forceRender();
  },
  ask: (form) => {
    const q = form.q.value.trim();
    if (!q) return;
    form.reset();
    talk(q);
  },
  story: (form) => {
    const q = form.q.value.trim();
    if (!q) return form.q.focus();
    form.reset();
    form.q.blur();
    return talk(q);
  },
};

// --- Peristiwa ---

document.addEventListener("click", (ev) => {
  if (ev.target === $("sheet")) return sheet.close(); // ketuk di luar lembar
  const el = ev.target.closest("[data-act]");
  if (el && !el.disabled) actions[el.dataset.act]?.(el, ev);
  return undefined;
});
document.addEventListener("submit", (ev) => {
  ev.preventDefault();
  forms[ev.target.dataset.form]?.(ev.target);
});
$("sheet").addEventListener("input", (ev) => {
  const el = ev.target;
  if (el.name) sheet.F[el.name] = el.type === "checkbox" ? el.checked : el.value;
  if ("weight" in el.dataset) $("sheet").querySelector(`[data-weight-of="${el.name}"]`).textContent = weightHint(el.value);
  if ("redraw" in el.dataset) sheet.set({});
  if (el.dataset.tick) $("sheet").querySelector(`[name="ok_${el.dataset.tick}"]`).checked = sheet.F[`ok_${el.dataset.tick}`] = false; // isi berubah, cek ulang
});
document.addEventListener("change", (ev) => {
  if (ev.target.dataset.pick !== "photo") return;
  pickPhoto(ev.target.files[0]);
  ev.target.value = "";
});
$("sheet").addEventListener("close", () => {
  if (sheet.F.preview) URL.revokeObjectURL(sheet.F.preview);
});
$("app").addEventListener("change", (ev) => {
  if (ev.target.dataset.pick !== "album") return;
  const files = [...ev.target.files];
  ev.target.value = "";
  if (files.length) sheet.open("addphotos", { files, category: "", title: "" });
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
  repaint();
  refreshing = null;
  refresh();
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
  repaint();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  reconnect();
  keepAwake(page() === "timer" && Boolean(bigTimer()));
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

uploads.load().then(() => uploads.run());
boot();
