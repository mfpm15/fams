import assert from "node:assert/strict";
import test from "node:test";
import { CARDS, clean, move, READY, setSlot, USUAL } from "../public/js/look.js";

test("isi rusak, asing, atau kosong kembali ke bawaan tanpa membuat Beranda kosong", () => {
  for (const bad of [null, undefined, 5, "x", [], {}, { cards: [] }, { cards: ["asing"], nav: ["log"], color: "<b>", size: 9, bottle: 61, hide: "story" }, { nav: ["log", "log"] }]) assert.deepEqual(clean(bad), USUAL);
  assert.deepEqual(clean({ cards: ["pump", "asing", "pump", "breast"], hide: ["story", "timer"], bottle: 90 }), { ...USUAL, cards: ["pump", "breast"], hide: ["story"], bottle: 90 });
});

test("bawaan tidak ikut berubah saat pilihan diubah", () => {
  clean({}).cards.push("med");
  clean({}).nav.reverse();
  assert.deepEqual(clean({}).cards, ["breast", "bottle", "diaper", "sleep", "pump"]);
  assert.deepEqual(clean({}).nav, ["log", "health"]);
});

test("urutan kartu dan tempat menu bawah", () => {
  assert.deepEqual(move(["a", "b", "c"], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(move(["a", "b"], "a", -1), ["a", "b"]);
  assert.deepEqual(move(["a", "b"], "z", 1), ["a", "b"]);
  assert.deepEqual(setSlot(["log", "health"], 0, "stock"), ["stock", "health"]);
  assert.deepEqual(setSlot(["log", "health"], 0, "health"), ["health", "log"]); // bertukar, tidak pernah kembar
});

test("susunan siap pakai hanya memakai kartu yang ada", () => {
  for (const [, cards] of Object.values(READY)) assert.ok(cards.length && cards.every((k) => CARDS[k]));
});
