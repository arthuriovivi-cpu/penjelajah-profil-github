// Mengganti piringan: yang lama masuk ke sampulnya dan turun ke rak, yang baru keluar dari sampulnya.

import { $ } from "../dom.js";

const FLY = { duration: 460, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "both" };
const SHELVE = { duration: 300, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)", fill: "both" };
const RISE = { duration: 420, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)", fill: "both" };

export function createChange({ isCalm }) {
  const disc = $("piringan");
  const sleeve = $("sampul");
  let running = [];

  async function move(element, frames, options) {
    if (isCalm()) return;
    const animation = element.animate(frames, options);
    running.push(animation);
    await animation.finished.catch(() => {});
  }

  /** Titik tengah di halaman, bukan di layar, karena halamannya bisa tergulung sebelum dipakai. */
  const placeOf = ({ left, top, width, height }) => ({
    x: left + width / 2 + scrollX,
    y: top + height / 2 + scrollY,
    size: height,
  });
  const homeOf = (element) => placeOf(element.getBoundingClientRect());
  const travel = (from, to, scale) =>
    `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${scale})`;

  /** Letak piringan saat berada di dalam sampulnya. */
  function inSleeve() {
    const [from, to] = [homeOf(disc), homeOf(sleeve)];
    const edge = Number(getComputedStyle(disc).getPropertyValue("--edge")) || 1;
    return travel(from, to, (to.size * 0.94) / (from.size * edge));
  }

  /** Letak sampul saat masih di tempat ia ditarik dari rak. */
  function atShelf(place) {
    const home = homeOf(sleeve);
    return travel(home, place, place.size / home.size);
  }

  const below = "translateY(calc(var(--shelf-height) + 40dvh)) rotate(4deg)";

  /** Perintah baru membatalkan gerakan yang belum selesai. */
  function reset() {
    for (const animation of running) animation.cancel();
    running = [];
    disc.style.visibility = "";
    sleeve.style.visibility = "";
  }

  return {
    reset,
    async putAway() {
      await move(disc, [{ transform: "none" }, { transform: inSleeve() }], FLY);
      disc.style.visibility = "hidden";
      await move(sleeve, [{ transform: "none" }, { transform: below }], SHELVE);
    },
    placeOf,
    async bringSleeve(from) {
      for (const old of sleeve.getAnimations()) old.cancel(); // supaya letak aslinya terukur
      const transform = from ? atShelf(from) : below;
      await move(sleeve, [{ transform }, { transform: "none" }], from ? FLY : RISE);
    },
    async putOn() {
      reset();
      await move(disc, [{ transform: inSleeve() }, { transform: "none" }], FLY);
      reset();
    },
    hideDisc() {
      disc.style.visibility = "hidden";
    },
    async flip(swap) {
      reset();
      const lifted = "perspective(1600px) scale(1.08)";
      const options = { duration: 240, fill: "both" };
      await move(disc, [{ transform: "none" }, { transform: `${lifted} rotateY(90deg)` }], {
        ...options,
        easing: "ease-in",
      });
      swap();
      await move(disc, [{ transform: `${lifted} rotateY(-90deg)` }, { transform: "none" }], {
        ...options,
        easing: "ease-out",
      });
      reset();
    },
  };
}
