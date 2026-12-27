// Label tengah piringan: judul melengkung mengisi separuh atas, keterangan sisi di separuh bawah.

import { textOn } from "../inks.js";
import { breakLines, fitType, frameOf, naturalWidth, plainName, unitsOf } from "./letters.js";

const RADIUS = 50;
const SPLIT = 42; // batas dua warna
const EDGE = 14; // tinggi huruf paling pinggir sebelum dipotong tepi label

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
/** Separuh lebar label di ketinggian `y`. */
const halfAt = (y) => Math.sqrt(Math.max(0, RADIUS ** 2 - (RADIUS - y) ** 2));

/** Baris pertama judul: tinggi tiap huruf mengikuti lengkung label, sisanya dipotong tepinya. */
function setDome(ctx, row, base) {
  const units = unitsOf(row);
  const widths = units.map((unit) => naturalWidth(ctx, unit));
  const half = halfAt(base - EDGE);
  const scale = (2 * half) / sum(widths);
  const frame = frameOf(ctx, row);
  let x = RADIUS - half;
  units.forEach((unit, i) => {
    const width = widths[i] * scale;
    const top = RADIUS - halfAt(x + width / 2);
    if (unit.trim()) {
      const box = { x: x + 0.35, y: top, width: width - 0.7, height: base - top };
      fitType(ctx, unit, box, frame)(ctx);
    }
    x += width;
  });
}

function setTitle(ctx, name) {
  const [first, ...rest] = breakLines(name, 15);
  const height = rest.length ? Math.min(10, 25 / rest.length) : 0;
  const base = SPLIT - 1.4 - rest.length * (height + 1);
  setDome(ctx, first, base);
  rest.forEach((row, i) => {
    const y = base + 1 + i * (height + 1);
    const half = halfAt(y) - 2;
    fitType(ctx, row, { x: RADIUS - half, y, width: 2 * half, height })(ctx);
  });
}

/** 45 untuk single, 33⅓ untuk lainnya. Pecahannya disusun sendiri karena hurufnya tidak ada. */
function setSpeed(ctx, single, x, y, height) {
  fitType(ctx, single ? "45" : "33", { x, y, width: height * 1.5, height })(ctx);
  if (single) return;
  const [left, width] = [x + height * 1.6, height * 0.42];
  const part = height * 0.44;
  fitType(ctx, "1", { x: left + width * 0.2, y, width: width * 0.55, height: part })(ctx);
  ctx.fillRect(left, y + height * 0.47, width, height * 0.07);
  fitType(ctx, "3", { x: left, y: y + height - part, width, height: part })(ctx);
}

/** Mencetak label untuk satu sisi. Sisi B memakai tinta yang sama dengan warna ditukar. */
export function printLabel(press, album, { side }) {
  const { ctx } = press;
  const [first, second] = album.inks;
  const [top, bottom] = side === "a" ? [first, second] : [second, first];
  const count = `${album.sides[side].tracks.length} repo`;
  press.paper();
  press.plate(top, () => {
    ctx.fillRect(-1, -1, 102, SPLIT + 2);
    ctx.fillStyle = textOn(top);
    setTitle(ctx, plainName(album));
  });
  press.plate(bottom, () => {
    ctx.fillRect(-1, SPLIT, 102, 102 - SPLIT);
    ctx.fillStyle = textOn(bottom);
    setSpeed(ctx, album.format === "single", 7, 45.5, 9);
    const width = Math.min(30, count.length * 4.9);
    fitType(ctx, count, { x: 93 - width, y: 45.5, width, height: 9 }, frameOf(ctx, "H"))(ctx);
    fitType(ctx, `Sisi ${side.toUpperCase()}`, { x: 21, y: 61, width: 58, height: 17 })(ctx);
    press.small(`Alur ${album.id}`, { x: 50, y: 88.5, size: 5, align: "center" });
  });
}
