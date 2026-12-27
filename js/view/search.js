// Kotak pencarian: membuka profil, dan menjelaskan kalau gagal.

import { $, el } from "../dom.js";
import { cleanLogin } from "../github.js";
import { clock } from "../words.js";

export function createSearch({ onOpen, suggest }) {
  const form = $("cari");
  const input = $("cari-teks");
  const button = form.querySelector("button");
  const message = $("cari-kabar");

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

  function say(text, ...extra) {
    message.replaceChildren(el("p", { text }), ...extra);
    message.hidden = false;
  }

  function clear() {
    message.hidden = true;
    message.replaceChildren();
  }

  function busy(login) {
    form.toggleAttribute("data-busy", Boolean(login));
    button.textContent = login ? "Mengambil…" : "Putar";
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
      say(`Tidak ada akun GitHub bernama ${login}.`);
      const people = await suggest(login);
      if (message.hidden || !people.length) return;
      message.append(
        el(
          "p",
          { class: "maybe" },
          el("span", { text: "Mungkin maksudmu" }),
          ...people.map((person) =>
            el("button", {
              type: "button",
              text: person.login,
              onclick: () => onOpen(person.login),
            }),
          ),
        ),
      );
    } else {
      say("GitHub sedang bermasalah. Coba lagi sebentar lagi.");
    }
  }

  return { busy, fail, clear, focus: () => input.focus(), set: (login) => (input.value = login) };
}
