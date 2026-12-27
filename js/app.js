// Menyambungkan semuanya: ambil profil, jadikan album, cetak sampulnya, lalu taruh di pemutar.

import { makeAlbum } from "./album.js";
import { createOrchestra } from "./audio/orchestra.js";
import { writeScore } from "./audio/score.js";
import { $, isCalm } from "./dom.js";
import { createGitHub, cleanLogin } from "./github.js";
import { INKS, textOn } from "./inks.js";
import { createPlayer } from "./player.js";
import { createRack } from "./rack.js";
import { loadAvatar, printSleeve } from "./sleeve/index.js";
import { printLabel } from "./sleeve/label.js";
import { createPress, loadFaces } from "./sleeve/press.js";
import { createStore } from "./storage.js";
import { createChange } from "./view/change.js";
import { createDialogs } from "./view/dialogs.js";
import { createMini } from "./view/mini.js";
import { createPerson } from "./view/person.js";
import { createSearch } from "./view/search.js";
import { createTracks } from "./view/tracks.js";
import { createTurntable } from "./view/turntable.js";
import { ago } from "./words.js";

const OWNER = "arthuriovivi-cpu"; // profil pertama yang diputar: pembuat situs ini

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null; // penyimpanan dimatikan di browsernya
  }
}

const store = createStore(safeStorage());
const github = createGitHub({ fetch: window.fetch.bind(window), store });
const orchestra = createOrchestra({
  AudioContext: window.AudioContext ?? window.webkitAudioContext,
  volume: $("volume").value / 100,
});
const player = createPlayer({
  orchestra,
  isCalm,
  onFrame(state) {
    turntable.frame(state);
    tracks.progress(player.progress());
  },
  onTrack(track) {
    turntable.light(track);
    tracks.now(track);
    mini.now(track, album?.title);
  },
  onState(playing) {
    turntable.setPlaying(playing);
    mini.setPlaying(playing);
  },
  onEnd: () => tracks.ended(),
});
const turntable = createTurntable(player, { paintLabel });
const tracks = createTracks({
  onPick(track) {
    player.seek(track.start);
    player.play();
  },
  onSide: (name, play = player.isRunning()) => flip(name, play),
  onLanguage: (name) => turntable.highlight(name),
});
const mini = createMini(player);
const dialogs = createDialogs({ onRepick: repick });
const person = createPerson();
const change = createChange();
const rack = createRack($("rak"), {
  store,
  github,
  onPlay: (login, box) => open(login, { play: true, from: change.placeOf(box) }),
});
const search = createSearch({
  onOpen: (login) => open(login, { play: true }),
  suggest: (login) => github.searchPeople(login).catch(() => []),
});

let album = null;
let avatar = null;
let request = null; // { login, play, from, controller }: profil yang sedang diambil atau dipasang

function paintLabel(canvas, shown, side) {
  printLabel(createPress(canvas, { seed: shown.id }), shown, side);
}

function putSide(name) {
  const side = album.sides[name];
  const disc = turntable.show(album, name);
  tracks.show(album, name);
  player.load({ side, score: writeScore(side, album.id), disc });
}

/** Membalik piringan. Yang sedang berbunyi dilanjutkan di sisi sebaliknya. */
async function flip(name, play) {
  if (request) return; // piringannya sedang diganti
  await change.flip(() => putSide(name));
  if (play && !request) player.play();
}

/** `from` letak sampul yang ditarik dari rak, supaya sampul barunya berangkat dari sana. */
async function open(login, { play = false, from = null } = {}) {
  const isSame = (other) => other?.toLowerCase() === login.toLowerCase();
  if (play) {
    // iPhone hanya mengizinkan suara yang dinyalakan saat itu juga, bukan setelah GitHub menjawab.
    orchestra.resume();
    scrollTo({ top: 0, behavior: isCalm() ? "auto" : "smooth" });
  }
  if (isSame(request?.login)) {
    request.play ||= play; // sudah dikerjakan, tinggal menunggu
    return;
  }
  cancel();
  if (isSame(album?.login)) {
    if (!play) return;
    search.clear();
    player.seek(0);
    player.play();
    return;
  }

  const mine = { login, play, from, controller: new AbortController() };
  const isCurrent = () => request === mine;
  request = mine;
  search.busy(login);
  rack.busy(login, true);
  try {
    const profile = await github.loadProfile(login, { signal: mine.controller.signal });
    const picture = await loadAvatar(profile.user.avatar);
    await loadFaces();
    if (!isCurrent()) return;
    search.done();
    await present(profile, picture, mine, isCurrent);
  } catch (error) {
    if (!isCurrent()) return;
    cancel();
    if (!error.kind) throw error;
    if (error.kind === "not-found") rack.forget(login);
    search.fail(error, login, store.recent().length > 0);
  } finally {
    rack.busy(login, false);
    if (isCurrent()) request = null;
  }
}

/** Membatalkan pergantian yang belum selesai. Album yang sedang terbuka ditampilkan utuh lagi. */
function cancel() {
  if (!request) return;
  request.controller.abort();
  request = null;
  search.busy(null);
  change.reset();
  if (album) person.reprint(album, avatar);
}

async function present(profile, picture, mine, isCurrent) {
  player.eject();
  if (album) await change.putAway();
  if (!isCurrent()) return;

  // Sampai `await` berikutnya seluruh halaman pindah ke album baru sekaligus.
  const { login } = profile.user;
  if (location.hash.slice(1).toLowerCase() !== login.toLowerCase()) {
    history[album ? "pushState" : "replaceState"](null, "", `#${login}`);
  }
  album = { ...makeAlbum(profile), pick: rack.pickOf(login) };
  avatar = picture;
  delete $("panggung").dataset.empty;
  document.title = `${album.title} di Alur`;
  paintRoom(album.inks.find((ink) => ink !== "abu"));
  change.hideDisc();
  putSide(album.sides.a.tracks.length || !album.sides.b.tracks.length ? "a" : "b");
  person.describe(album, profile);
  dialogs.use(album, avatar);
  rack.put(album, profile.user, mine.controller.signal);

  await printSleeve($("sampul-gambar"), album, avatar, { plates: 0 });
  await change.bringSleeve(mine.from);
  if (!isCurrent()) return;
  await person.print(album, avatar, isCurrent);
  if (!isCurrent()) return;
  await change.putOn();
  if (!isCurrent()) return;
  if (profile.stale) {
    say(
      `Data terbaru belum bisa diambil, jadi yang diputar salinan dari ${ago(profile.fetchedAt)}.`,
    );
  }
  if (mine.play) player.play();
}

/** Pemiliknya boleh minta rancangan sampul lain, dan pilihannya diingat. */
function repick() {
  album.pick += 1;
  rack.keep(album);
  person.reprint(album, avatar);
}

function paintRoom(ink) {
  const { style } = document.documentElement;
  style.setProperty("--room", INKS[ink]);
  style.setProperty("--on-room", textOn(ink));
  // Bilah alamat di HP ikut warna halaman yang sebenarnya tampil, terang ataupun gelap.
  setTimeout(() => {
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(
      document.body,
    ).backgroundColor;
  }, 600);
}

let hush = 0;

/** Kabar singkat di dasar layar, hilang sendiri setelah sempat dibaca. */
function say(text) {
  const box = $("kabar");
  box.textContent = text;
  clearTimeout(hush);
  hush = setTimeout(() => (box.textContent = ""), 4000 + text.length * 60);
}

const loginInAddress = () => cleanLogin(location.hash.slice(1)) ?? OWNER;

$("volume").addEventListener("input", (event) => orchestra.setVolume(event.target.value / 100));
window.addEventListener("popstate", () => open(loginInAddress(), { play: player.isRunning() }));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  player.pause();
  orchestra.suspend(); // di tab tersembunyi bingkainya berhenti, jadi pemutar tidak sempat melakukannya
});
let clicked = null; // tombol yang terakhir ditekan dengan mouse atau jari
document.addEventListener("click", ({ target, detail }) => {
  clicked = detail ? target.closest("button") : null;
});
document.addEventListener("keydown", (event) => {
  const { key, target } = event;
  if (key === "Tab") clicked = null;
  if (target.closest("input, select, dialog")) return;
  if (key === "/") {
    event.preventDefault();
    search.focus();
  } else if (key === " " && (target === document.body || target === clicked)) {
    // Spasi hanya menekan tombol yang dipilih lewat keyboard, bukan yang masih terpilih bekas klik.
    event.preventDefault();
    player.toggle();
  }
});

rack.show();
open(loginInAddress());
