// Huruf sebagai gambar: memecah nama jadi baris, lalu merentangkan tiap huruf sampai pas di kotaknya.

const WIDTHS = [50, 65, 80, 100, 125, 150]; // lebar Anybody yang tersedia, sama dengan press.js
const SIZE = 100; // ukuran font saat mengukur, hasilnya diskalakan ke kotak
const EMOJI = /[\p{Extended_Pictographic}\p{RI}](?:\u200d|\ufe0f|\p{Emoji_Modifier})*/gu;
const JOINED = /\p{Script=Arabic}/u; // hurufnya menyambung, jadi satu kata tidak boleh dipecah
const SQUARE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
// Nama Jepang empat kanji hampir selalu dua-dua, jadi tengahnya dianggap batas kata.
const WORDS = /(?<=\s)|(?<=^\p{Script=Han}{2})(?=\p{Script=Han}{2}$)/u;
const PARTS = /(?<=[-_./])|(?<=\p{Ll})(?=\p{Lu})/u; // tempat memecah kata yang kepanjangan
const segmenter = new Intl.Segmenter();

export const isLetter = (unit) => /[\p{L}\p{N}]/u.test(unit);

/** Nama tanpa emoji. Nama yang isinya bukan huruf diganti login. */
export function plainName({ title, login }) {
  const name = title.replace(EMOJI, "").trim();
  return isLetter(name) ? name : login;
}

/** Panjang baris dalam hitungan huruf Latin; huruf Jepang, Cina, dan Korea dihitung dua. */
export const lengthOf = (text) =>
  [...text].reduce((sum, letter) => sum + (SQUARE.test(letter) ? 2 : 1), 0);

/**
 * Memecah nama jadi baris huruf besar. Kata digabung selama barisnya tidak lebih dari `most`
 * huruf. Kata yang lebih dari `longest` dipecah, kalau perlu di tengah.
 */
export function breakLines(name, most, longest = most + 4) {
  const words = name
    .split(WORDS)
    .flatMap((word) => (lengthOf(word.trim()) > longest ? word.split(PARTS) : word));
  const rows = [];
  for (const word of words) {
    const joined = (rows.at(-1) ?? "") + word;
    if (rows.length && lengthOf(joined.trim()) <= most) rows[rows.length - 1] = joined;
    else rows.push(word);
  }
  return rows.flatMap((row) => splitLong(row.trim().toUpperCase(), most, longest));
}

function splitLong(row, most, longest) {
  if (lengthOf(row) <= longest) return [row];
  const letters = [...segmenter.segment(row)].map(({ segment }) => segment);
  const size = Math.ceil(letters.length / Math.ceil(lengthOf(row) / most));
  const pieces = [];
  for (let i = 0; i < letters.length; i += size) pieces.push(letters.slice(i, i + size).join(""));
  return pieces;
}

/** Huruf sebuah baris, urut dari kiri ke kanan seperti tampaknya. Untuk aksara Arab: kata. */
export function unitsOf(row) {
  if (JOINED.test(row)) return row.split(/(\s+)/).reverse();
  const units = [...segmenter.segment(row)].map(({ segment }) => segment);
  return /\p{Script=Hebrew}/u.test(row) ? units.reverse() : units;
}

function inkOf(ctx, text, width) {
  ctx.font = `900 ${SIZE}px "Anybody ${width}", sans-serif`;
  ctx.textAlign = "left";
  const box = ctx.measureText(text);
  return {
    font: ctx.font,
    left: -box.actualBoundingBoxLeft,
    across: box.actualBoundingBoxLeft + box.actualBoundingBoxRight,
    top: box.actualBoundingBoxAscent,
    bottom: box.actualBoundingBoxDescent,
  };
}

/** Batas atas dan bawah bersama, supaya semua huruf sebuah nama berdiri di garis yang sama. */
export function frameOf(ctx, text) {
  const { top, bottom } = inkOf(ctx, text, 80);
  return { top, bottom };
}

/** Lebar wajar sebuah huruf dibanding huruf lain: I sempit, M dan W lebar. */
export const naturalWidth = (ctx, unit) =>
  isLetter(unit) || unit.trim() ? 0.15 + inkOf(ctx, unit, 80).across / SIZE : 0.3;

/**
 * Menyiapkan teks yang pas sebesar kotaknya: dipilih lebar huruf yang paling dekat, sisanya
 * direntangkan. Mengembalikan fungsi `draw(ctx)` yang bisa dipanggil berkali-kali.
 */
export function fitType(ctx, text, { x, y, width, height }, frame) {
  const shapes = WIDTHS.map((name) => ({ ...inkOf(ctx, text, name), ...frame }));
  const stretch = (ink) => Math.abs(Math.log((width / height) * (tall(ink) / ink.across)));
  const ink = shapes.reduce((best, next) => (stretch(next) < stretch(best) ? next : best));
  if (!(ink.across > 0) || width <= 0 || height <= 0) return () => {};
  const [across, down] = [width / ink.across, height / tall(ink)];
  return (pen) => {
    pen.save();
    pen.font = ink.font;
    pen.textAlign = "left";
    pen.translate(x, y);
    pen.scale(across, down);
    pen.fillText(text, -ink.left, ink.top);
    pen.restore();
  };
}

const tall = (ink) => ink.top + ink.bottom;
