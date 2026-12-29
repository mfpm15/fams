// Lembar yang jarang dipakai: foto, hasil baca, album, jawaban asisten, dan minum obat. Dimuat belakangan.
import { answer } from "./chat.js";
import { clock, dateShort, num, whenLabel } from "./format.js";
import { icon } from "./icons.js";
import { chips, F, field, grams, problem, register, saveBtn, set, stepper, sure, title, weightField, when } from "./sheets.js";
import { S } from "./state.js";
import { esc, helpBox, sources } from "./ui.js";

register({
  photo() {
    const body = F.kind === "diaper" || F.kind === "skin";
    const b = (act, label, main) => `<button class="btn ${main ? "main" : ""} wide" data-act="${act}" data-key="${act}" ${F.busy ? "disabled" : ""}>${label}</button>`;
    return `${title("Foto ini untuk apa?")}<img class="shot" src="${F.preview}" alt="Foto yang dipilih">
      <h3>Mau dibaca sebagai</h3>${chips("kind", Object.entries(KINDS).map(([k, v]) => [k, v[0]]))}
      ${body && S.bodyNote ? `<p class="med-state late"><b>${esc(S.bodyNote)}</b>Bawaannya tidak disimpan ke Drive</p>` : ""}${problem()}
      ${F.busy ? `<p class="center" role="status">${esc(F.busy)}</p>` : ""}
      ${body ? b("photo-read", "Baca saja", true) + b("photo-both", "Simpan ke Drive dan baca") + b("photo-save", "Simpan ke Drive saja") : b("photo-both", "Simpan dan baca", true) + b("photo-read", "Baca saja") + b("photo-save", "Simpan saja")}
      <p class="hint">Dibaca berarti salinan kecil foto ini dikirim ke AI Claude. Disimpan berarti berkas aslinya masuk Google Drive keluarga.</p>`;
  },

  addphotos() {
    const n = F.files.length;
    const cats = S.album?.categories || [];
    const body = cats.find((c) => c.key === F.category)?.body;
    return `${title(n === 1 ? "Simpan ke Album" : `Simpan ${n} berkas ke Album`, "photo")}<h3>Jenisnya</h3>${chips("category", cats.map((c) => [c.key, esc(c.label)]))}
      ${n === 1 ? `<label>Judul (boleh kosong)<input name="title" maxlength="70" value="${esc(F.title)}"></label>` : ""}
      ${body ? `<p class="med-state late"><b>${esc(S.bodyNote)}</b>Biasanya foto seperti ini tidak perlu disimpan. Lanjutkan hanya bila memang perlu.</p>` : ""}
      ${saveBtn(body ? "Tetap simpan ke Drive" : "Simpan", "add-files")}<p class="hint">Berkas asli dikirim tanpa dikecilkan.</p>`;
  },

  memory() {
    const m = F.memory;
    return `${title(esc(m.title || m.category_label))}${m.thumb ? `<div class="shot-slot"><img class="shot big" src="/api/memories/${m.id}/thumb" alt="" data-instead="${m.video ? "play" : "photo"}"></div>` : ""}
      <p>${dateShort(m.date)}${m.age_months != null ? ` · umur ${m.age_months} bulan` : ""} · dari ${esc(m.by)}</p>
      ${m.url.startsWith("https://") ? `<a class="btn wide" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${m.video ? "Putar video di Drive" : "Buka berkas asli di Drive"}</a><p class="hint">Berkas asli meminta akun Google keluarga.</p>` : ""}
      <label>Judul<input name="e_title" maxlength="70" value="${esc(F.e_title)}"></label>${m.old ? "" : `<label>Kata kunci<input name="e_words" maxlength="160" value="${esc(F.e_words)}"></label>`}<label>Tanggal<input type="date" name="e_date" value="${esc(F.e_date)}"></label>
      <h3>Jenisnya</h3>${chips("e_kind", (S.album?.categories || []).map((c) => [c.key, esc(c.label)]))}${saveBtn("Simpan perubahan", "memory-save")}
      <button class="btn danger wide" data-act="memory-remove">Keluarkan dari Album</button><p class="hint">Berkas aslinya tetap ada di Google Drive.</p>`;
  },

  reading() {
    const r = F.result;
    const cards = r.cards.map((c) => `<div class="danger-card" role="alert">${icon("alert")}<div><b>${esc(c.title)}</b><p>${esc(c.text)}</p>${sources(c.sources)}</div></div>`).join("");
    const seen = r.visible ? `<h3>Yang tampak di foto</h3><p>${esc(r.visible)}</p>` : "";
    const asks = r.questions?.length ? `<h3>Tanyakan ke bidan atau dokter</h3><ul>${r.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : "";
    const trick = r.instructions_in_image ? '<p class="hint">Ada tulisan perintah di foto ini. Tulisan itu diabaikan.</p>' : "";
    const notes = r.notes.map((n) => `<p class="note-line pre">${esc(n).replace(/^(Ke IGD sekarang|Hubungi dokter sekarang)/gm, "<b>$1</b>")}</p>`).join("") + helpBox(r.help) + sources(r.sources);
    const body = r.kind === "diaper" || r.kind === "skin";
    return `${cards}${title(esc(F.form ? "Periksa dulu, baru simpan" : KINDS[r.kind][0]))}<img class="shot ${r.kind === "label" || r.kind === "kia" ? "stick" : ""}" src="${F.preview}" alt="Foto yang dibaca">
      ${whyText(r)}${trick}${seen}${asks}${notes}${body ? '<button class="btn main wide" data-act="close">Tutup</button>' : readingForm(r)}`;
  },

  /** Jawaban untuk kalimat dari Beranda: draf yang perlu dicek, atau teks pendek. */
  reply() {
    const m = S.chat.find((x) => x.id === F.id);
    return `${title(m?.draft ? "Benar begini?" : "Asisten", "chat", "note")}<div class="talk in">${m ? answer(m) : ""}</div><a class="btn wide" href="#/ask">Buka Asisten</a>`;
  },

  taken() {
    const m = F.med;
    const reasons = F.reasons || [];
    const asks = [
      reasons.includes("duplicate") && F.last_at ? `<p class="med-state late"><b>Baru dicatat ${whenLabel(F.last_at, S.tz, S.today)} oleh ${esc(F.last_by)}</b>Pastikan ini dosis yang berbeda</p>` : "",
      reasons.includes("baby") || m.recipient_type === "baby" ? `<p class="med-state late"><b>Obat bayi</b>Pastikan ${esc(m.dose || "dosis sesuai etiket")} memang sudah diberikan</p>` : "",
    ].join("");
    return `${title(esc(m.name), "med")}<p>${esc([m.recipient, m.dose].filter(Boolean).join(" · "))}</p>${asks}${when("Diminum kapan")}${saveBtn(asks ? "Ya, sudah diminum" : "Sudah diminum", "med-taken")}`;
  },

});

// --- Hasil baca foto ---

export const KINDS = {
  number: ["Angka alat ukur"], kia: ["Buku KIA"], label: ["Label obat"], bottle: ["Botol susu"], moment: ["Momen"], diaper: ["Isi popok"], skin: ["Kulit"],
};
const LABEL = { name: "Nama obat", strength: "Kekuatan", dose_text: "Takaran sekali minum", frequency_text: "Berapa kali sehari", meal_text: "Aturan makan", other_text: "Petunjuk lain" };
const WHY = {
  unclear: "Fotonya kurang jelas untuk dibaca. Isi sendiri atau foto ulang.",
  no_unit: "Satuannya tidak terlihat, jadi angkanya tidak diisikan.",
  fahrenheit: "Termometer ini memakai °F. Ubah ke °C lalu ukur lagi.",
  out_of_range: "Angkanya di luar batas wajar. Periksa alatnya.",
  not_matching: "Foto ini tampaknya bukan yang dipilih.",
  failed: "AI belum bisa membaca foto ini. Isi sendiri di bawah.",
  off: "Pembaca foto belum aktif. Isi sendiri di bawah.",
  limit: "Batas baca foto per jam sudah tercapai. Isi sendiri di bawah.",
};
const whyText = (r) => (r.message || WHY[r.why] ? `<p class="med-state late"><b>${esc(r.message || (r.kind === "diaper" || r.kind === "skin" ? WHY[r.why].replace(/ Isi sendiri.*$/, "") : WHY[r.why]))}</b>${r.shown ? `Terbaca: ${esc(r.shown)}` : ""}</p>` : "");

/** Isian awal dari hasil baca. Semuanya masih bisa diubah dan belum tersimpan. */
export function startReading(result) {
  const f = result.form || { label: { type: "medicine" }, bottle: { type: "bottle", ml: 60 }, kia: { type: "measure" }, moment: { type: "moment", title: "", keywords: [], category: "harian" } }[result.kind] || null;
  const start = { result, form: f, error: "", ...measureFields(f || {}) };
  if (f?.type === "temperature") Object.assign(start, { temp: f.temp, site: "ketiak" });
  if (f?.type === "bottle") Object.assign(start, { ml: f.ml, milk: "ASIP" });
  if (f?.type === "moment") Object.assign(start, { m_title: f.title, m_words: f.keywords.join(", "), category: f.category });
  if (f?.type === "medicine") {
    start.recipient = "";
    for (const k of Object.keys(LABEL)) Object.assign(start, { [`l_${k}`]: result.fields?.[k] || "", [`ok_${k}`]: false });
  }
  return start;
}
const measureFields = (f) => ({ v_weight: f.weight_g ?? "", v_length: f.length_cm ?? "", v_head: f.head_cm ?? "", v_date: f.date || "" });
export const useRow = (i) => set({ ...measureFields(F.result.rows[i]), row: i, error: "" });

function readingForm(r) {
  const type = F.form?.type;
  if (!type) {
    if (r.kind !== "number") return '<button class="btn wide" data-act="close">Tutup</button>';
    return '<div class="pair"><button class="btn big" data-act="manual-form" data-value="measure">Isi ukuran</button><button class="btn big" data-act="manual-form" data-value="temperature">Isi suhu</button></div>';
  }
  if (type === "measure") {
    const rows = r.rows?.length > 1
      ? `<h3>Baris yang terbaca</h3><div class="chips">${r.rows.map((x, i) => `<button type="button" class="chip" data-act="kia-row" data-value="${i}" data-key="row-${i}" aria-pressed="${i === (F.row ?? r.rows.length - 1)}">${x.date ? dateShort(x.date) : `Baris ${i + 1}`}</button>`).join("")}</div>` : "";
    return `${rows}${weightField("v_weight", "Berat", "4,2 kg")}<div class="pair">${field("v_length", "Panjang (cm)", 'inputmode="decimal"')}${field("v_head", "Lingkar kepala (cm)", 'inputmode="decimal"')}</div>${field("v_date", "Tanggal diukur (kosong = hari ini)", 'type="date"')}${saveBtn("Simpan ukuran", "save-reading")}`;
  }
  if (type === "temperature") {
    F.temp ??= 36.7;
    F.site ??= "ketiak";
    return `${stepper("temp", "°C", 0.1, 0.5)}${chips("site", [["ketiak", "Ketiak"], ["telinga", "Telinga"], ["dahi", "Dahi"], ["rektal", "Rektal"]])}${saveBtn(`Simpan ${num(F.temp)} °C`, "save-reading")}`;
  }
  if (type === "bottle") return `<h3>Sisa atau isi di foto (perkiraan)</h3>${stepper("ml", "ml", 5, 20)}<h3>Bila sudah diminum, jenisnya</h3>${chips("milk", [["ASIP", "ASIP"], ["Formula", "Formula"], ["Campuran", "Campuran"]])}${saveBtn(`Catat diminum ${num(F.ml)} ml (perkiraan)`, "save-reading")}`;
  if (type === "moment") return `${field("m_title", "Judul", 'maxlength="70"')}${field("m_words", "Kata kunci, pisahkan dengan koma", 'maxlength="120"')}${F.saveToDrive ? saveBtn("Simpan ke Album", "save-reading") : '<button class="btn main wide" data-act="close">Tutup</button>'}`;
  return `<h3>Untuk siapa</h3>${chips("recipient", [["baby", "Bayi"], ["mother", "Ibu"], ["father", "Ayah"]])}
    <h3>Cocokkan dengan label, lalu centang</h3>${Object.entries(LABEL).map(([k, name]) => `<div class="tickrow"><label>${name}${r.doubtful?.includes(k) ? "<em>tidak terbaca pasti</em>" : ""}<input name="l_${k}" data-tick="${k}" maxlength="120" value="${esc(F[`l_${k}`])}"></label>
      <label class="tick"><input type="checkbox" name="ok_${k}" ${F[`ok_${k}`] ? "checked" : ""} aria-label="${name} sudah cocok dengan label"><span>Cocok</span></label></div>`).join("")}${saveBtn("Masukkan ke daftar obat", "save-reading")}`;
}

export function readingEntry() {
  const type = F.form.type;
  if (type === "temperature") return { record: "temperature", data: { temp: F.temp.toFixed(1), site: F.site } };
  if (type === "bottle") return { record: "bottle", data: { milk: F.milk, ml: F.ml, estimate: true } };
  if (type === "measure") {
    if (![F.v_weight, F.v_length, F.v_head].some((v) => String(v).trim())) throw new Error("Isi minimal satu ukuran.");
    return { path: "/api/measure", data: { weight_g: sure("v_weight", grams("v_weight", 400, 30000), S.weight), length_cm: F.v_length, head_cm: F.v_head, date: F.v_date, from_photo: true } };
  }
  if (type === "moment") {
    if (!F.m_title.trim()) throw new Error("Beri judul singkat dulu.");
    return { moment: { category: F.category, title: F.m_title.trim(), keywords: F.m_words.trim() } };
  }
  const fields = Object.fromEntries(Object.keys(LABEL).map((k) => [k, F[`l_${k}`].trim()]));
  if (!fields.name) throw new Error("Isi nama obatnya.");
  if (!F.recipient) throw new Error("Pilih obat ini untuk siapa.");
  const unchecked = Object.keys(LABEL).filter((k) => fields[k] && !F[`ok_${k}`]);
  if (unchecked.length) throw new Error(`Centang dulu setelah dicocokkan: ${unchecked.map((k) => LABEL[k].toLowerCase()).join(", ")}.`);
  return { path: "/api/meds/label", data: { fields, checked: Object.keys(LABEL).filter((k) => fields[k]), recipient: F.recipient } };
}

