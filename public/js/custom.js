// Halaman "Atur tampilan": semua pilihan langsung berlaku dan bisa dibatalkan. Dimuat belakangan.
import { icon } from "./icons.js";
import { BOTTLES, CARDS, COLORS, move, READY, setSlot, SIZES, SLOTS, USUAL } from "./look.js";
import { actions, toast } from "./main.js";
import { look, repaint, S, setLook, storage } from "./state.js";
import { segments } from "./ui.js";
import { back } from "./views.js";

const THEMES = { auto: "Ikut HP", light: "Terang", dark: "Gelap", night: "Gelap saat malam" };
const TINT = { temperature: "temp" };
const tint = (k) => TINT[k] || k;
const theme = () => storage.getItem("fams.theme") || "auto";

const chip = (act, value, label, on, more = "") => `<button class="chip" data-act="${act}" data-value="${value}" aria-pressed="${on}" ${more}>${label}</button>`;
const chips = (act, options, chosen, more) => `<div class="chips">${options.map(([v, label]) => chip(act, v, label, String(v) === String(chosen), more)).join("")}</div>`;
const toggle = (id, on, name, text) => `<button class="row toggle" role="switch" aria-checked="${on}" data-act="look-part" data-id="${id}"><span class="row-main"><b>${name}</b><small>${text}</small></span><i class="switch" aria-hidden="true"></i></button>`;

/** Gambar kecil Beranda, supaya hasilnya terlihat tanpa bolak-balik halaman. */
function preview(l) {
  const odd = l.cards.length % 2;
  const cards = l.cards.map((k, i) => `<span class="t-${tint(k)} ${odd && i === l.cards.length - 1 ? "wide" : ""}">${icon(tint(k))}</span>`).join("");
  const nav = ["home", SLOTS[l.nav[0]][0], "plus", SLOTS[l.nav[1]][0], "more"].map((n) => `<b class="${n}">${icon(n)}</b>`).join("");
  return `<div class="mini" aria-hidden="true"><i class="mini-hello"></i>${l.hide.includes("story") ? "" : '<i class="mini-line"></i>'}<div class="mini-board">${cards}</div>${l.hide.includes("recent") ? "" : '<i class="mini-line tall"></i>'}<div class="mini-nav">${nav}</div></div>`;
}

const TAB = {
  look: (l) => `<section class="card"><h2>Terang atau gelap</h2>${chips("theme", Object.entries(THEMES), theme())}</section>
    <section class="card"><h2>Warna tombol</h2><div class="swatches">${Object.entries(COLORS).map(([k, name]) => `<button data-act="look-set" data-id="color" data-value="${k}" aria-pressed="${k === l.color}"><i data-color="${k}">${k === l.color ? icon("check") : ""}</i>${name}</button>`).join("")}</div></section>
    <section class="card"><h2>Ukuran tulisan</h2>${chips("look-set", Object.entries(SIZES), l.size, 'data-id="size"')}</section>`,
  home: (l) => {
    const same = Object.entries(READY).find(([, [, cards]]) => cards.join() === l.cards.join())?.[0];
    const row = (k, i) => `<div class="row edit t-${tint(k)}"><span class="dot">${icon(tint(k))}</span><span class="row-main"><b>${CARDS[k]}</b></span><span class="row-side">
      <button class="mini-btn" data-act="look-move" data-id="${k}" data-value="-1" aria-label="Naikkan ${CARDS[k]}" ${i ? "" : "disabled"}>${icon("up")}</button><button class="mini-btn" data-act="look-move" data-id="${k}" data-value="1" aria-label="Turunkan ${CARDS[k]}" ${i < l.cards.length - 1 ? "" : "disabled"}>${icon("down")}</button><button class="mini-btn" data-act="look-hide" data-id="${k}" aria-label="Sembunyikan ${CARDS[k]}" ${l.cards.length > 1 ? "" : "disabled"}>${icon("close")}</button></span></div>`;
    const rest = Object.keys(CARDS).filter((k) => !l.cards.includes(k));
    return `<section class="card"><h2>Susunan siap pakai</h2>${chips("look-ready", Object.entries(READY).map(([k, [name]]) => [k, name]), same)}</section>
      <section class="card list"><h2>Kartu yang tampil</h2>${l.cards.map(row).join("")}</section>
      ${rest.length ? `<section class="card"><h2>Tambahkan kartu</h2><div class="chips">${rest.map((k) => `<button class="chip add t-${tint(k)}" data-act="look-show" data-id="${k}">${icon("plus")}${CARDS[k]}</button>`).join("")}</div></section>` : ""}
      <section class="card list"><h2>Bagian lain</h2>${toggle("story", !l.hide.includes("story"), "Kotak tulis", "Catat lewat kalimat atau suara")}${toggle("recent", !l.hide.includes("recent"), "Catatan terbaru", "Lima catatan terakhir")}${toggle("art", !l.hide.includes("art"), "Gambar jendela", "Di kartu sapaan")}</section>
      <p class="hint">Kartu yang disembunyikan tetap bisa dicatat lewat tombol +. Timer yang berjalan dan peringatan selalu tampil.</p>`;
  },
  button: (l) => {
    const slot = (at, name) => `<h3>${name}</h3>${chips("look-slot", Object.entries(SLOTS).map(([k, [, label]]) => [k, label]), l.nav[at], `data-id="${at}"`)}`;
    return `<section class="card slots"><h2>Menu bawah</h2><p>Beranda, tombol +, dan Lainnya selalu ada.</p>${slot(0, "Sebelah kiri +")}${slot(1, "Sebelah kanan +")}</section>
      <section class="card slots"><h2>Tombol sekali ketuk</h2><h3>Popok</h3>${chips("look-set", [["wet", "Pipis"], ["both", "Pipis + BAB"]], l.diaper, 'data-id="diaper"')}
        <h3>Botol</h3>${chips("look-set", [["auto", "Ikut kebiasaan"], ...BOTTLES.map((n) => [n, `${n} ml`])], l.bottle, 'data-id="bottle"')}</section>
      ${S.home?.auto?.suggest === false ? '<p class="hint">Tombol sekali ketuk sedang dimatikan. Nyalakan lagi di Lainnya, lalu Otomatis.</p>' : '<p class="hint">"Ikut kebiasaan" memakai jumlah botol tiga hari terakhir. Setiap catatan bisa diurungkan dari pesannya.</p>'}`;
  },
};

export function custom() {
  const l = look();
  return `<main>${back("Atur tampilan")}
    <section class="card mini-card">${preview(l)}<div><h2>Beranda Anda</h2><p>Langsung berlaku, hanya di HP ini. Catatan keluarga tidak berubah.</p><a class="btn" href="#/home">${icon("home")}Lihat</a></div></section>
    ${segments("look-tab", S.lookTab, [["look", "Tampilan"], ["home", "Beranda"], ["button", "Tombol"]])}
    ${TAB[S.lookTab](l)}<button class="btn wide" data-act="look-reset">Kembalikan ke bawaan</button></main>`;
}

const number = (v) => (v !== "" && !Number.isNaN(Number(v)) ? Number(v) : v);
const cards = (next) => setLook({ cards: next });
Object.assign(actions, {
  "look-tab": (el) => {
    S.lookTab = el.dataset.value;
    repaint();
  },
  "look-set": (el) => setLook({ [el.dataset.id]: number(el.dataset.value) }),
  "look-move": (el) => cards(move(look().cards, el.dataset.id, Number(el.dataset.value))),
  "look-hide": (el) => {
    const before = look().cards;
    cards(before.filter((k) => k !== el.dataset.id));
    toast(`${CARDS[el.dataset.id]} disembunyikan`, { run: () => cards(before) });
  },
  "look-show": (el) => cards([...look().cards, el.dataset.id]),
  "look-ready": (el) => {
    const before = look().cards;
    cards(READY[el.dataset.value][1]);
    toast(`Susunan ${READY[el.dataset.value][0]} dipakai`, { run: () => cards(before) });
  },
  "look-part": (el) => {
    const { hide } = look();
    const { id } = el.dataset;
    setLook({ hide: hide.includes(id) ? hide.filter((x) => x !== id) : [...hide, id] });
  },
  "look-slot": (el) => setLook({ nav: setSlot(look().nav, Number(el.dataset.id), el.dataset.value) }),
  "look-reset": () => {
    const before = [look(), theme()];
    const put = ([l, t]) => {
      storage.setItem("fams.theme", t);
      setLook(l);
    };
    put([USUAL, "auto"]);
    toast("Kembali ke tampilan bawaan", { run: () => put(before) });
  },
});
