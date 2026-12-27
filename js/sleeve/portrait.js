// Dua sampul dari foto: wajah raksasa bertitik, dan potret yang digambar alur piringan.

import { BLACK, INKS, PAPER, luminance, textOn } from "../inks.js";
import { editionOf } from "./imprint.js";
import {
  centreTone,
  developPhoto,
  dots,
  engrave,
  makeFilm,
  photographRecord,
  printFilm,
} from "./photo.js";
import { setTitle } from "./title.js";

const TURN = Math.PI * 2;

const captionOf = (album) => [`Alur ${album.id}`, ...editionOf(album)];

function circle(ctx, x, y, radius, hole = false) {
  ctx.moveTo(x + radius, y);
  ctx.arc(x, y, radius, 0, TURN, hole);
}

function fillShape(ctx, trace) {
  ctx.beginPath();
  trace(ctx);
  ctx.fill();
}

/** Menempel foto persegi dengan tengahnya di (x, y). */
const paste = (board, photo, x, y, side) =>
  board.drawImage(photo, x - side / 2, y - side / 2, side, side);

// ---------- Dekat ----------

const STRIP = 26; // jalur nama di kiri
const FACE = { x: STRIP, y: 0, width: 100 - STRIP, height: 100 };

/**
 * Apakah fotonya digambar tinta itu sendiri di atas kertas, bukan titik hitam di atas tinta? Ya
 * untuk tinta gelap, karena titik hitam tenggelam di sana. Lingkaran bahasa kedua ikut melihat
 * fotonya: di bagian yang hampir hitam atau hampir putih, dipilih yang membuat tintanya kelihatan.
 */
function drawsPhoto(ink, tone = 0.5) {
  if (tone < 0.25) return true;
  return luminance(INKS[ink]) < 0.15 && tone < 0.9;
}

/** Bahasa tersering yang tintanya bukan tinta utama, kalau ada. */
const secondLanguage = ({ languages, inks }) => languages.find(({ ink }) => ink !== inks[0]);

function printCloseUp(press, album, { avatar }) {
  const [main] = album.inks;
  const second = secondLanguage(album);
  const [x, y] = [STRIP + FACE.width / 2, 46];
  const radius = second ? Math.sqrt((second.share * FACE.width * FACE.height) / Math.PI) : 0;
  const photo = developPhoto(avatar) ?? photographRecord(album);
  const film = makeFilm(press.ctx, dots(3.2), FACE, (board) => paste(board, photo, x, 50, 110));

  const around = (ctx) => {
    ctx.rect(STRIP, 0, FACE.width, 100);
    if (second) circle(ctx, x, y, radius, true);
  };
  const inside = (ctx) => circle(ctx, x, y, radius + 0.2);
  const zones = [{ ink: main, trace: around, drawn: drawsPhoto(main) }];
  if (second) {
    zones.push({
      ink: second.ink,
      trace: inside,
      drawn: drawsPhoto(second.ink, centreTone(photo)),
    });
  }
  const flat = zones.filter(({ drawn }) => !drawn);
  const letters = textOn(main);
  const words = (ctx) => {
    ctx.fillStyle = letters;
    ctx.translate(0, 100);
    ctx.rotate(-TURN / 4);
    press.small(captionOf(album).join(", "), { x: 5, y: 5.6, size: 2.5 });
    setTitle(press, album.title, { x: 5, y: 8, width: 90, height: STRIP - 12.5, hang: "bottom" });
  };

  press.paper();
  for (const { ink, trace, drawn } of zones) {
    press.plate(ink, (ctx) => {
      if (drawn) printFilm(ctx, film, trace);
      else fillShape(ctx, trace);
      if (ink !== main) return;
      ctx.fillRect(0, 0, STRIP + (drawn ? 0.1 : 1), 100); // bertumpuk sedikit, tanpa celah
      if (letters === PAPER) words(ctx);
    });
  }
  if (!flat.length) return;
  press.plate(BLACK, (ctx) => {
    printFilm(ctx, film, (board) => flat.forEach(({ trace }) => trace(board)));
    if (letters === BLACK) words(ctx);
  });
}

// ---------- Alur ----------

const PITCH = 2.05; // jarak antaralur
const DISC = { x: 81, y: 62, label: 12.5 };
const BAND = 78; // di bawahnya jalur nama
const EDGE = Math.hypot(DISC.x, DISC.y); // sampai pojok kiri atas
const TURNS = Math.floor((EDGE - DISC.label) / PITCH);

/** Menggelapkan cetakan ke satu arah, seperti di kamar gelap: alurnya menebal sampai menyatu. */
function burn(board, gradient) {
  gradient.addColorStop(0, "rgb(0 0 0 / 0)");
  gradient.addColorStop(0.5, "rgb(0 0 0 / 0.4)");
  gradient.addColorStop(1, "#000");
  board.fillStyle = gradient;
  board.fillRect(0, 0, 100, 100);
}

/** Repo yang sedang diputar di tiap alur, dari tepi ke label. Antarrepo ada satu alur kosong. */
function playTracks({ tracks, beats }) {
  const spacious = tracks.length * 4 <= TURNS;
  let last = 0;
  return Array.from({ length: TURNS }, (_, turn) => {
    const beat = ((turn + 0.5) / TURNS) * beats;
    const track = Math.max(
      0,
      tracks.findLastIndex(({ start }) => start <= beat),
    );
    const changed = track !== last;
    last = track;
    const radius = EDGE - (turn + 0.5) * PITCH;
    return { ink: changed && spacious ? null : tracks[track]?.ink, radius };
  });
}

function printGrooves(press, album, { avatar }) {
  const { x, y, label } = DISC;
  const [main, ...others] = album.inks;
  const pale = luminance(INKS[main]) > 0.3; // terlalu pucat untuk menggambar, jadi alasnya saja
  const photo = developPhoto(avatar) ?? photographRecord(album);
  const addGroove = engrave({ x, y, pitch: PITCH, height: BAND }, (board) => {
    board.drawImage(photo, photo.width - 1, 0, 1, photo.height, 80, -5, 21, 86); // latar diteruskan
    paste(board, photo, 38, 38, 86);
    burn(board, board.createLinearGradient(0, BAND - 18, 0, BAND));
    burn(board, board.createRadialGradient(x, y, label + 22, x, y, label + 12));
  });
  const grooves = playTracks(album.sides.a).filter(({ ink }) => ink !== null);
  const inkOf = ({ ink }) => (others.includes(ink) ? ink : main);
  const portrait = (ctx, ink) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1, -1, 102, BAND + 1);
    ctx.clip();
    fillShape(ctx, (path) => {
      for (const groove of grooves) if (inkOf(groove) === ink) addGroove(path, groove.radius);
    });
    ctx.restore();
  };
  const printMain = (ctx) => {
    portrait(ctx, main);
    ctx.fillRect(-1, BAND - 0.1, 102, 100);
    ctx.fillStyle = pale ? INKS[main] : PAPER;
    setTitle(press, album.title, { x: 5, y: 82, width: 90, height: 13.5, hang: "bottom" });
  };

  press.paper();
  press.plate(main, (ctx) => (pale ? ctx.fillRect(0, 0, 100, 100) : printMain(ctx)));
  for (const ink of others.filter((ink) => grooves.some((groove) => groove.ink === ink))) {
    press.plate(ink, (ctx) => portrait(ctx, ink));
  }
  press.plate(BLACK, (ctx) => {
    if (pale) printMain(ctx);
    ctx.fillStyle = BLACK;
    fillShape(ctx, (path) => circle(path, x, y, 1.1));
    captionOf(album).forEach((text, i) =>
      press.small(text, { x, y: y + [-4.4, 6, 9][i], size: 2.5, align: "center" }),
    );
  });
}

export const PHOTO_COVERS = [
  {
    about(album) {
      const second = secondLanguage(album);
      if (!second) return "Foto profilnya dari dekat.";
      return `Foto profilnya dari dekat. Lingkarannya seluas porsi repo ${second.name ?? "tanpa bahasa"}.`;
    },
    print: printCloseUp,
  },
  {
    about:
      "Foto profilnya digambar dengan alur piringan. Warnanya bahasa tiap repo, dari yang pertama di tepi.",
    print: printGrooves,
  },
];
