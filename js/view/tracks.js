// Repo yang sedang diputar, grafik bahasa, dan daftar semua repo di sisi ini.

import { countLanguages } from "../album.js";
import { $, el, isCalm, webAddress } from "../dom.js";
import { INKS } from "../inks.js";
import { ago, count, duration } from "../words.js";
import { fitTitle } from "./type.js";

const LANGUAGES_SHOWN = 5;
const SHORT_LIST = 8; // baris yang tampil di HP sebelum daftarnya dibuka, sama dengan di tracks.css
const SORTS = {
  urutan: { name: "Urutan piringan", compare: (a, b) => a.n - b.n },
  bintang: { name: "Bintang terbanyak", compare: (a, b) => b.stars - a.stars || a.n - b.n },
  terbaru: { name: "Terakhir diubah", compare: (a, b) => b.pushed.localeCompare(a.pushed) },
  lama: { name: "Paling lama dikerjakan", compare: (a, b) => b.days - a.days || a.n - b.n },
  nama: { name: "Nama", compare: (a, b) => a.name.localeCompare(b.name, "id") },
};

export function createTracks({ onPick, onSide, onLanguage }) {
  let album = null;
  let sideName = "a";
  let language;
  let sort = "urutan";
  let current = null;
  const rows = new Map();

  function show(nextAlbum, name) {
    const focused = document.activeElement;
    const hadFocus = $("kepala-daftar").contains(focused) || $("sekarang").contains(focused);
    album = nextAlbum;
    sideName = name;
    language = undefined;
    current = null;
    $("lembar").hidden = !album.sides.a.tracks.length && !album.sides.b.tracks.length;
    $("daftar").classList.add("is-short");
    renderLanguages();
    renderHead();
    renderList();
    $("daftar").scrollTop = 0;
    if (hadFocus) $("kepala-daftar").querySelector("[aria-pressed=true]").focus();
  }

  // ---------- Repo yang sedang diputar ----------

  function now(track) {
    rows.get(current)?.removeAttribute("aria-current");
    current = track;
    const row = rows.get(track);
    row?.setAttribute("aria-current", "true");
    keepInView(row);
    renderNow(track);
  }

  function renderNow(track) {
    const box = $("sekarang");
    if (!track) {
      box.replaceChildren(...waiting());
      refit();
      return;
    }
    const title = el("h2", { text: track.name });
    const home = webAddress(track.homepage);
    box.replaceChildren(
      title,
      el("p", { class: "about", text: track.description, hidden: !track.description }),
      el("p", { class: "facts", text: factsOf(track) }),
      el(
        "p",
        { class: "links" },
        el("a", { href: track.url, target: "_blank", rel: "noopener", text: "Buka di GitHub" }),
        home &&
          el("a", { href: home.href, target: "_blank", rel: "noopener", text: "Lihat situsnya" }),
      ),
    );
    fitTitle(title);
  }

  // ---------- Bahasa ----------

  function renderLanguages(all = false) {
    const list = countLanguages(album.sides[sideName].tracks);
    const shown = all || list.length <= LANGUAGES_SHOWN + 1 ? list : list.slice(0, LANGUAGES_SHOWN);
    const box = $("bahasa");
    box.hidden = !list.length;
    box.replaceChildren(
      el(
        "div",
        { class: "bar", "aria-hidden": "true" },
        ...list.map(({ ink, share }) =>
          el("i", { style: `background:${INKS[ink]};flex-grow:${share}` }),
        ),
      ),
      el(
        "div",
        { class: "names" },
        ...shown.map((item) =>
          el(
            "button",
            {
              type: "button",
              "aria-pressed": String(item.name === language),
              onclick: (event) => toggleLanguage(item.name, event.currentTarget),
            },
            el("i", { style: `background:${INKS[item.ink]}` }),
            el("span", { text: item.name ?? "Tanpa bahasa" }),
            el("b", { text: item.count }),
          ),
        ),
        shown.length < list.length &&
          el("button", {
            type: "button",
            text: `${list.length - shown.length} bahasa lain`,
            onclick: () => {
              renderLanguages(true);
              $("bahasa").querySelectorAll("button")[LANGUAGES_SHOWN].focus();
            },
          }),
      ),
    );
  }

  /** Satu bahasa disorot: alur lain diredupkan dan daftarnya disaring. Ditekan lagi untuk melepas. */
  function toggleLanguage(name, button) {
    language = language === name ? undefined : name;
    for (const other of $("bahasa").querySelectorAll("[aria-pressed]")) {
      other.setAttribute("aria-pressed", String(other === button && language !== undefined));
    }
    renderList();
    onLanguage(language);
  }

  // ---------- Daftar ----------

  function renderHead() {
    const { a, b } = album.sides;
    const tab = (name, side, text) =>
      el(
        "button",
        {
          type: "button",
          "aria-pressed": String(sideName === name),
          disabled: !side.tracks.length,
          onclick: () => sideName !== name && onSide(name),
        },
        el("b", { text: `Sisi ${name.toUpperCase()}` }),
        el("span", { text: `${side.tracks.length} ${text}` }),
      );
    $("kepala-daftar").replaceChildren(
      el("div", { class: "sides" }, tab("a", a, "repo sendiri"), tab("b", b, "fork")),
      el(
        "label",
        { class: "sort" },
        el("span", { class: "sr", text: "Urutkan" }),
        el(
          "select",
          {
            onchange: (event) => {
              sort = event.target.value;
              renderList();
            },
          },
          ...Object.entries(SORTS).map(([value, { name }]) =>
            el("option", { value, text: name, selected: value === sort }),
          ),
        ),
      ),
    );
  }

  function renderList() {
    rows.clear();
    const tracks = album.sides[sideName].tracks
      .filter((track) => language === undefined || track.language === language)
      .sort(SORTS[sort].compare);
    $("daftar").replaceChildren(
      ...tracks.map((track) => {
        const button = el(
          "button",
          { type: "button", onclick: () => onPick(track) },
          el("span", { class: "n", text: track.n }),
          el("i", { style: `background:${INKS[track.ink]}` }),
          el("span", { class: "name", text: track.name }),
          track.stars > 0 && el("span", { class: "stars", text: `${count(track.stars)} ★` }),
          el("span", {
            class: "life",
            text: track.untouched ? "belum diubah" : duration(track.days),
          }),
        );
        rows.set(track, button);
        return el("li", {}, button);
      }),
    );
    rows.get(current)?.setAttribute("aria-current", "true");
    const isShort = $("daftar").classList.contains("is-short");
    $("semua").hidden = !isShort || tracks.length <= SHORT_LIST;
    $("semua").textContent = `Tampilkan semua ${tracks.length} repo`;
  }

  $("semua").addEventListener("click", () => {
    $("daftar").classList.remove("is-short");
    $("semua").hidden = true;
    $("daftar").children[SHORT_LIST].firstElementChild.focus({ preventScroll: true });
  });

  /** Daftar bergulir sendiri mengikuti jarum, kecuali sedang ditunjuk atau dijelajahi keyboard. */
  function keepInView(row) {
    const list = $("daftar");
    if (!row || list.scrollHeight <= list.clientHeight + 1) return;
    if (list.matches(":hover, :has(:focus-visible)")) return;
    const top = row.parentElement.offsetTop - list.offsetTop;
    if (top < list.scrollTop + 40 || top > list.scrollTop + list.clientHeight - 90) {
      list.scrollTo({ top: top - list.clientHeight / 3, behavior: isCalm() ? "auto" : "smooth" });
    }
  }

  /** Sebelum jarumnya turun: ajakan memutar, atau penjelasan kalau piringannya kosong. */
  function waiting() {
    const { length } = album.sides[sideName].tracks;
    if (!length) {
      return [
        el("h2", { text: "Masih polos" }),
        el("p", {
          class: "about",
          text: "Akun ini belum punya repo publik. Begitu ada, alurnya muncul di piringan.",
        }),
      ];
    }
    return [
      el("h2", { text: "Siap diputar" }),
      el("p", {
        class: "about",
        text: `Ini profil GitHub ${album.title} dalam bentuk piringan hitam. Tiap alur satu repo, dan bunyinya gamelan. Tekan tombol putar di bawah piringannya, atau ketuk alur mana pun.`,
      }),
    ];
  }

  /** Jarumnya sampai di akhir sisi ini: ceritanya selesai di repo terbaru. */
  function ended() {
    const last = album.sides[sideName].tracks.at(-1);
    const other = sideName === "a" ? "b" : "a";
    const next = album.sides[other].tracks.length;
    const title = el("h2", { text: "Sisi ini habis" });
    const flip = el("button", {
      type: "button",
      text: `Balik ke Sisi ${other.toUpperCase()}`,
      onclick: () => onSide(other, true),
    });
    const kind = sideName === "a" ? "repo" : "fork";
    $("sekarang").replaceChildren(
      title,
      el("p", {
        class: "about",
        text: `Berhenti di ${last.name}, ${kind} terbaru ${album.title}.`,
      }),
      ...(next ? [flip] : []),
    );
    fitTitle(title);
  }

  /** Ukuran judulnya dihitung lagi, misalnya sesudah layarnya diputar. */
  function refit() {
    const title = $("sekarang").querySelector("h2");
    if (title) fitTitle(title);
  }
  addEventListener("resize", refit);

  return {
    show,
    now,
    ended,
    progress(value) {
      rows.get(current)?.style.setProperty("--played", value.toFixed(3));
    },
  };
}

function factsOf(track) {
  const parts = [];
  if (track.language) {
    const instrument = track.instrument === "gender" ? "gendèr" : track.instrument;
    parts.push(`Ditulis dengan ${track.language}, jadi bunyinya ${instrument}.`);
  }
  const life = track.days < 2 ? "sehari saja" : duration(track.days);
  parts.push(
    track.untouched
      ? `Di-fork ${ago(track.created)} dan belum diubah.`
      : `Dikerjakan ${life}, terakhir diubah ${ago(track.pushed)}.`,
  );
  const counts = [];
  if (track.stars) counts.push(`${count(track.stars)} bintang`);
  if (track.forks) counts.push(`${count(track.forks)} fork`);
  if (counts.length) parts.push(`${counts.join(" dan ")}.`);
  if (track.archived) parts.push("Sudah diarsipkan.");
  return parts.join(" ");
}
