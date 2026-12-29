// Lembar isian untuk menyiapkan keluarga dan mengoreksi data. Tiap lembar punya pasangan di `requests`:
// fungsi yang memeriksa isian lalu mengembalikan permintaan untuk server.
import { clock, dateShort, describe, fromLocalInput, num, toLocalInput, whenLabel } from "./format.js";
import { icon } from "./icons.js";
import { chips, F, field, grams, problem, register, saveBtn, sure, title, weightField, wrong } from "./sheets.js";
import { now, S } from "./state.js";
import { esc } from "./ui.js";

const save = (label = "Simpan") => `<div class="end-bar">${saveBtn(label, "form-save")}</div>`;
const area = (name, label, rows, max, hint = "") =>
  `<label>${label}<textarea name="${name}" rows="${rows}" maxlength="${max}">${esc(F[name] ?? "")}</textarea></label>${hint ? `<p class="hint under">${hint}</p>` : ""}`;
const tick = (name, label) => `<label class="check"><input type="checkbox" name="${name}" ${F[name] ? "checked" : ""} data-redraw><span>${label}</span></label>`;
const today = () => toLocalInput(now(), S.tz).slice(0, 10);
const text = (v) => String(v ?? "").trim();
const whole = (v, name, at) => {
  if (text(v) === "") return null;
  if (!/^\d{1,4}$/.test(text(v))) throw wrong(at, `${name} diisi angka bulat.`);
  return Number(text(v));
};
const decimal = (v, name, at) => {
  if (text(v) === "") return null;
  const n = /^(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:cm|ml|°?\s*c)?$/i.exec(text(v));
  if (!n) throw wrong(at, `${name} diisi angka, contoh 45,5.`);
  return Number(n[1].replace(",", "."));
};


export const WHO_FOR = [["baby", "Bayi"], ["mother", "Ibu"], ["father", "Ayah"], ["other", "Lainnya"]];
const MODES = [["fixed_times", "Jam tetap"], ["interval", "Tiap beberapa jam"], ["prn", "Bila perlu"], ["journal_only", "Catat saja"]];
export const VISITS = [["immunization", "Imunisasi"], ["posyandu", "Posyandu"], ["feeding_weight", "Menyusui & berat"], ["neonatal", "Kontrol bayi baru lahir"], ["screening", "Skrining"], ["other", "Kontrol lain"]];
const COLORS = [["yellow", "Kuning"], ["brown", "Cokelat"], ["green", "Hijau"], ["meconium_black", "Hitam (awal lahir)"], ["pale_chalk", "Putih atau pucat"], ["blood", "Ada darah"], ["other_unsure", "Lain atau ragu"]];
const YES_NO = [["yes", "Ada"], ["no", "Tidak"], ["unknown", "Tidak terlihat"]];
const SITES = [["ketiak", "Ketiak"], ["telinga", "Telinga"], ["dahi", "Dahi"], ["rektal", "Rektal"], ["lain", "Lain"]];

// --- Isian awal ---

export const babyStart = (b) => ({
  rev: b.rev, name_: b.birth_date ? b.name : b.name === "Bayi" ? "" : b.name, birth_date: b.birth_date || "", birth_time: b.birth_time || "", sex: b.sex,
  weight_g: b.weight_g ? num(b.weight_g / 1000, 3) : "", length_cm: b.length_cm != null ? num(b.length_cm) : "", preterm: b.preterm, weeks: b.weeks ?? "",
});
export const medStart = (m) =>
  m
    ? {
      med: m, m_name: m.name, recipient: m.recipient_type === "unmapped" ? "" : m.recipient_type, recipient_label: m.recipient_type === "other" ? m.recipient : "", dose: m.dose, strength: m.strength,
      meal: m.meal, note: m.note, mode: m.mode, times: [...m.times], every_hours: m.interval_minutes ? num(m.interval_minutes / 60) : "", frequency: m.frequency, new_time: "",
    }
    : { med: null, m_name: "", recipient: "", recipient_label: "", dose: "", strength: "", meal: "", note: "", mode: "", times: [], every_hours: "8", frequency: "", new_time: "" };
export const measureStart = (m) => ({ m, d_date: m?.date || today(), d_weight: m?.weight_g ? num(m.weight_g / 1000, 3) : "", d_length: m?.length_cm != null ? num(m.length_cm) : "", d_head: m?.head_cm != null ? num(m.head_cm) : "" });
export const limitsStart = (l) => ({ ...Object.fromEntries(l.rules.map((r) => [`b_${r.key}`, r.own != null ? num(r.own) : ""])), b_by: l.by, b_on: l.on || today() });
export const visitStart = (v) => ({ v, category: v?.category || "", v_title: v?.title || "", v_date: v?.date || "", v_time: v?.time || "", v_place: v?.location || "", v_notes: v?.notes || "", remind: v ? v.remind : true });
export const editStart = (e) => ({
  event: e, e_at: e.at ? toLocalInput(e.at, S.tz) : "", e_end: e.end_at ? toLocalInput(e.end_at, S.tz) : "", e_minutes: e.minutes ?? "", side: e.side === "unknown" ? "" : e.side || "",
  milk: e.subtype, e_ml: e.ml != null ? num(e.ml, 2) : "", wet: e.wet, stool: e.stool, color: e.color || "", rash: Boolean(e.rash), concentrated: Boolean(e.concentrated),
  e_temp: e.temp_c != null ? num(e.temp_c, 2) : "", site: e.site, e_notes: e.type === "medication" ? "" : e.notes || "",
});

// --- Lembar ---

register({
  baby: () => `${title("Profil bayi", "user", "note")}<p>Umur dipakai untuk menilai suhu dan tanda bahaya, jadi pastikan tanggalnya benar.</p>
    ${field("name_", "Nama panggilan", 'maxlength="40" autocomplete="off"')}
    <div class="pair">${field("birth_date", "Tanggal lahir", `type="date" max="${today()}"`)}${field("birth_time", "Jam lahir (boleh kosong)", 'type="time"')}</div>
    <h3>Jenis kelamin</h3>${chips("sex", [["F", "Perempuan"], ["M", "Laki-laki"], ["unknown", "Belum diisi"]])}
    <div class="pair">${weightField("weight_g", "Berat lahir", "3,15 kg")}${field("length_cm", "Panjang lahir (cm)", 'inputmode="decimal" placeholder="49,5"')}</div>
    ${field("weeks", "Usia kehamilan saat lahir (minggu)", 'inputmode="numeric" placeholder="39" data-redraw')}
    ${text(F.weeks) ? `<p class="hint under">${Number(F.weeks) < 37 ? "Dicatat sebagai prematur, karena lahir sebelum 37 minggu." : "Lahir cukup bulan."}</p>` : `<p class="hint under">Ada di Buku KIA atau surat lahir. Diperlukan sebelum grafik pertumbuhan WHO bisa tampil.</p>${tick("preterm", "Lahir prematur (sebelum 37 minggu)")}`}${save()}`,

  contacts: () => `${title("Kontak darurat", "phone", "danger")}<p>Tampil di setiap kartu bahaya, juga saat tidak ada sinyal.</p>
    ${area("c_text", "Nama dan nomor, satu per baris", 5, 400)}<p class="hint under">Contoh: IGD rumah sakit terdekat, bidan, dokter anak.</p>${save()}`,

  caregiver: () => (F.person
    ? `${title("Ubah nama", "user", "note")}${field("p_name", "Nama", 'maxlength="40" autocomplete="off"')}<p class="hint under">Catatan lama tetap memakai nama yang dulu.</p>${save()}
      ${S.family?.is_owner && !F.person.owner ? `<button class="btn danger wide" data-act="person-active" data-key="off">Nonaktifkan ${esc(F.person.name)}</button><p class="hint under">Tidak bisa dipilih lagi di HP mana pun. Catatannya tetap ada.</p>` : ""}`
    : `${title("Tambah pengasuh", "user", "note")}<p>Setelah ditambahkan, orangnya memilih namanya sendiri di HP-nya setelah memasukkan PIN keluarga.</p>
      ${field("p_name", "Nama", 'maxlength="40" autocomplete="off" placeholder="Bunda"')}
      <details><summary>Juga memakai bot Telegram?</summary>${field("p_tele", "ID Telegram (angka)", 'inputmode="numeric" autocomplete="off"')}<p class="hint under">Orangnya mengirim <code>/id</code> ke bot untuk melihat angkanya. Kosongkan bila tidak memakai Telegram.</p></details>${save("Tambahkan")}`),

  pin: () => `${title("Ganti PIN keluarga", "key", "note")}<p>HP lain harus masuk lagi dengan PIN baru. HP ini tetap masuk.</p>
    ${field("pin_old", "PIN lama", 'type="password" autocomplete="current-password"')}
    ${field("pin_new", "PIN baru, minimal 6 angka atau huruf", 'type="password" autocomplete="new-password"')}
    ${field("pin_again", "Ulangi PIN baru", 'type="password" autocomplete="new-password"')}${save("Ganti PIN")}`,

  medform: () => {
    const rule = {
      fixed_times: `<div class="chips times">${F.times.map((t) => `<button type="button" class="chip on" data-act="time-drop" data-value="${t}" aria-label="Hapus jam ${t}">${t} ×</button>`).join("")}</div>
        <div class="inline">${`<input class="time" type="time" name="new_time" aria-label="Tambah jam minum" value="${esc(F.new_time)}">`}<button type="button" class="btn" data-act="time-add">Tambah jam</button></div>`,
      interval: field("every_hours", "Tiap berapa jam", 'inputmode="decimal"'),
      journal_only: field("frequency", "Tulisan di etiket (boleh kosong)", 'maxlength="120" placeholder="3x sehari"'),
    }[F.mode] || "";
    return `${title(F.med ? "Ubah obat" : "Tambah obat", "med")}<p>Salin persis dari etiket. Aplikasi tidak menghitung dosis.</p>
      ${field("m_name", "Nama obat", 'maxlength="64" autocomplete="off"')}
      <h3>Untuk siapa</h3>${chips("recipient", WHO_FOR)}${F.recipient === "other" ? field("recipient_label", "Namanya", 'maxlength="40" placeholder="Kakak"') : ""}
      <div class="pair">${field("dose", "Takaran sekali minum", 'maxlength="120" placeholder="1 tablet"')}${field("strength", "Kekuatan", 'maxlength="80" placeholder="500 mg"')}</div>
      <h3>Aturan minum</h3>${chips("mode", MODES)}${rule}
      ${field("meal", "Aturan makan (boleh kosong)", 'maxlength="120" placeholder="sesudah makan"')}${field("note", "Petunjuk lain (boleh kosong)", 'maxlength="240"')}${save(F.med ? "Simpan perubahan" : "Masukkan ke daftar")}`;
  },

  medmenu: () => {
    const m = F.med;
    const b = (op, name, label, cls = "") => `<button class="btn wide left ${cls}" data-act="med-menu" data-op="${op}">${icon(name)}${label}</button>`;
    return `${title(esc(m.name), "med")}<p>${esc([m.recipient, m.dose].filter(Boolean).join(" · "))}</p>${problem()}
      ${b("history", "log", "Riwayat minum")}${m.ended ? b("active", "play", "Diminum lagi") : `${b("edit", "edit", "Ubah obat")}${m.paused ? b("active", "play", "Lanjutkan") : b("paused", "pause", "Jeda sementara")}${b("ended", "check", "Sudah selesai diminum")}`}`;
  },

  measureform: () => `${title(F.m ? "Ubah ukuran" : "Tambah ukuran", "ruler", "diaper")}${field("d_date", "Tanggal diukur", `type="date" max="${today()}"`)}
    ${weightField("d_weight", "Berat", "4,25 kg")}
    <div class="pair">${field("d_length", "Panjang (cm)", 'inputmode="decimal" placeholder="54,5"')}${field("d_head", "Lingkar kepala (cm)", 'inputmode="decimal" placeholder="36,5"')}</div>
    <p class="hint under">Isi yang diukur saja.</p>${save()}${F.m ? `<button class="btn danger wide" data-act="measure-delete">${icon("trash")}Hapus ukuran ini</button>` : ""}`,

  visitform: () => `${title(F.v ? "Ubah jadwal" : "Tambah jadwal kontrol", "calendar", "temp")}<h3>Jenisnya</h3>${chips("category", VISITS)}
    <div class="pair">${field("v_date", "Tanggal", `type="date" min="${today()}"`)}${field("v_time", "Jam (boleh kosong)", 'type="time"')}</div>
    ${field("v_place", "Tempat (boleh kosong)", 'maxlength="120"')}${field("v_title", "Judul (boleh kosong)", 'maxlength="120" placeholder="Kontrol 1 bulan"')}
    ${area("v_notes", "Yang perlu dibawa atau ditanyakan", 3, 300)}${tick("remind", "Ingatkan sehari sebelumnya dan pada harinya, lewat Telegram")}${save()}`,

  visitmenu: () => {
    const v = F.v;
    const b = (op, name, label, cls = "") => `<button class="btn wide left ${cls}" data-act="visit-menu" data-op="${op}">${icon(name)}${label}</button>`;
    return `${title(esc(v.title), "calendar", "temp")}<p class="big">${dateShort(v.date)}${v.time ? ` ${esc(v.time)}` : ""}</p>${v.location ? `<p>${esc(v.location)}</p>` : ""}${v.notes ? `<p class="pre">${esc(v.notes)}</p>` : ""}${problem()}
      ${v.status === "completed" ? b("reopen", "swap", "Belum selesai") : b("done", "check", "Sudah dilakukan", "main") + b("edit", "edit", "Ubah jadwal")}${b("cancel", "trash", "Hapus jadwal", "danger")}`;
  },

  edit: () => {
    const e = F.event;
    const has = (k) => e.edit.includes(k);
    const range = has("end_at");
    const breast = e.subtype === "DBF";
    return `${title(`Ubah ${esc(describe(e).title.toLowerCase())}`, describe(e).key)}
      ${has("at") ? field("e_at", range ? "Mulai" : "Waktu", `type="datetime-local" max="${toLocalInput(now(), S.tz)}"`) : ""}${range ? field("e_end", "Selesai", `type="datetime-local" max="${toLocalInput(now(), S.tz)}"`) : ""}
      ${has("milk") && !breast ? `<h3>Jenisnya</h3>${chips("milk", [["ASIP", "ASIP"], ["Formula", "Formula"], ["Campuran", "Campuran"], ["Unknown", "Tidak tahu"]])}` : ""}
      ${has("ml") && !breast ? field("e_ml", "Jumlah (ml)", 'inputmode="decimal"') : ""}
      ${has("minutes") && (breast || e.type === "pump") ? field("e_minutes", "Durasi (menit)", 'inputmode="numeric"') : ""}
      ${has("side") && breast ? `<h3>Sisi</h3>${chips("side", [["left", "Kiri"], ["right", "Kanan"], ["both", "Keduanya"]])}` : ""}
      ${has("wet") ? `<h3>Pipis</h3>${chips("wet", YES_NO)}<h3>BAB</h3>${chips("stool", YES_NO)}${F.stool !== "no" ? `<h3>Warna BAB (boleh kosong)</h3>${chips("color", COLORS)}` : ""}${tick("rash", "Ada ruam")}${F.wet !== "no" ? tick("concentrated", "Pipisnya sangat pekat") : ""}` : ""}
      ${has("temp") ? `${field("e_temp", "Suhu (°C)", 'inputmode="decimal"')}<h3>Diukur di</h3>${chips("site", SITES)}` : ""}
      ${has("notes") ? area("e_notes", "Catatan (boleh kosong)", 2, 500) : ""}${save("Simpan perubahan")}`;
  },
});

// --- Permintaan ---

export const requests = {
  stockform: () => {
    const ml = decimal(F.s_ml, "Isi", "s_ml");
    if (!ml) throw wrong("s_ml", "Isi jumlahnya dalam ml.");
    const at = fromLocalInput(F.s_at, S.tz);
    if (!at) throw wrong("s_at", "Isi waktu diperahnya.");
    if (!F.s_place) throw new Error("Pilih tempat menyimpannya.");
    return { path: "/api/stock", body: { ml, place: F.s_place, expressed_at: at } };
  },
  limits: () => {
    const own = {};
    for (const r of S.stock.limits.rules) {
      const n = decimal(F[`b_${r.key}`], r.name, `b_${r.key}`);
      if (n !== null) own[r.key] = n;
    }
    if (Object.keys(own).length && !text(F.b_by)) throw wrong("b_by", "Isi nama bidan atau dokternya.");
    if (Object.keys(own).length && !F.b_on) throw wrong("b_on", "Isi tanggalnya.");
    return { path: "/api/stock/limits", body: { rev: S.stock.limits.rev, own, by: text(F.b_by), on: F.b_on } };
  },
  vaccine: () => {
    if (!F.given_on) throw wrong("given_on", "Isi tanggal diberikannya.");
    return { path: `/api/vaccines/${F.dose.id}`, body: { rev: F.dose.rev, given_on: F.given_on, place: text(F.v_where), product: text(F.v_product) } };
  },
  latefinish: () => {
    const end = fromLocalInput(F.late_end, S.tz);
    if (!end || end <= F.timer.started_at || end > now() + 60) throw wrong("late_end", "Jamnya harus sesudah mulai dan sudah terjadi.");
    return { path: "/api/timer", body: { kind: F.timer.kind, op: "finish", id: F.timer.id, rev: F.timer.rev, ended_at: end } };
  },
  baby: () => {
    if (!text(F.name_)) throw wrong("name_", "Isi nama bayi.");
    if (!F.birth_date) throw wrong("birth_date", "Isi tanggal lahir.");
    const weeks = text(F.weeks);
    if (weeks && !(/^\d{2}$/.test(weeks) && weeks >= 22 && weeks <= 43)) throw wrong("weeks", "Isi minggu penuh, antara 22 dan 43.");
    return { path: "/api/profile", body: { rev: F.rev, name: text(F.name_), birth_date: F.birth_date, birth_time: F.birth_time, sex: F.sex, weight_g: sure("weight_g", grams("weight_g", 400, 7000), 3000), length_cm: decimal(F.length_cm, "Panjang lahir", "length_cm"), preterm: weeks ? weeks < 37 : F.preterm, weeks } };
  },
  contacts: () => ({ path: "/api/contacts", body: { text: F.c_text } }),
  caregiver: () => {
    if (!text(F.p_name)) throw wrong("p_name", "Isi namanya.");
    return F.person ? { path: `/api/caregivers/${F.person.id}`, body: { name: text(F.p_name) } } : { path: "/api/caregivers", body: { name: text(F.p_name), telegram_id: text(F.p_tele) } };
  },
  medform: () => {
    if (!text(F.m_name)) throw wrong("m_name", "Isi nama obatnya.");
    if (!F.recipient) throw new Error("Pilih obat ini untuk siapa.");
    if (!F.mode) throw new Error("Pilih aturan minumnya.");
    // Jam yang sudah diketik tetapi lupa ditambahkan tetap ikut
    const times = [...new Set([...F.times, ...(F.new_time ? [F.new_time] : [])])].sort();
    if (F.mode === "fixed_times" && !times.length) throw new Error("Tambahkan minimal satu jam minum.");
    return {
      path: F.med ? `/api/meds/${F.med.id}/edit` : "/api/meds",
      body: {
        rev: F.med?.rev, name: text(F.m_name), recipient: F.recipient, recipient_label: text(F.recipient_label), dose: text(F.dose), strength: text(F.strength), meal: text(F.meal), note: text(F.note),
        mode: F.mode, times, every_hours: F.mode === "interval" ? text(F.every_hours) : "", frequency: F.mode === "journal_only" ? text(F.frequency) : "",
      },
    };
  },
  measureform: () => {
    if (!F.d_date) throw wrong("d_date", "Isi tanggal diukurnya.");
    if (![F.d_weight, F.d_length, F.d_head].some(text)) throw new Error("Isi minimal satu ukuran.");
    return { path: F.m ? `/api/measurements/${F.m.id}/edit` : "/api/measure", body: { rev: F.m?.rev, date: F.d_date, weight_g: sure("d_weight", grams("d_weight", 400, 30000), S.weight), length_cm: decimal(F.d_length, "Panjang", "d_length"), head_cm: decimal(F.d_head, "Lingkar kepala", "d_head") } };
  },
  visitform: () => {
    if (!F.category) throw new Error("Pilih jenis kunjungannya.");
    if (!F.v_date) throw wrong("v_date", "Isi tanggalnya.");
    return { path: F.v ? `/api/visits/${F.v.id}/edit` : "/api/visits", body: { rev: F.v?.rev, category: F.category, title: text(F.v_title), date: F.v_date, time: F.v_time, location: text(F.v_place), notes: text(F.v_notes), remind: F.remind } };
  },
  edit: () => {
    const e = F.event;
    const was = editStart(e);
    const changes = {};
    const put = (key, name, value) => {
      if (e.edit.includes(key) && F[name] !== was[name]) changes[key] = value();
    };
    const time = (v, name) => {
      const ts = fromLocalInput(v, S.tz);
      if (!ts) throw new Error(`Isi ${name}.`);
      if (ts > now() + 60) throw new Error("Waktunya belum terjadi.");
      return ts;
    };
    put("at", "e_at", () => time(F.e_at, "waktunya"));
    put("end_at", "e_end", () => time(F.e_end, "waktu selesainya"));
    put("milk", "milk", () => F.milk);
    put("ml", "e_ml", () => decimal(F.e_ml, "Jumlah ml", "e_ml"));
    put("minutes", "e_minutes", () => whole(F.e_minutes, "Durasi", "e_minutes"));
    for (const k of ["side", "wet", "stool", "rash", "concentrated", "site"]) put(k, k, () => F[k]);
    put("color", "color", () => F.color || null);
    put("temp", "e_temp", () => {
      const t = decimal(F.e_temp, "Suhu", "e_temp");
      if (t === null) throw new Error("Isi suhunya.");
      return t;
    });
    put("notes", "e_notes", () => text(F.e_notes));
    if (!Object.keys(changes).length) throw new Error("Belum ada yang diubah.");
    return { path: `/api/events/${e.id}/edit`, body: { rev: e.rev, changes } };
  },
};

/** Baris ringkas satu dosis di halaman riwayat obat. */
export const doseLabel = (e) => (e.at ? whenLabel(e.at, S.tz, S.home?.today || today()) : `${dateShort(e.date)}, jam tidak diketahui`);
export const doseTime = (e) => (e.at ? clock(e.at, S.tz) : "jam ?");
