// Ukuran piringan: letak tiap alur, dan hubungan antara jarak jarum dari tengah dengan ketukannya.
// Semua jari-jari dibanding piringan LP, yang tepinya bernilai 1.

export const SIZES = {
  lp: { edge: 1, outer: 0.957, inner: 0.425, label: 0.335 },
  ep: { edge: 0.87, outer: 0.828, inner: 0.415, label: 0.32 },
  single: { edge: 0.75, outer: 0.71, inner: 0.4, label: 0.3 },
};

const WIDEST = 0.034; // lebar satu gatra paling besar, supaya piringan yang masih sepi tampak belum penuh
const GAP = 0.18; // bagian tiap alur yang dibiarkan polos sebagai pemisah
const WIDEST_GAP = 0.009;

/**
 * Menyusun alur dari tepi ke tengah. Tiap alur mendapat `from` (tepi luar) dan `to` (tepi dalam),
 * selebar gatranya. Sisa ruang di dekat label dibiarkan polos.
 */
export function layDisc(side, format) {
  const size = SIZES[format];
  const unit = side.gatra ? Math.min(WIDEST, (size.outer - size.inner) / side.gatra) : 0;
  const grooves = side.tracks.map((track) => {
    const from = size.outer - (track.start / 4) * unit;
    const to = from - track.gatra * unit;
    return { track, from, to: to + Math.min(WIDEST_GAP, (from - to) * GAP) };
  });
  const end = size.outer - side.gatra * unit; // tempat musiknya habis

  const radiusAt = (beat) => size.outer - (Math.min(beat, side.beats) / 4) * unit;
  const beatAt = (radius) =>
    unit ? Math.min(side.beats, Math.max(0, ((size.outer - radius) / unit) * 4)) : 0;

  return { ...size, grooves, end, radiusAt, beatAt };
}

/** Alur di jarak ini dari tengah. Celah sesudah sebuah alur ikut alur itu. */
export const grooveAt = (disc, radius) =>
  radius < disc.end ? undefined : disc.grooves.findLast(({ from }) => radius <= from);

/** Repo yang sedang dilewati jarum pada ketukan ini. */
export const trackAt = (side, beat) => side.tracks.findLast(({ start }) => start <= beat) ?? null;

// ---------- Lengan jarum ----------

// Jarak poros lengan ke tengah piringan dan panjang lengannya mengikuti pemutar sungguhan:
// lengan sedikit lebih panjang, jadi ujungnya melewati poros piringan.
export const ARM = { x: 1.2, y: -0.766, length: 1.523 };
const SPAN = Math.hypot(ARM.x, ARM.y);
const TOWARDS = Math.atan2(-ARM.y, -ARM.x); // arah dari poros lengan ke tengah piringan

/** Sudut lengan (radian, searah jarum jam dari sumbu x) supaya jarumnya tepat di jari-jari ini. */
export function armAngle(radius) {
  const cosine = (SPAN ** 2 + ARM.length ** 2 - radius ** 2) / (2 * SPAN * ARM.length);
  return TOWARDS - Math.acos(Math.min(1, Math.max(-1, cosine)));
}

/** Kebalikannya: jarak jarum dari tengah piringan saat lengannya bersudut ini. */
export const armRadius = (angle) =>
  Math.sqrt(
    SPAN ** 2 + ARM.length ** 2 - 2 * SPAN * ARM.length * Math.cos(Math.min(0, angle - TOWARDS)),
  );
