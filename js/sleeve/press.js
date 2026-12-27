// Mesin cetak sampul: kertas, pelat tinta, dan huruf yang pas selebar kolomnya.
// Semua ukuran memakai satuan u: sampul selalu 100 u kali 100 u, berapa pun pikselnya.

import { BLACK, INKS, PAPER } from "../inks.js";
import { createRandom } from "../random.js";

// Lebar huruf Anybody dalam persen. Tiap lebar punya font sendiri karena Safari belum bisa
// memilih lebar font variabel di canvas.
const WIDTHS = [50, 65, 80, 100, 125, 150];
const CAP = 0.72; // tinggi huruf kapital dibanding ukuran font
const TEXT = '"Mona Sans", sans-serif';

const face = (width, size) => `900 ${size}px "Anybody ${width}", sans-serif`;

/**
 * Font harus selesai dimuat sebelum mencetak, canvas tidak menunggunya sendiri. Yang gagal dimuat
 * diganti huruf bawaan perangkat, supaya halamannya tetap jalan.
 */
export const loadFaces = () =>
  Promise.allSettled([
    ...WIDTHS.map((width) => document.fonts.load(face(width, 40))),
    document.fonts.load(`500 40px ${TEXT}`),
  ]);

/**
 * Kanvas yang dicetak pelat demi pelat. `plates` membatasi jumlah pelat yang dicetak,
 * dipakai untuk memperlihatkan sampul yang sedang dicetak.
 */
export function createPress(canvas, { seed = 1, plates = Infinity } = {}) {
  const ctx = canvas.getContext("2d");
  const scale = canvas.width / 100;
  const random = createRandom(seed);
  let printed = 0;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const color = (ink) => INKS[ink] ?? ink;

  function paper(shade = PAPER) {
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 100, 100);
  }

  /** Satu pelat, satu tinta. Dengan overprint, tinta ini bercampur dengan yang di bawahnya. */
  function plate(ink, draw, { overprint = false } = {}) {
    const slip = [(random() - 0.5) * 0.3, (random() - 0.5) * 0.3]; // cetakan tidak pernah pas betul
    printed += 1;
    if (printed > plates) return;
    ctx.save();
    ctx.translate(...(printed === 1 ? [0, 0] : slip));
    ctx.globalCompositeOperation = overprint ? "multiply" : "source-over";
    ctx.fillStyle = color(ink);
    ctx.strokeStyle = color(ink);
    draw(ctx);
    ctx.restore();
  }

  function measure(text, size, width) {
    ctx.font = face(width, size);
    return ctx.measureText(text).width;
  }

  /**
   * Satu baris besar yang mengisi kotak: teks pendek memakai huruf lebar, teks panjang huruf rapat.
   * `y` garis bawah huruf, `height` tinggi kapitalnya.
   */
  function line(text, { x, y, width, height, align = "left" }) {
    const size = height / CAP;
    const options = WIDTHS.map((name) => ({ name, natural: measure(text, size, name) }));
    const best = options.findLast(({ natural }) => natural * 0.92 <= width) ?? options[0];
    const fit = Math.min(1, width / (best.natural * 0.92)); // masih kepanjangan: kecilkan semuanya
    const natural = best.natural * fit;
    const squeeze = Math.min(1.14, width / natural);
    ctx.save();
    ctx.font = face(best.name, size * fit);
    ctx.translate(align === "right" ? x + width - natural * squeeze : x, y);
    ctx.scale(squeeze, 1);
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  /** Keterangan kecil dengan huruf teks biasa. */
  function small(text, { x, y, size = 2.6, align = "left" }) {
    ctx.save();
    ctx.font = `600 ${size}px ${TEXT}`;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  return { ctx, color, paper, plate, line, small, black: BLACK, white: PAPER };
}
