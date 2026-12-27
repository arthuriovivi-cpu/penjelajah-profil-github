// Mencetak sampul: memuat foto dan huruf, memilih rancangannya, lalu menuakannya sesuai umur akun.

import { COVERS } from "./covers.js";
import { printPlain } from "./plain.js";
import { createPress, loadFaces } from "./press.js";
import { wear } from "./wear.js";

const AVATAR = 360; // px

/** Foto profil yang pikselnya boleh dibaca, atau null kalau tidak bisa dimuat. */
export function loadAvatar(address) {
  if (!address) return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = new URL(address);
    url.searchParams.set("s", AVATAR);
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    setTimeout(resolve, 4000, null); // piringannya tidak menunggu foto yang macet
    image.src = url.href;
  });
}

/** Rancangan sampulnya mengikuti nomor akun. `album.pick`: berapa kali rancangan lain diminta. */
export function coverOf(album) {
  const fitting = COVERS.filter(({ fits }) => !fits || fits(album));
  return fitting[(album.id + (album.pick ?? 0)) % fitting.length];
}

/** Satu dua kalimat tentang arti gambarnya untuk album ini. */
export function aboutCover(album) {
  const { about } = coverOf(album);
  return typeof about === "string" ? about : about(album);
}

/** `plates` membatasi jumlah pelat yang dicetak, untuk memperlihatkan sampul yang belum selesai. */
export async function printSleeve(canvas, album, avatar, { size = 640, plates = Infinity } = {}) {
  await loadFaces();
  const press = preparePress(canvas, album.id, size, plates);
  coverOf(album).print(press, album, { avatar });
  if (plates === Infinity) wear(press, album);
}

/** Sampul kertas polos untuk orang yang profilnya belum pernah dibuka. */
export async function printPlainSleeve(canvas, person, avatar, { size = 480 } = {}) {
  await loadFaces();
  const seed = person.id ?? person.login.length;
  printPlain(preparePress(canvas, seed, size), { ...person, avatar });
}

function preparePress(canvas, seed, size, plates) {
  canvas.width = canvas.height = size;
  const press = createPress(canvas, { seed, plates });
  press.paper();
  return press;
}
