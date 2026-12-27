// Pemutar ringkas di dasar layar HP, muncul saat pemutar besarnya tergulung keluar layar.

import { $, isCalm } from "../dom.js";
import { INKS } from "../inks.js";

export function createMini(player) {
  const box = $("ringkas");
  const deck = document.querySelector(".deck");
  let away = false;

  const update = () => {
    box.hidden = !away || !player.track();
  };

  new IntersectionObserver(
    ([entry]) => {
      away = !entry.isIntersecting;
      update();
    },
    { rootMargin: "-90px 0px 0px" },
  ).observe(deck);

  $("ringkas-putar").addEventListener("click", player.toggle);
  $("ringkas-kembali").addEventListener("click", () => {
    deck.scrollIntoView({ block: "center", behavior: isCalm() ? "auto" : "smooth" });
  });

  return {
    now(track, title) {
      if (track) {
        $("ringkas-judul").textContent = track.name;
        $("ringkas-nama").textContent = title;
        box.style.setProperty("--ink", INKS[track.ink]);
      }
      update();
    },
    setPlaying(playing) {
      box.classList.toggle("is-playing", playing);
      $("ringkas-putar").setAttribute("aria-label", playing ? "Jeda" : "Putar");
    },
  };
}
