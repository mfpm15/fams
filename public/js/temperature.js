// Penilaian suhu di HP, dipakai saat catatan belum bisa dikirim. Aturannya harus sama dengan server
// (services/safety_service.py: temperature_level) dan diuji dengan tabel dari server.
import { T } from "./health-texts.js";

/** Umur dalam bulan kalender penuh; null bila tanggal lahir tidak ada atau masih di masa depan. */
export function monthsOld(birth, today) {
  if (!birth || birth > today) return null;
  const [by, bm, bd] = birth.split("-").map(Number);
  const [y, m, d] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return (y - by) * 12 + (m - bm) - (d < Math.min(bd, lastDay) ? 1 : 0);
}

export function temperatureLevel(temp, months) {
  const unknown = months === null;
  if (temp < 36) return "igd";
  if (temp >= 38 && (unknown || months < 3)) return "igd";
  if (temp >= 39 && !unknown && months <= 6) return "igd";
  if ((temp >= 37.5 || temp < 36.5) && (unknown || months < 2)) return "soon";
  return temp >= 38 ? "watch" : "none";
}

export const contactsLine = (contacts) => (contacts ? `Kontak darurat keluarga: ${contacts}` : T.noContacts);

/** Peringatan lengkap untuk suhu yang baru tersimpan di HP, atau null bila tidak ada yang perlu disampaikan. */
export function offlineTemperatureAlert(temp, { birth, today, contacts }) {
  const level = temperatureLevel(temp, monthsOld(birth, today));
  if (level === "none") return null;
  const shown = String(Math.round(temp * 100) / 100).replace(".", ",");
  const body = T[level].replace("{suhu}", shown.includes(",") ? shown : `${shown},0`) + (temp < 36.5 ? ` ${T.warming}` : "");
  const parts = [T.head[level], body];
  // Tanpa tanggal lahir, HP memakai batas usia termuda dan menunjukkan semua batasnya
  if (!birth) parts.push(T.offline);
  else parts.push("Catatan ini masih di HP dan belum terkirim. Jangan menunggu aplikasi.");
  if (level !== "watch") parts.push(T.callHelp);
  parts.push(contactsLine(contacts), T.temperatureSource);
  return { level, text: parts.filter(Boolean).join("\n\n") };
}
