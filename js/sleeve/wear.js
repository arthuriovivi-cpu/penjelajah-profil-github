// Sampul akun lama ikut menua: tinta terkikis di sudut, tepi, lipatan, dan bekas bibir piringan.

import { createRandom } from "../random.js";

const LARGEST = 512; // piksel; di sampul yang lebih besar, lembar kikisannya diperbesar
const RIM = 46.8; // jari-jari piringan yang menekan sampul dari dalam
const TOOTH = Float32Array.from({ length: 128 * 128 }, createRandom(33)); // gigi kertas, 0 sampai 1

/** 0 sebelum umur `from`, 1 sesudah umur `to`. */
const grown = (years, from, to) => Math.min(1, Math.max(0, (years - from) / (to - from)));

/** Derau halus 0 sampai 1. Koordinatnya harus positif, dan polanya berulang tiap 128 kotak. */
function noise(x, y) {
  const column = x | 0;
  const row = y | 0;
  const dx = x - column;
  const dy = y - row;
  const left = column & 127;
  const right = (column + 1) & 127;
  const upper = (row & 127) << 7;
  const lower = ((row + 1) & 127) << 7;
  const top = TOOTH[upper | left] + (TOOTH[upper | right] - TOOTH[upper | left]) * dx;
  const bottom = TOOTH[lower | left] + (TOOTH[lower | right] - TOOTH[lower | left]) * dx;
  return top + (bottom - top) * dy;
}

/** Fungsi (x, y) yang menjawab seberapa keras titik itu tergesek: 0 utuh, 1 habis. */
function rubbing(years, random) {
  const shift = random() * 200;
  const corner = 0.5 + 3.4 * grown(years, 2, 18);
  const edge = 0.08 + 1.3 * grown(years, 3, 18) ** 1.3;
  const ring = 0.8 * grown(years, 6, 18) ** 1.15;
  const cx = 50 + (random() - 0.5) * 1.2; // piringannya tidak pernah persis di tengah
  const cy = 50.4 + (random() - 0.5) * 0.8;

  return (x, y) => {
    const side = Math.min(x, 100 - x);
    const flat = Math.min(y, 100 - y);
    const rim = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) - RIM;
    const pressed = ring > 0 && rim > -2.8 && rim < 2.8;
    let depth = Math.min(side, flat); // jarak ke tepi, dengan sudut yang membulat
    if (side < corner && flat < corner) {
      depth = corner - Math.sqrt((corner - side) ** 2 + (corner - flat) ** 2);
    }
    if (depth > 3 && !pressed) return 0;

    const patch = noise(x * 0.09 + shift, y * 0.09); // bagian mana yang sering tergesek
    const nick = noise(x * 0.55, y * 0.55 + shift);
    const load = y > 50 ? 1.4 : 1; // sampul berdiri di tepi bawahnya
    const reach = edge * load * (0.12 + Math.max(0, patch * 3 - 1.15) * nick * 1.5);
    const worn = 1 - depth / reach;
    if (!pressed) return worn;
    const band = ring * Math.exp((rim * rim) / -2.8) * (patch * 2 + nick - 0.75);
    return Math.max(worn, Math.min(0.68, band));
  };
}

/** Lembar bening yang hanya berisi bagian tanpa tinta. Titik tinggi di kertas terkikis duluan. */
function bareSheet(size, rub, color) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = size;
  const ctx = sheet.getContext("2d");
  const image = ctx.createImageData(size, size);
  const { data } = image;
  const unit = 100 / size;
  const sharp = 1 + 3 * (size / LARGEST); // di sampul kecil satu piksel berisi banyak butir: lebih lembut
  for (let row = 0; row < size; row++) {
    const y = (row + 0.5) * unit;
    for (let column = 0; column < size; column++) {
      const x = (column + 0.5) * unit;
      const strength = rub(x, y);
      if (strength <= 0) continue;
      const tooth = TOOTH[((row & 127) << 7) | (column & 127)] + noise(x * 2.2, y * 2.2);
      data[(row * size + column) * 4 + 3] = ((strength - tooth / 2) * sharp + 0.35) * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  return sheet;
}

/** Pojok yang pernah terlipat: garis retak yang tebal tipis dan sedikit bengkok. */
function crease(ctx, random) {
  const [across, down] = [13 + random() * 11, 13 + random() * 11];
  const [right, bottom] = [random() < 0.5, random() < 0.5];
  const steps = 120;
  let bend = 0;
  const crack = Array.from({ length: steps + 1 }, (_, i) => {
    bend += (random() - 0.5) * 0.16;
    const half = random() < 0.12 ? 0 : 0.03 + 0.11 * random();
    return { x: across * (1 - i / steps), y: (down * i) / steps + bend, half };
  });
  ctx.save();
  ctx.translate(right ? 100 : 0, bottom ? 100 : 0);
  ctx.scale(right ? -1 : 1, bottom ? -1 : 1);
  ctx.beginPath();
  for (const { x, y, half } of crack) ctx.lineTo(x + half, y + half);
  for (const { x, y, half } of crack.reverse()) ctx.lineTo(x - half, y - half);
  ctx.fill();
  ctx.restore();
}

/** Panggil sesudah pelat terakhir. Sampul akun di bawah dua tahun masih baru. */
export function wear(press, album) {
  const { ctx } = press;
  const { years } = album;
  if (years < 2) return;
  const random = createRandom(album.id);
  const size = Math.min(LARGEST, ctx.canvas.width);
  ctx.drawImage(bareSheet(size, rubbing(years, random), press.white), 0, 0, 100, 100);
  ctx.fillStyle = press.white;
  if (years >= 12) crease(ctx, random);
  if (years >= 17) crease(ctx, random);
}
