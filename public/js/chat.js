// Asisten. Pesan dikirim dulu, jawabannya diambil kemudian, jadi lambatnya AI tidak pernah menahan layar.
// Pesan yang belum terkirim menunggu di HP dengan jam menulisnya, lalu terkirim saat ada sinyal.
import { call, newId, post } from "./api.js";
import { clock, describe, stopwatch } from "./format.js";
import { icon } from "./icons.js";
import { now, readJson, repaint, S, storage, writeJson } from "./state.js";
import { esc } from "./ui.js";

const PREFIX = "fams.say.";
const waiting = () =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k) => k?.startsWith(PREFIX)).map((k) => readJson(k)).filter(Boolean).sort((a, b) => a.at - b.at);

/** Pasang atau perbarui satu pesan di layar. */
function keep(m) {
  const i = S.chat.findIndex((x) => x.id === m.id);
  if (i < 0) S.chat.push(m);
  else S.chat[i] = m;
  repaint();
  return m;
}
export const addNote = (question, text) => keep({ id: newId(), local: true, at: now(), status: "done", question, text });

export async function loadThread() {
  const { messages } = await call("/api/chat");
  const mine = S.chat.filter((m) => m.local && !messages.some((x) => x.id === m.id));
  S.chat = [...messages, ...mine].sort((a, b) => a.at - b.at);
  for (const m of messages) if (m.status === "running") watch(m.id);
  repaint();
}

const watching = new Map();
/** Tanyakan sampai jawabannya ada. Satu pengamat per pesan. */
export function watch(id) {
  if (!watching.has(id)) {
    watching.set(id, (async () => {
      for (let i = 0; i < 70; i += 1) {
        await new Promise((ok) => setTimeout(ok, i < 10 ? 1000 : 2000));
        if (document.hidden) continue;
        try {
          const m = await call(`/api/chat/${id}`);
          if (m.status === "done") return keep(m);
          const shown = S.chat.find((x) => x.id === id);
          if (shown && (shown.helpers !== m.helpers || shown.usual !== m.usual)) keep({ ...shown, helpers: m.helpers, usual: m.usual });
        } catch (e) {
          if (!e.network) return null;
        }
      }
      return null;
    })().finally(() => watching.delete(id)));
  }
  return watching.get(id);
}

/** Kirim satu pesan. Mengembalikan jawaban akhir, atau null bila belum terkirim. `onStart` dipanggil bila AI ikut bekerja. */
export async function send(text, { preset, id = newId(), at = now(), onStart } = {}) {
  keep({ id, local: true, at, status: "running", question: text });
  writeJson(PREFIX + id, { id, text, preset, at });
  try {
    const m = await post("/api/chat", { client_id: id, text, at, ...(preset ? { preset } : {}) });
    storage.removeItem(PREFIX + id);
    keep({ at, ...m });
    if (m.status !== "running") return m;
    onStart?.(m);
    return await watch(id);
  } catch (e) {
    if (e.network || e.status === 401) {
      keep({ id, local: true, at, status: "waiting", question: text });
      if (e.status === 401) throw e;
      return null;
    }
    storage.removeItem(PREFIX + id);
    keep({ id, local: true, at, status: "done", question: text, text: e.message });
    throw e;
  }
}

/** Dipanggil setelah tersambung lagi. */
export async function sendWaiting() {
  for (const w of waiting()) await send(w.text, w).catch(() => null);
}
export const dropWaiting = (id) => {
  storage.removeItem(PREFIX + id);
  S.chat = S.chat.filter((m) => m.id !== id);
  repaint();
};

export const showWaiting = () => {
  for (const w of waiting()) if (!S.chat.some((m) => m.id === w.id)) S.chat.push({ id: w.id, local: true, at: w.at, status: "waiting", question: w.text });
};

const TIMER = { dbf: "menyusui", sleep: "tidur" };
/** "Botol, 60 ml · ASIP, 09:00" untuk setiap catatan yang baru tersimpan. */
export function savedLines(done) {
  return [
    ...done.events.map((e) => {
      const d = describe(e);
      return `${d.title}${d.detail ? `, ${d.detail}` : ""}, ${clock(e.at, S.tz)}${e.end_at && e.type === "sleep" ? ` sampai ${clock(e.end_at, S.tz)}` : ""}`;
    }),
    ...done.timers.filter((t) => t.op === "start").map((t) => `Timer ${TIMER[t.kind]} dimulai`),
  ];
}

const LABEL = {
  local: "", ai: "Jawaban AI, bukan diagnosis", busy: "AI sedang sibuk. Ini ringkasan dari catatan.", off: "AI belum aktif. Ini ringkasan dari catatan.", emergency: "Tanda bahaya", error: "",
};

/** Yang ditulis selama menunggu adalah keadaan di server, bukan perkiraan HP. */
function waitText(m) {
  if (m.local) return "Mengirim pesan.";
  if (m.helpers > 1) return "Belum selesai juga. AI lain ikut mengerjakan, jawaban tercepat yang dipakai. Boleh ditinggal.";
  return `Asisten sedang membaca.${m.usual ? ` Biasanya sekitar ${m.usual} detik.` : ""} Boleh ditinggal.`;
}

/** Isi jawaban, dipakai di layar obrolan dan di lembar dari Beranda. */
export function answer(m) {
  const parts = [];
  if (m.alert) parts.push(`<div class="say emergency" role="alert"><small>Tanda bahaya</small>${esc(m.alert)}<a class="btn wide" href="tel:119">${icon("phone")}Telepon 119</a></div>`);
  if (m.note) parts.push(`<div class="say">${esc(m.note)}</div>`);
  if (m.status === "waiting") parts.push(`<div class="say"><small>Belum terkirim, menunggu sinyal</small><div class="btns"><button class="btn" data-act="chat-drop" data-id="${m.id}">Batalkan</button></div></div>`);
  else if (m.status === "running") parts.push(`<div class="say wait"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>${waitText(m)} <span class="tick" data-tick="${m.at}" aria-hidden="true">${stopwatch(now() - m.at)}</span></div>`);
  if (m.done) {
    parts.push(`<div class="say saved ${m.undone ? "off" : ""}"><small>${m.undone ? "Diurungkan" : "Tersimpan"}</small>${savedLines(m.done).map((l) => `<b>${esc(l)}</b>`).join("")}${m.done.notes.map((n) => `<span>${esc(n)}</span>`).join("")}
      ${m.done.ask_stock?.length && !m.undone ? `<span>Bila isinya dari stok, pilih wadahnya.</span>${m.done.ask_stock.map((id) => `<div class="btns"><button class="btn" data-act="stock-use" data-id="${id}">${icon("bottle")}Ambil dari stok</button></div>`).join("")}` : ""}
      ${m.can_undo ? `<div class="btns"><button class="btn" data-act="chat-undo" data-id="${m.id}">${icon("swap")}Urungkan</button></div>` : ""}</div>`);
  }
  if (m.text) {
    parts.push(`<div class="say">${LABEL[m.source] ? `<small>${LABEL[m.source]}</small>` : ""}${esc(m.text)}${
      m.draft ? `<div class="btns"><button class="btn main" data-act="chat-save" data-id="${m.id}">${esc(m.draft.label)}</button><button class="btn" data-act="chat-skip" data-id="${m.id}">Abaikan</button></div>` : ""
    }${m.go === "meds" ? '<div class="btns"><a class="btn" href="#/health" data-act="to-meds">Buka menu Obat</a></div>' : ""}</div>`);
  }
  if (m.saved) parts.push(`<div class="say saved"><small>Tersimpan</small>${esc(m.saved)}</div>`);
  return parts.join("");
}

export function thread() {
  return S.chat.map((m) => `<div class="turn" data-turn="${m.id}">${m.question ? `<div class="say mine">${esc(m.question)}</div>` : ""}${answer(m)}</div>`).join("");
}

/** Simpan draf atau urungkan; server mengembalikan pesan yang sudah diperbarui. */
export async function change(id, op) {
  const m = await post(`/api/chat/${id}/${op}`, { client_id: newId() });
  return keep(m);
}
export const skip = (id) => {
  const m = S.chat.find((x) => x.id === id);
  if (m) keep({ ...m, draft: null, text: `${m.text}\n\nTidak disimpan.` });
};
