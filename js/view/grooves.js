// Menggambar permukaan piringan: satu alur untuk tiap repo, diwarnai tinta bahasanya.

import { INKS } from "../inks.js";

const VINYL = [20, 19, 22];
const DEPTH = 0.64; // seberapa pekat warna alur di atas hitamnya vinil
const THIN = 6; // piksel; alur yang lebih tipis dari ini dibuat lebih pekat supaya warnanya kelihatan
const LINE = 2.2; // jarak antargaris halus di dalam alur, dalam piksel kanvas

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

const tinted = (ink, depth) =>
  `rgb(${channels(INKS[ink])
    .map((value, i) => Math.round(value * depth + VINYL[i] * (1 - depth)))
    .join(" ")})`;

/**
 * `dimmed(track)` menentukan repo mana yang diredupkan, dipakai saat satu bahasa sedang disorot.
 * Kanvasnya tidak ikut berputar: alur piringan sungguhan pun tampak diam walau piringannya berputar.
 */
export function paintGrooves(canvas, disc, dimmed = () => false) {
  const radius = canvas.width / 2;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, radius, radius);
  ctx.clearRect(-radius, -radius, canvas.width, canvas.width);

  const ring = (from, to, fill) => {
    ctx.beginPath();
    ctx.arc(0, 0, from * radius, 0, Math.PI * 2);
    ctx.moveTo(to * radius, 0);
    ctx.arc(0, 0, to * radius, 0, Math.PI * 2, true);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  ring(disc.edge, 0, `rgb(${VINYL.join(" ")})`);
  ring(disc.edge, disc.edge - 0.007, "rgb(52 51 56)");

  for (const { track, from, to } of disc.grooves) {
    const thin = (from - to) * radius < THIN;
    ring(from, to, tinted(track.ink, dimmed(track) ? 0.14 : thin ? 0.9 : DEPTH));
    if (!thin) paintLines(ctx, track, from * radius, to * radius);
    ring(to, to - 1 / radius, "rgb(0 0 0 / 0.6)");
  }
}

/** Garis-garis halus. Pola terang-gelapnya tetap untuk repo yang sama. */
function paintLines(ctx, track, from, to) {
  let state = (track.id % 2147483646) + 1;
  ctx.lineWidth = 1.1;
  for (let r = from - LINE / 2; r > to; r -= LINE) {
    state = (state * 16807) % 2147483647;
    const chance = state / 2147483647;
    ctx.strokeStyle =
      chance > 0.5
        ? `rgb(255 255 255 / ${0.03 + 0.13 * chance})`
        : `rgb(0 0 0 / ${0.12 + 0.4 * chance})`;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}
