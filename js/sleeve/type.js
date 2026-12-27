// Sampul yang gambarnya huruf: nama pemilik profil, dibentuk oleh data reponya.

import { BLACK, PAPER, textOn } from "../inks.js";
import { imprint, sideOf } from "./imprint.js";
import {
  breakLines,
  fitType,
  frameOf,
  isLetter,
  lengthOf,
  naturalWidth,
  plainName,
  unitsOf,
} from "./letters.js";

const FLOOR = 94; // gambar berhenti di sini, di bawahnya baris keterangan
const MARGIN = 3;

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);
const createdAt = (track) => Date.parse(track.created);

/** Lapisan terpisah seukuran sampul, digambar dengan satu warna. */
function drawLayer(ctx, color, draw) {
  const layer = document.createElement("canvas");
  layer.width = layer.height = ctx.canvas.width;
  const pen = layer.getContext("2d");
  pen.scale(layer.width / 100, layer.width / 100);
  pen.fillStyle = pen.strokeStyle = color;
  draw(pen);
  return layer;
}

/** Bentuk satu pelat disatukan dulu, supaya tinta yang bertumpuk tidak tercetak dua kali. */
const mergeShapes = (ctx, draw) =>
  ctx.drawImage(drawLayer(ctx, ctx.fillStyle, draw), 0, 0, 100, 100);

/* ---- Kaki: tiap huruf satu masa, kakinya sepanjang jumlah repo dari masa itu ---- */

const KNEE = 0.68; // tinggi irisan yang ditarik jadi kaki, dihitung dari atas huruf
const KNEE_OF_A = 0.86; // di bawah palangnya, supaya kakinya tetap dua
const SLICE = 0.4;
const TRAP = 0.15; // dua tinta sedikit bertumpuk supaya kertasnya tidak mengintip di sambungan

/** Membagi umur profil, dari repo pertama sampai terakhir, rata ke semua huruf. */
function countPerLetter(tracks, letters) {
  const counts = Array.from({ length: letters }, () => ({ main: 0, other: 0 }));
  const start = tracks.length && createdAt(tracks[0]);
  const span = tracks.length && createdAt(tracks.at(-1)) - start + 1;
  return (isMain) => {
    for (const track of tracks) {
      const letter = Math.floor(((createdAt(track) - start) / span) * letters);
      counts[letter][isMain(track) ? "main" : "other"] += 1;
    }
    return counts;
  };
}

/** Baris huruf selebar sampul, tiap huruf membawa jumlah reponya. */
function legRows(ctx, album) {
  const { tracks } = sideOf(album);
  const rows = breakLines(plainName(album), 16).map(unitsOf);
  const counts = countPerLetter(
    tracks,
    rows.flat().filter(isLetter).length,
  )((track) => track.ink === album.inks[0]);
  return rows.map((units) => {
    const widths = units.map((unit) => naturalWidth(ctx, unit));
    const scale = 101 / sum(widths);
    let x = -0.5;
    const letters = units.map((unit, i) => {
      const letter = { unit, x: x + 0.3, width: widths[i] * scale - 0.6, main: 0, other: 0 };
      x += widths[i] * scale;
      return isLetter(unit) ? { ...letter, ...counts.shift() } : letter;
    });
    const column = 100 / units.length;
    const height = Math.max(column / 1.5, Math.min(column * 2.6, 28));
    return { letters, height, most: Math.max(...letters.map(({ main, other }) => main + other)) };
  });
}

/** Menumpuk baris dari tepi atas, lalu membagi sisa tinggi sampul untuk kaki. */
function layLegs(ctx, album) {
  const rows = legRows(ctx, album);
  const gap = 1.6;
  const room = FLOOR + 1 - gap * (rows.length - 1);
  const heights = sum(rows.map((row) => row.height));
  const shrink = Math.min(1, (room * 0.6) / heights);
  const step = (room - shrink * heights) / (sum(rows.map((row) => row.most)) || 1);
  const units = rows.flatMap((row) => row.letters.map((letter) => letter.unit));
  const frame = frameOf(ctx, units.join(""));
  let y = -1; // sedikit di luar tepi, supaya hurufnya menggantung dari pinggir sampul
  return rows.flatMap(({ letters, height, most }) => {
    const placed = letters
      .filter(({ unit }) => unit.trim())
      .map(({ unit, x, width, main, other }) => {
        const box = { x, y, width, height: height * shrink };
        const draw = fitType(ctx, unit, box, frame);
        return { ...box, unit, draw, main: main * step, other: other * step };
      });
    y += height * shrink + most * step + gap;
    return placed;
  });
}

/** Huruf utuh, kaki dari `from` sampai `to`, lalu telapaknya: bagian bawah huruf itu sendiri. */
function drawWithLeg(ctx, letter, from, to) {
  const { d: zoom, f: shift } = ctx.getTransform();
  const snap = (y) => (Math.round(y * zoom + shift) - shift) / zoom; // supaya sambungannya rapat
  const knee = snap(letter.y + letter.height * (letter.unit === "A" ? KNEE_OF_A : KNEE));
  const foot = snap(knee + letter.main + letter.other);
  const part = (top, bottom, place) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(letter.x - 2, top, letter.width + 4, bottom - top);
    ctx.clip();
    place();
    letter.draw(ctx);
    ctx.restore();
  };
  letter.draw(ctx);
  if (foot === knee) return;
  part(snap(knee + from), snap(knee + to), () => {
    ctx.translate(0, knee);
    ctx.scale(1, (foot - knee) / SLICE);
    ctx.translate(0, -knee);
  });
  part(foot, foot + letter.height, () => ctx.translate(0, foot - knee - SLICE));
}

function printLegs(press, album) {
  const { ctx } = press;
  const letters = layLegs(ctx, album);
  const [first, second] = album.inks;
  press.paper();
  press.plate(first, () => letters.forEach((letter) => drawWithLeg(ctx, letter, 0, letter.main)));
  const others = (pen) =>
    letters.forEach((letter) => {
      const { main, other } = letter;
      drawWithLeg(pen, letter, Math.max(0, main - TRAP), main + other);
    });
  press.plate(second, () => mergeShapes(ctx, others), { overprint: true });
  press.plate(BLACK, () => imprint(press, album, 98.1, { margin: MARGIN }));
}

/* ---- Putar: tiap cincin satu repo, terputar sejauh waktu yang sudah lewat ---- */

const DISC = { x: 50, y: 47, radius: 43, label: 8.6 };
const TURN = 23; // putaran cincin terdalam, dalam derajat

/** Cincin dari luar ke dalam seperti di piringannya: lebarnya lama repo itu dikerjakan. */
function layRings({ tracks, gatra }) {
  if (!tracks.length) return [{ inner: DISC.label, width: DISC.radius - DISC.label, turn: 0 }];
  const start = createdAt(tracks[0]);
  const span = createdAt(tracks.at(-1)) - start || 1;
  let inner = DISC.radius;
  return tracks.map((track) => {
    const width = (track.gatra / gatra) * (DISC.radius - DISC.label);
    inner -= width;
    const gap = Math.min(0.14, width * 0.15); // celah tipis antar repo
    return { inner, width: width - gap, turn: ((createdAt(track) - start) / span) * TURN };
  });
}

/** Nama memenuhi sampul, satu kata satu baris, diulang supaya hurufnya tidak terlalu jangkung. */
function fillWithName(ctx, album) {
  const lines = breakLines(plainName(album), 6, 14);
  const longest = Math.max(...lines.map(lengthOf));
  const repeat = Math.max(1, Math.round((longest * 0.6) / lines.length));
  const rows = Array(repeat).fill(lines).flat();
  const height = (FLOOR + 1) / rows.length;
  rows.forEach((row, i) => {
    const box = { x: -0.6, y: i * height - 0.6, width: 101.2, height: height - 1 };
    fitType(ctx, row, box)(ctx);
  });
}

function fillCircles(ctx, ...radii) {
  ctx.beginPath();
  for (const radius of radii) {
    ctx.moveTo(DISC.x + radius, DISC.y);
    ctx.arc(DISC.x, DISC.y, radius, 0, Math.PI * 2);
  }
  ctx.fill("evenodd");
}

/** Tiap cincin digores memakai gambar nama sebagai catnya, dan gambar itu yang diputar. */
function strokeRings(ctx, rings, name) {
  const paint = ctx.createPattern(name, "no-repeat");
  const pixel = 100 / name.width;
  for (const { inner, width, turn } of rings) {
    const place = new DOMMatrix().translate(DISC.x, DISC.y).rotate(turn);
    paint.setTransform(place.translate(-DISC.x, -DISC.y).scale(pixel));
    ctx.strokeStyle = paint;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(DISC.x, DISC.y, inner + width / 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function printTurned(press, album) {
  const { ctx } = press;
  const [ink, labelInk] = album.inks;
  const tint = textOn(ink);
  // Di luar piringan namanya berwarna `tint`; di dalamnya terbalik dan terputar cincin per cincin.
  const pattern = () => {
    ctx.fillStyle = tint;
    fillWithName(ctx, album);
    fillCircles(ctx, DISC.radius);
    const name = drawLayer(ctx, press.color(ink), (pen) => fillWithName(pen, album));
    strokeRings(ctx, layRings(sideOf(album)), name);
    imprint(press, album, 98.1, { margin: MARGIN });
  };
  press.paper();
  press.plate(ink, () => {
    ctx.fillRect(-1, -1, 102, 102);
    if (tint === PAPER) pattern(); // warna kertas tidak dicetak, tapi dilubangi dari pelat ini
  });
  if (tint === BLACK) press.plate(BLACK, pattern);
  press.plate(labelInk, () => fillCircles(ctx, DISC.label - 0.9, 1.1));
}

export const TYPE_COVERS = [
  {
    id: "kaki",
    fits: (album) => sideOf(album).tracks.length > 9, // dengan sedikit repo, kakinya terlalu jarang
    about: "Tiap huruf satu masa: makin banyak repo dibuat saat itu, makin panjang kakinya.",
    print: printLegs,
  },
  {
    id: "putar",
    about: "Tiap cincin satu repo: makin lama jedanya, makin jauh namanya terputar.",
    print: printTurned,
  },
];
