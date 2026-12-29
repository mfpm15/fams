import assert from "node:assert/strict";
import test from "node:test";
import * as f from "../public/js/format.js";

const TZ = "Asia/Jakarta";
const wib = (iso) => Date.parse(`${iso}+07:00`) / 1000;

test("jarak waktu ringkas", () => {
  const now = 1_000_000;
  assert.equal(f.ago(now - 30, now), "baru saja");
  assert.equal(f.ago(now + 90, now), "baru saja");
  assert.equal(f.ago(now - 167 * 60, now), "2j 47m lalu");
  assert.equal(f.ago(now - 25 * 3600, now), "25j lalu");
  assert.equal(f.ago(now - 3 * 86400, now), "3 hari lalu");
});

test("umur wadah ASI menyebut jamnya juga setelah berhari-hari", () => {
  const now = 10_000_000;
  const of = (h) => f.span(now - h * 3600, now);
  assert.deepEqual([0.5, 1, 20.9, 24, 47, 95.9].map(of), ["30 menit", "1 jam", "20 jam", "1 hari", "1 hari 23 jam", "3 hari 23 jam"]);
});

test("jam memakai zona keluarga, bukan zona HP", () => {
  assert.equal(f.clock(wib("2026-12-29T00:05:00"), TZ), "00:05");
  assert.equal(f.clock(wib("2026-12-29T23:59:00"), TZ), "23:59");
  assert.equal(f.hm(-1), "23:59");
});

test("jam yang dipilih selalu di masa lalu", () => {
  const now = wib("2026-12-29T01:10:40");
  assert.equal(f.lastTimeAt("00:55", now, TZ), wib("2026-12-29T00:55:00"));
  assert.equal(f.lastTimeAt("23:30", now, TZ), wib("2026-12-28T23:30:00"));
  assert.equal(f.lastTimeAt("01:10", now, TZ), now);
  for (const bad of ["", "25:00", "10:75", null]) assert.equal(f.lastTimeAt(bad, now, TZ), null);
});

test("nama hari dan pergantian bulan", () => {
  assert.equal(f.shiftDay("2027-01-01", -1), "2026-12-31");
  assert.equal(f.dayName("2026-12-29", "2026-12-29"), "Hari ini");
  assert.equal(f.dayName("2026-12-28", "2026-12-29"), "Kemarin");
  assert.equal(f.whenLabel(wib("2026-12-30T08:00:00"), TZ, "2026-12-29"), "besok 08:00");
  assert.equal(f.whenLabel(wib("2026-12-29T08:00:00"), TZ, "2026-12-29"), "hari ini 08:00");
});

test("kalimat kejadian tidak menebak data yang kosong", () => {
  const d = (e) => f.describe(e).detail;
  assert.equal(d({ type: "feeding", subtype: "DBF", side: "both", minutes: 75 }), "kiri & kanan · 1j 15m");
  assert.equal(d({ type: "feeding", subtype: "ASIP", ml: null }), "jumlah tidak dicatat · ASIP");
  assert.equal(d({ type: "feeding", subtype: "Unknown", ml: 45.5 }), "45,5 ml · jenis tidak tahu");
  assert.equal(d({ type: "diaper", wet: "unknown", stool: "yes" }), "BAB, pipis tidak terlihat");
  assert.equal(d({ type: "sleep", subtype: "ended_unknown_end", minutes: null }), "jam selesai tidak diketahui");
  assert.equal(f.describe({ type: "care", subtype: "bath", title: "Mandi" }).title, "Mandi");
});

test("isian tanggal dan jam memakai zona waktu keluarga, bolak-balik sama", () => {
  const ts = Date.parse("2026-12-29T07:05:00Z") / 1000;
  assert.equal(f.toLocalInput(ts, "Asia/Jakarta"), "2026-12-29T14:05");
  for (const tz of ["Asia/Jakarta", "Asia/Jayapura", "Asia/Kathmandu", "Europe/London"]) {
    for (const t of [ts, ts + 86400 * 90, ts + 86400 * 200]) assert.equal(f.fromLocalInput(f.toLocalInput(t, tz), tz), t, tz);
  }
  assert.equal(f.fromLocalInput("2026-12-31T23:59", "Asia/Jakarta"), Date.parse("2026-12-31T16:59:00Z") / 1000);
  assert.equal(f.fromLocalInput("", "Asia/Jakarta"), null);
  assert.equal(f.fromLocalInput("2026-12-29", "Asia/Jakarta"), null);
});

test("berat dipahami dalam semua cara menulisnya", () => {
  for (const t of ["2,4 kg", "2,4", "2.4", "2400", "2400 g", "2.400 gram", "2,4kg"]) assert.equal(f.weightGrams(t), 2400, t);
  assert.equal(f.weightGrams(""), null);
  assert.ok(Number.isNaN(f.weightGrams("dua kilo")));
  assert.equal(f.weightHint("2,4"), "Terbaca 2,4 kg (2.400 gram)");
  assert.equal(f.weightHint("abc"), "Belum terbaca. Contoh: 2,4 kg atau 2400 gram.");
});
