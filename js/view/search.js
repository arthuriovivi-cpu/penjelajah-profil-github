// Kotak pencarian: membuka profil, dan menjelaskan kalau gagal.

import { $, el } from "../dom.js";
import { cleanLogin } from "../github.js";
import { clock } from "../words.js";

export function createSearch({ onOpen, suggest }) {
  const form = $("cari");
  const input = $("cari-teks");
  const button = form.querySelector("button");
  const message = $("cari-kabar");
  const intro = $("perkenalan");

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const login = cleanLogin(input.value);
    if (!login) {
      say(
        input.value.trim()
          ? "Username GitHub hanya berisi huruf, angka, dan tanda hubung."
          : "Ketik dulu username-nya.",
      );
      input.focus();
      return;
    }
    input.value = login;
    input.blur(); // papan ketik di HP menutup supaya piringannya kelihatan
    onOpen(login);
  });
  input.addEventListener("input", clear);
  document.addEventListener("keydown", ({ key }) => key === "Escape" && clear());
  document.addEventListener("pointerdown", ({ target }) => !form.contains(target) && clear());

  /** Sebelum ada album, pesannya menggantikan perkenalan situs supaya tidak menutupi apa pun. */
  function say(text) {
    const box = $("panggung").hasAttribute("data-empty") ? intro : message;
    message.hidden = box !== message;
    box.replaceChildren(el("p", { text }));
    return box;
  }

  function clear() {
    message.hidden = true;
    message.replaceChildren();
  }

  function busy(login) {
    form.toggleAttribute("data-busy", Boolean(login));
    button.textContent = login ? "Mengambil…" : "Cari";
    if (login) clear();
  }

  async function fail(error, login, hasRecent) {
    if (error.kind === "limit") {
      const meanwhile = hasRecent ? " Yang pernah kamu putar tetap bisa dibuka dari rak." : "";
      say(
        `GitHub membatasi 60 permintaan per jam untuk satu jaringan, dan jatahnya sudah habis. Coba lagi ${clock(error.resetAt)}.${meanwhile}`,
      );
    } else if (error.kind === "offline") {
      say("GitHub tidak bisa dihubungi. Periksa sambungan internetmu, lalu coba lagi.");
    } else if (error.kind === "not-found") {
      const box = say(`Tidak ada akun GitHub bernama ${login}.`);
      const note = box.firstChild;
      const people = await suggest(login);
      if (box.firstChild !== note || !people.length) return; // pesannya sudah berganti
      const buttons = people.map((person) =>
        el("button", { type: "button", text: person.login, onclick: () => onOpen(person.login) }),
      );
      box.append(el("p", { class: "maybe" }, el("span", { text: "Mungkin maksudmu" }), ...buttons));
    } else {
      say("GitHub sedang bermasalah. Tunggu sebentar, lalu coba lagi.");
    }
  }

  return {
    busy,
    fail,
    clear,
    /** Profilnya sudah dapat, jadi kotaknya siap untuk nama berikutnya. */
    done() {
      busy(null);
      input.value = "";
    },
    focus: () => input.select(),
  };
}
