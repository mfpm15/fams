// Tindakan yang tidak dibutuhkan layar pertama: penyiapan, obat, foto, album, asisten, stok, vaksin, laporan.
// Dimuat setelah layar pertama tampil. Berkasnya disimpan service worker, jadi tetap ada tanpa sinyal.
import { call, download, newId, post } from "./api.js";
import { picks } from "./care.js";
import * as chat from "./chat.js";
import { fromLocalInput, toLocalInput } from "./format.js";
import * as fill from "./forms.js";
import { T } from "./health-texts.js";
import { acceptSession, actions, change, command, F, findEvent, forceRender, forms, get, loadHome, page, record, refreshAgain, reload, setCsrf, settled, takeSession, toast, trouble } from "./main.js";
import { readingEntry, startReading, useRow } from "./photo-sheets.js";
import * as sheet from "./sheets.js";
import { forgetEverything, keepHome, now, onArchived, queue, readJson, repaint, S, storage, thumbWith, uploads, writeJson } from "./state.js";
import { contactsLine } from "./temperature.js";
import { typeOf } from "./uploads.js";

export * as pages from "./pages.js";
export { bigTimer } from "./care.js";
export { chat };

const $ = (id) => document.getElementById(id);
const findMed = (id) => S.meds?.meds.find((m) => m.id === Number(id));
/** iPhone yang aplikasinya terpasang tidak punya tombol unduh; lembar bagikan bisa mengirim atau menyimpan ke Berkas. */
async function giveFile(file) {
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return undefined;
}


/** Botol sudah tersimpan; stoknya baru berkurang setelah pengguna memilih dan memastikan wadahnya. */
/** Yang sudah keluar dari wadah tidak kembali sendiri; di sini pengguna bisa mengatakan salah tulis. */
export const tellOver = (gap, { gone = false, after } = {}) => sheet.open("stockover", { gap, gone, after });

export async function askStock(id, after, keep = []) {
  try {
    const s = await get(`/api/stock?event=${id}`);
    if (sheet.isOpen()) return;
    if (!s.need || !s.items.length) return after ? undefined : toast(s.need ? "Stok kosong." : "Catatan botolnya sudah dihapus.");
    sheet.open("stockuse", { event: id, items: s.items, texts: { leftover: s.leftover, drunk: s.drunk }, need: s.need, bottle: s.bottle, at: s.drunk_at, past: 0, drunk: [], picked: s.items.filter((i) => i.taken || keep.includes(i.id)).map((i) => i.id), after });
    return undefined;
  } catch (e) {
    toast(e.network ? "Botol tersimpan. Stok belum berkurang, butuh sinyal." : trouble(e, { quiet: true }));
    return undefined;
  }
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

/** Jam pindah atau cair yang diisi; kosong berarti sekarang. undefined bila isiannya salah. */
function movedAt() {
  const { s_moved } = sheet.F;
  if (!s_moved) return {};
  const at = fromLocalInput(s_moved, S.tz);
  if (at && at <= now() + 60) return { at };
  sheet.showError(Object.assign(new Error("Isi jam yang sudah terjadi."), { at: "s_moved" }));
  return undefined;
}

// --- Suara ---

let hearing = null;
/** Suara menjadi tulisan di kotaknya; tidak pernah terkirim sendiri. */
function listen(button) {
  if (hearing) return hearing.stop();
  if (!readJson("fams.mic")) {
    return sheet.open("confirm", {
      heading: "Pakai mikrofon?", tone: "main", go: "listen-ok", label: "Mengerti, pakai",
      text: "Suara Anda diubah menjadi tulisan oleh layanan suara di HP atau browser ini, dan bisa dikirim ke Google atau Apple. Zera tidak menyimpan rekamannya. Hasilnya bisa Anda baca dulu sebelum dikirim.",
    });
  }
  const input = $("story-text");
  const before = input.value.trim();
  const ear = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
  Object.assign(ear, { lang: "id-ID", interimResults: true, maxAlternatives: 1 });
  const off = () => {
    hearing = null;
    document.querySelector(".mic")?.setAttribute("aria-pressed", "false");
  };
  ear.onresult = (ev) => {
    const box = $("story-text");
    if (box) box.value = [before, [...ev.results].map((r) => r[0].transcript).join(" ")].filter(Boolean).join(" ").slice(0, 800);
  };
  ear.onerror = (ev) => {
    if (["not-allowed", "service-not-allowed", "language-not-supported"].includes(ev.error)) {
      writeJson("fams.mic", "off");
      toast("Mikrofon tidak bisa dipakai di sini. Pakai tombol mikrofon di keyboard.");
      forceRender();
    } else if (ev.error !== "aborted") toast(ev.error === "no-speech" ? "Belum terdengar. Coba lagi." : "Suara belum bisa dibaca. Coba lagi, atau tulis.");
  };
  ear.onend = () => {
    off();
    $("story-text")?.focus();
  };
  try {
    ear.start();
    hearing = ear;
    button.setAttribute("aria-pressed", "true");
  } catch {
    off();
  }
  return undefined;
}
actions["listen-ok"] = () => {
  writeJson("fams.mic", "on");
  sheet.close();
  listen(document.querySelector(".mic"));
};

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

export function pickPhoto(file) {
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
  if (sheet.isOpen()) sheet.set({ ...startReading(result), name: "reading", busy: false, saveToDrive: later });
  return undefined;
}

Object.assign(actions, {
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
    else if (out.stock_over) tellOver(out.stock_over);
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
  "look-open": () => {
    S.lookTab = "home";
    location.hash = "#/look";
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
    await settled();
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
        if (!out && !sheet.isOpen() && S.online && S.phase === "ready" && S.confirm) sheet.open("taken", { med, ...S.confirm });
        S.confirm = null;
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
  print: () => window.print(),
  export: async () => {
    try {
      const blob = await (await download("/api/export/csv?period=30d")).blob();
      await giveFile(new File([blob], `catatan-${S.home?.today || "30-hari"}.csv`, { type: "text/csv" }));
    } catch (e) {
      if (e.name !== "AbortError") trouble(e.name === "ApiError" || e.status !== undefined ? e : new Error("Berkas belum bisa disimpan."));
    }
  },
  logout: () => sheet.open("confirm", { heading: "Keluar dari HP ini?", text: `Nama dan antrean di HP ini dihapus.${unsent()}`, go: "logout-go", label: "Keluar" }),
  "logout-go": () => leave("/api/logout", "Sudah keluar"),
  revoke: () => sheet.open("confirm", { heading: "Keluarkan semua HP?", text: `Semua HP dan browser, termasuk ini, harus memasukkan PIN lagi.${unsent()}`, go: "revoke-go", label: "Keluarkan semua" }),
  "revoke-go": () => leave("/api/devices/revoke", "Semua HP sudah dikeluarkan"),
  "photo-read": () => usePhoto({ read: true }),
  "photo-save": () => usePhoto({ save: true }),
  "photo-both": () => usePhoto({ save: true, read: true }),
  "kia-row": (el) => useRow(Number(el.dataset.value)),
  "manual-form": (el) => sheet.set({ form: { type: el.dataset.value }, error: "" }),
  "save-reading": async () => {
    let entry;
    try {
      entry = readingEntry();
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
    if (next > (S.today || "9").slice(0, 7)) return;
    S.recap = { month: next };
    forceRender();
    reload();
  },
  "ask-preset": (el) => talk(el.textContent, { preset: el.dataset.value }),
  "chat-undo": async (el) => {
    el.disabled = true;
    try {
      const m = await chat.change(el.dataset.id, "undo");
      if (m.stock_over) {
        sheet.close();
        tellOver(m.stock_over, { gone: true, after: () => toast("Diurungkan") });
      } else toast("Diurungkan");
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
  "late-finish": (el) => sheet.open("latefinish", { timer: S.home.timers.find((t) => t.kind === el.dataset.kind), late_end: toLocalInput(now(), S.tz) }),
  "recap-open": (el) => (S.recap = { month: el.dataset.month }),
  "open-stock": () => sheet.open("stockform", { s_ml: "", s_at: toLocalInput(now(), S.tz), s_place: "" }),
  "stock-use": (el) => {
    if (sheet.isOpen()) sheet.close();
    return askStock(Number(el.dataset.id));
  },
  "stock-pick": (el) => {
    const id = Number(el.dataset.id);
    const { picked, need, items, drunk } = sheet.F;
    // Yang lewat batas tidak pernah terambil dengan satu ketukan
    if (!picked.includes(id) && !drunk.includes(id) && items.find((i) => i.id === id)?.over) return sheet.set({ past: id, error: "" });
    // Wadah kedua hanya menambah bila yang pertama kurang; selain itu menggantikan, supaya yang tersorot selalu yang diambil
    const enough = picks().reduce((n, p) => n + p.ml, 0) >= need - 0.05;
    return sheet.set({ picked: picked.includes(id) ? picked.filter((x) => x !== id) : enough ? [id] : [...picked, id], error: "" });
  },
  "stock-use-go": async () => {
    const { event: id } = sheet.F;
    const out = await command("/api/stock/use", { event_id: id, picks: picks().map(({ i, ml }) => ({ id: i.id, rev: i.rev, ml })), past_ok: sheet.F.drunk.length > 0 });
    if (out) toast(out.message, out.used ? { run: () => change("/api/stock/use", { event_id: id, picks: [] }) } : undefined);
  },
  "stock-use-no": () => {
    const { after } = sheet.F;
    sheet.close();
    after?.();
  },
  "stock-back": () => change("/api/stock/back", { events: sheet.F.gap?.events || [sheet.F.event] }),
  "past-back": () => sheet.set({ past: 0, error: "" }),
  "past-drunk": () => {
    const { past, drunk } = sheet.F;
    sheet.set({ past: 0, drunk: [...drunk, past], error: "" });
    actions["stock-pick"]({ dataset: { id: past } });
  },
  "past-discard": async () => {
    const { items, past, event, after, picked } = sheet.F;
    const item = items.find((i) => i.id === past);
    const out = await command(`/api/stock/${item.id}/discard`, { rev: item.rev }, (o) => o.message);
    if (out) await askStock(event, after, picked);
  },
  freezer: async (el) => {
    await change("/api/stock/limits", { rev: S.stock.limits.rev, freezer: el.dataset.value });
    await settled();
  },
  "open-limits": () => sheet.open("limits", fill.limitsStart(S.stock.limits)),
  "limits-usual": () => change("/api/stock/limits", { rev: S.stock.limits.rev, own: {} }),
  "stock-item": (el) => sheet.open("stockitem", { item: S.stock.items.find((i) => i.id === Number(el.dataset.id)), s_moved: "" }),
  "stock-move": (el) => {
    const at = movedAt();
    return at === undefined ? undefined : change(`/api/stock/${sheet.F.item.id}/move`, { rev: sheet.F.item.rev, place: el.dataset.value, ...at });
  },
  "stock-mark": async (el) => {
    const at = movedAt();
    if (at === undefined) return;
    const { item } = sheet.F;
    const what = el.dataset.value;
    const out = await command(`/api/stock/${item.id}/${what}`, { rev: item.rev, ...at });
    if (out) toast(out.message, { run: () => change(`/api/stock/${item.id}/${what}`, { rev: out.rev, on: false }) });
  },
  "to-visits": () => {
    S.healthTab = "visit";
    reload();
  },
  "plan-vaccine": (el) => sheet.open("visitform", { ...fill.visitStart(), category: "immunization", v_date: el.dataset.value }),
  listen: (el) => listen(el),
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
});

Object.assign(forms, {
  search: (form) => {
    S.albumQuery = form.q.value.trim();
    S.album = null;
    document.activeElement?.blur();
    forceRender();
    reload();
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
});
