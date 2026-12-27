// Sampul dari bentuk datar. Tiap irisan, cincin, dan gong adalah repo atau tahun di profilnya.

import { INKS, luminance, textOn } from "../inks.js";
import { imprint, sideOf } from "./imprint.js";
import { setTitle } from "./title.js";

function circle(ctx, x, y, radius) {
  ctx.moveTo(x + radius, y);
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

/** Tinta kedua: dari dua pilihan, yang terangnya paling beda dengan tinta utama. */
function partner([main, second, third]) {
  const light = (ink) => luminance(INKS[ink]) + 0.05;
  const contrast = (ink) => Math.max(light(ink) / light(main), light(main) / light(ink));
  return contrast(third) > contrast(second) + 0.6 ? third : second;
}

/**
 * Tinta utama memenuhi sampul kecuali di dalam bentuk `hole`, lalu tinta kedua menumpuk di `over`.
 * Di tinta gelap tulisannya dibiarkan berupa kertas kosong, di tinta terang tulisannya hitam.
 */
function printOnGround(press, album, { hole, over, words }) {
  const letters = textOn(album.inks[0]);
  const fill = (ctx, shape) => {
    ctx.beginPath();
    shape(ctx);
    ctx.fill();
  };
  press.plate(album.inks[0], (ctx) => {
    ctx.fillRect(0, 0, 100, 100);
    ctx.fillStyle = press.white;
    fill(ctx, hole);
    if (letters === press.white) words();
  });
  if (over) press.plate(partner(album.inks), (ctx) => fill(ctx, over), { overprint: true });
  if (letters === press.black) press.plate(letters, words);
}

// ---------- Irisan ----------

/** Letak sebuah tanggal dalam setahun: -1 awal Januari, 1 akhir Desember. */
function season(date) {
  const year = new Date(date).getUTCFullYear();
  const [start, end] = [Date.UTC(year, 0), Date.UTC(year + 1, 0)];
  return ((Date.parse(date) - start) / (end - start)) * 2 - 1;
}

/** Iris piringan dari atas ke bawah, satu irisan per repo, lalu geser menurut tanggal dibuatnya. */
function slicedDisc(ctx, { tracks, gatra }, { x, y, radius, reach }) {
  let depth = -1;
  const slices = tracks.map((track) => {
    const from = Math.asin(depth);
    depth = Math.min(1, depth + (2 * track.gatra) / gatra);
    return { from, to: Math.asin(depth), x: x + season(track.created) * reach };
  });
  // Satu garis keliling saja: turun lewat tepi kanan, naik lewat tepi kiri. Jadi tidak ada celah.
  for (const slice of slices) ctx.arc(slice.x, y, radius, slice.from, slice.to);
  for (const slice of slices.reverse()) {
    ctx.arc(slice.x, y, radius, Math.PI - slice.to, Math.PI - slice.from);
  }
}

function printSlices(press, album) {
  const side = sideOf(album);
  const disc = { x: 50, y: 40, radius: 36.5, reach: 13.5 };
  const whole = (ctx) => circle(ctx, disc.x, disc.y, disc.radius);
  printOnGround(press, album, {
    hole: side.tracks.length ? (ctx) => slicedDisc(ctx, side, disc) : whole,
    over: whole,
    words() {
      imprint(press, album, 5.8, { stacked: true });
      setTitle(press, album.title, { x: 5, y: 80, width: 90, height: 15.5, hang: "bottom" });
    },
  });
}

// ---------- Corong ----------

/** Repo dihitung per tahun, atau per bulan kalau semuanya baru dari satu atau dua tahun. */
const isYearly = (tracks) => new Set(tracks.map(({ year }) => year)).size > 2;

function harvest(tracks) {
  const periodOf = isYearly(tracks) ? ({ year }) => year : ({ created }) => created.slice(0, 7);
  const counts = new Map();
  for (const track of tracks) {
    const period = periodOf(track);
    counts.set(period, (counts.get(period) ?? 0) + 1);
  }
  return [...counts.values()];
}

function printRings(press, album) {
  const { tracks } = sideOf(album);
  const hook = { x: 38, y: 23.5 }; // semua lingkaran menggantung di titik ini
  const widest = 58;
  const words = () => {
    imprint(press, album, 6.6);
    setTitle(press, album.title, { x: 5, y: 9.4, width: 90, height: 12, hang: "bottom" });
  };
  const hang = (ctx, radius) => circle(ctx, hook.x, hook.y + radius, radius);
  if (tracks.length === 0) {
    printOnGround(press, album, { hole: (ctx) => hang(ctx, widest), words });
    return;
  }

  const counts = harvest(tracks);
  let made = 0;
  const radii = counts.map((count) => {
    made += count;
    return Math.sqrt(made / tracks.length) * widest; // luasnya semua repo sampai saat itu
  });

  // Dua pelat memberi empat warna: 0 tinta utama, 1 tinta kedua, 2 keduanya bertumpuk, 3 kertas.
  // Masa paling ramai memakai tinta utama, dan cincin terluar tidak boleh hilang jadi kertas.
  const busiest = counts.indexOf(Math.max(...counts));
  const tones = counts.map((_, i) => {
    const tone = Math.abs(i - busiest) % 4;
    return tone === 3 && i === counts.length - 1 ? 0 : tone;
  });
  const rings = (wanted) => (ctx) => {
    ctx.beginPath();
    radii.forEach((radius, i) => {
      if (!wanted.includes(tones[i])) return;
      hang(ctx, radius);
      if (i > 0) hang(ctx, radii[i - 1]);
    });
    ctx.fill("evenodd");
  };
  press.plate(album.inks[0], rings([0, 2]));
  if (counts.length > 1) press.plate(partner(album.inks), rings([1, 2]), { overprint: true });
  press.plate(press.black, words);
}

// ---------- Gong ----------

/**
 * Garis tengah tiap gong. Yang terbesar selalu satu, repo yang paling lama dikerjakan. Sisanya
 * mengecil separuh tiap kali umurnya tinggal separuh, paling kecil seperenam belas.
 */
function gongSizes(tracks) {
  const longest = tracks[0].days + 1;
  const levels = tracks.map((track, i) =>
    i === 0 ? 0 : 1 + Math.min(3, Math.floor(Math.log2(longest / (track.days + 1)))),
  );
  return levels.map((level) => 2 ** (levels.at(-1) - level));
}

/**
 * Isi kisi dari kiri atas. Ukurannya kelipatan dua dan urut dari yang besar, jadi cukup melihat
 * satu sudut untuk tahu tempatnya kosong.
 */
function pack(sizes, columns) {
  const taken = new Set();
  let [row, column, previous] = [0, 0, 0];
  return sizes.map((size) => {
    if (size !== previous) [row, column, previous] = [0, 0, size];
    while (column + size > columns || taken.has(row * columns + column)) {
      column += size;
      if (column + size > columns) [row, column] = [row + size, 0];
    }
    for (let r = row; r < row + size; r++) {
      for (let c = column; c < column + size; c++) taken.add(r * columns + c);
    }
    return { row, column, size };
  });
}

/** Susun semua gong dalam bidang selebar 100 u, dengan jumlah kolom yang paling mengisi. */
function arrange(tracks, height) {
  const sorted = tracks.toSorted((a, b) => b.days - a.days);
  const sizes = gongSizes(sorted);
  const area = sizes.reduce((sum, size) => sum + size * size, 0);
  const fewest = Math.max(sizes[0], Math.floor(Math.sqrt((area * 100) / height)));
  let best = { unit: 0 };
  for (let columns = fewest; columns <= fewest + sizes[0]; columns++) {
    const spots = pack(sizes, columns);
    const rows = Math.max(...spots.map((spot) => spot.row + spot.size));
    const unit = Math.min(100 / columns, height / rows);
    if (unit > best.unit) best = { spots, unit };
  }
  return best.spots.map(({ row, column, size }, i) => ({
    x: (column + size / 2) * best.unit,
    y: (row + size / 2) * best.unit,
    radius: (size / 2) * best.unit,
    ink: sorted[i].ink,
  }));
}

function printGongs(press, album) {
  const { tracks } = sideOf(album);
  const words = () => {
    setTitle(press, album.title, { x: 5, y: 80.5, width: 90, height: 12 });
    imprint(press, album, 97);
  };
  if (tracks.length === 0) {
    printOnGround(press, album, { hole: (ctx) => circle(ctx, 39, 39, 38.2), words });
    return;
  }

  const gongs = arrange(tracks, 78);
  const [main, second, rest] = album.inks;
  const discs = (ctx, list, share) => {
    ctx.beginPath();
    for (const { x, y, radius } of list) circle(ctx, x, y, radius * share);
    ctx.fill();
  };
  const plates = [
    [main, gongs.filter((gong) => gong.ink === main)],
    [second, gongs.filter((gong) => gong.ink === second)],
    [rest, gongs.filter((gong) => gong.ink !== main && gong.ink !== second)],
  ];
  for (const [ink, list] of plates) {
    if (list.length) press.plate(ink, (ctx) => discs(ctx, list, 0.98));
  }
  press.plate(press.black, (ctx) => {
    discs(ctx, gongs, 0.27); // pencu, tonjolan di tengah yang dipukul
    words();
  });
}

export const SHAPE_COVERS = [
  {
    about:
      "Tiap irisan satu repo. Yang dibuat awal tahun bergeser ke kiri, yang akhir tahun ke kanan.",
    print: printSlices,
  },
  {
    about(album) {
      const period = isYearly(sideOf(album).tracks) ? "tahun" : "bulan";
      return `Tiap lingkaran satu ${period}. Luasnya jumlah semua repo sampai ${period} itu.`;
    },
    print: printRings,
  },
  {
    about: "Tiap gong satu repo. Makin lama dikerjakan, makin besar. Warnanya menurut bahasa.",
    print: printGongs,
  },
];
