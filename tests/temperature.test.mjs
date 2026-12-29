import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { T } from "../public/js/health-texts.js";
import { monthsOld, offlineTemperatureAlert, temperatureLevel } from "../public/js/temperature.js";

const table = JSON.parse(readFileSync(new URL("./temperature-cases.json", import.meta.url), "utf8"));

test("tingkat suhu di HP sama persis dengan tabel dari server", () => {
  assert.equal(table.cases.length, 120);
  for (const c of table.cases) assert.equal(temperatureLevel(c.temp, monthsOld(c.birth, table.today)), c.level, `${c.age} ${c.temp}`);
});

test("umur bulan kalender di akhir bulan dan tahun kabisat", () => {
  for (const [birth, today, months] of [
    ["2026-12-31", "2027-02-28", 2], ["2026-12-31", "2027-02-27", 1], ["2027-12-31", "2028-02-28", 1], ["2027-12-31", "2028-02-29", 2],
    ["2026-12-29", "2026-12-29", 0], ["2026-12-30", "2026-12-29", null], [null, "2026-12-29", null], ["2025-12-29", "2026-12-28", 11],
  ]) assert.equal(monthsOld(birth, today), months, `${birth} ${today}`);
});

test("peringatan tanpa sinyal: kalimat server, cara meminta tolong, dan kontak", () => {
  const age = { today: table.today, contacts: "Bidan Contoh 0800" };
  const hot = offlineTemperatureAlert(38, { ...age, birth: "2031-08-03" });
  assert.equal(hot.level, "igd");
  for (const part of ["Suhu terukur 38,0 °C", T.head.igd, T.callHelp, "Bidan Contoh 0800"]) assert.ok(hot.text.includes(part), part);
  assert.ok(offlineTemperatureAlert(36.2, { ...age, birth: "2031-08-03" }).text.includes(T.warming));
  const unknown = offlineTemperatureAlert(37.5, { today: table.today, birth: null, contacts: "" });
  assert.ok(unknown.level === "soon" && unknown.text.includes(T.offline) && unknown.text.includes(T.noContacts));
  assert.equal(offlineTemperatureAlert(37, { ...age, birth: "2031-08-03" }), null);
});
