// Tinta cetak yang dipakai di seluruh halaman. Data hanya menyebut namanya, warnanya ada di sini.

export const PAPER = "#f3f1ea";
export const BLACK = "#17161a";

export const INKS = {
  kunyit: "#f2b51d",
  laut: "#1d63b8",
  nila: "#2c3a8f",
  cabai: "#e74c30",
  terung: "#6a3d9a",
  daun: "#33955b",
  toska: "#17998c",
  karat: "#a9531f",
  jambu: "#ef7f9a",
  abu: "#4b4f58",
};

const channel = (value) => {
  const part = value / 255;
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
};

/** Terang relatif sebuah warna heksadesimal menurut WCAG, 0 hitam sampai 1 putih. */
export function luminance(hex) {
  const number = parseInt(hex.slice(1), 16);
  const [r, g, b] = [number >> 16, (number >> 8) & 255, number & 255].map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Warna tulisan yang paling terbaca di atas tinta ini. */
export function textOn(ink) {
  const ground = luminance(INKS[ink] ?? ink);
  return contrast(ground, luminance(BLACK)) >= contrast(ground, luminance(PAPER)) ? BLACK : PAPER;
}
