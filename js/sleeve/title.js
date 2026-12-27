// Menata nama di sampul: dipecah jadi paling banyak tiga baris yang mengisi lebar kotaknya.

const CAP = 0.72; // tinggi kapital dibanding ukuran font, sama dengan di press.js
const TIGHTEST = 0.92; // press.line boleh merapatkan huruf sampai segini
const LOOSEST = 1.14; // dan melebarkannya sampai segini
const GAP = 1.4;

/** Bagian nama yang tidak boleh terpotong: kata, potongan bertanda hubung, atau aksara Asia Timur. */
function unitsOf(text) {
  if (/\s/.test(text)) return { units: text.split(/\s+/), glue: " " };
  if (/[\u3040-\u9fff]/.test(text)) return { units: [...text], glue: "" };
  return { units: text.match(/[^-]*-|[^-]+/g), glue: "" };
}

/** Semua cara membagi nama jadi satu sampai tiga baris. */
function splits(text) {
  const { units, glue } = unitsOf(text.trim());
  const join = (from, to) => units.slice(from, to).join(glue);
  const found = [[join(0)]];
  for (let first = 1; first < units.length; first++) {
    found.push([join(0, first), join(first)]);
    for (let second = first + 1; second < units.length; second++) {
      found.push([join(0, first), join(first, second), join(second)]);
    }
  }
  return found;
}

/** Ukuran sebaris teks per 1 u ukuran font: lebar terapat, lebar terlonggar, tinggi, dan kaki. */
function measure(ctx, text) {
  ctx.save();
  ctx.font = '900 100px "Anybody 150", sans-serif';
  const loosest = ctx.measureText(text).width;
  ctx.font = '900 100px "Anybody 50", sans-serif';
  const box = ctx.measureText(text);
  ctx.restore();
  const up = box.actualBoundingBoxAscent / 100;
  const down = Math.max(0, box.actualBoundingBoxDescent) / 100;
  return {
    tight: (box.width * TIGHTEST) / 100,
    loose: (loosest * LOOSEST) / 100,
    up,
    tall: up + down,
  };
}

/** Ukuran font tiap baris: sama besar, kecuali baris panjang yang sudah mentok di lebar kotak. */
function sizesOf(rows, width, height) {
  const sizes = rows.map((row) => width / row.tight);
  let free = rows.map((_, i) => i);
  let room = height - GAP * (rows.length - 1);
  while (free.length > 0) {
    const share = room / free.reduce((sum, i) => sum + rows[i].tall, 0);
    const full = free.filter((i) => sizes[i] <= share);
    if (full.length === 0) {
      for (const i of free) sizes[i] = share;
      break;
    }
    for (const i of full) room -= sizes[i] * rows[i].tall;
    free = free.filter((i) => !full.includes(i));
  }
  return sizes;
}

/** Nilai sebaris: hurufnya tinggi dan lebar, dan barisnya tidak jauh lebih pendek dari kotak. */
function legibility({ tight, loose }, size, width) {
  const drawn = Math.min(width, loose * size);
  return Math.sqrt((size * drawn) / tight) * (drawn / width);
}

/** Cetak nama di dalam kotak, menempel di tepi atas atau bawahnya. */
export function setTitle(press, text, { x, y, width, height, hang = "top" }) {
  let best = { score: 0 };
  for (const lines of splits(text)) {
    const rows = lines.map((line) => measure(press.ctx, line));
    const sizes = sizesOf(rows, width, height);
    const score = Math.min(...sizes.map((size, i) => legibility(rows[i], size, width)));
    if (score > best.score) best = { lines, rows, sizes, score };
  }
  const { lines, rows, sizes } = best;
  const used = sizes.reduce((sum, size, i) => sum + size * rows[i].tall, GAP * (rows.length - 1));
  const align = /[\u0590-\u08ff]/.test(text) ? "right" : "left"; // Arab dan Ibrani mulai dari kanan
  let top = hang === "bottom" ? y + height - used : y;
  lines.forEach((line, i) => {
    press.line(line, { x, y: top + sizes[i] * rows[i].up, width, height: sizes[i] * CAP, align });
    top += sizes[i] * rows[i].tall + GAP;
  });
}
