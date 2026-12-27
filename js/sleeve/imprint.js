// Keterangan rilis yang ada di semua sampul: nomor, format, dan tahun repo pertama sampai terakhir.

const FORMATS = { single: "Single", ep: "EP", lp: "LP" };
const LEADING = 3.1;

/** Sisi yang digambar: repo sendiri, atau fork kalau repo sendirinya belum ada. */
export const sideOf = ({ sides }) => (sides.a.tracks.length ? sides.a : sides.b);

export function editionOf(album) {
  const { tracks } = sideOf(album);
  const years = new Set(tracks.length ? [tracks[0].year, tracks.at(-1).year] : []);
  return [FORMATS[album.format], [...years].join("–")].filter(Boolean);
}

/** `y` garis bawah baris pertama. Dengan `stacked` tiap keterangan mendapat barisnya sendiri. */
export function imprint(press, album, y, { stacked = false, margin = 5 } = {}) {
  const number = ["Alur", album.id];
  const edition = editionOf(album);
  const print = (lines, options) =>
    lines.forEach((line, i) => press.small(line, { ...options, y: y + i * LEADING }));
  print(stacked ? number : [number.join(" ")], { x: margin });
  print(stacked ? edition : [edition.join(", ")], { x: 100 - margin, align: "right" });
}
