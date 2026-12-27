// Menyambungkan semuanya: ambil profil, jadikan album, cetak sampulnya, lalu taruh di pemutar.

import { makeAlbum } from "./album.js";
import { createOrchestra } from "./audio/orchestra.js";
import { writeScore } from "./audio/score.js";
import { $ } from "./dom.js";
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

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const isCalm = () => calm.matches;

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
  onSide: (name) => change.flip(() => putSide(name)),
  onLanguage: (name) => turntable.highlight(name),
});
const mini = createMini(player);
const dialogs = createDialogs({ onRepick: repick });
const person = createPerson({ isCalm });
const change = createChange({ isCalm });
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
let request = null;

function paintLabel(canvas, shown, side) {
  printLabel(createPress(canvas, { seed: shown.id }), shown, { side, avatar });
}

function putSide(name) {
  const side = album.sides[name];
  const disc = turntable.show(album, name);
  tracks.show(album, name);
  player.load({ side, score: writeScore(side, album.id), disc });
}

/** `from` letak sampul yang ditarik dari rak, supaya sampul barunya berangkat dari sana. */
async function open(login, { play = false, from = null } = {}) {
  // iPhone hanya mengizinkan suara yang dinyalakan saat itu juga, bukan setelah GitHub menjawab.
  if (play) orchestra.resume();
  if (play) scrollTo({ top: 0, behavior: isCalm() ? "auto" : "smooth" });
  if (play && album?.login.toLowerCase() === login.toLowerCase()) {
    search.clear();
    player.seek(0);
    player.play();
    return;
  }
  request?.abort();
  const mine = new AbortController();
  request = mine;
  const isCurrent = () => request === mine;
  search.busy(login);
  rack.busy(login, true);
  try {
    const profile = await github.loadProfile(login, { signal: mine.signal });
    const picture = await loadAvatar(profile.user.avatar);
    await loadFaces();
    if (!isCurrent()) return;
    search.busy(null);
    const next = { ...makeAlbum(profile), pick: rack.pickOf(profile.user.login) };
    await present(next, profile, picture, { play, from, isCurrent });
  } catch (error) {
    if (error.name === "AbortError" || !isCurrent()) return;
    search.busy(null);
    if (!error.kind) throw error;
    search.fail(error, login, store.recent().length > 0);
  } finally {
    rack.busy(login, false);
  }
}

async function present(next, profile, picture, { play, from, isCurrent }) {
  player.eject();
  change.reset();
  if (album) await change.putAway();
  if (!isCurrent()) return;
  if (location.hash.slice(1).toLowerCase() !== next.login.toLowerCase()) {
    history[album ? "pushState" : "replaceState"](null, "", `#${next.login}`);
  }
  album = next;
  avatar = picture;
  delete $("panggung").dataset.empty;
  document.title = `${album.title} di Alur`;
  paintRoom(album.inks.find((ink) => ink !== "abu"));
  change.hideDisc();
  person.describe(album, profile);
  dialogs.use(album, avatar);
  rack.put(album, profile.user, request.signal);
  await printSleeve($("sampul-gambar"), album, avatar, { plates: 0 });
  putSide(album.sides.a.tracks.length || !album.sides.b.tracks.length ? "a" : "b");
  await change.bringSleeve(from);
  await person.print(album, avatar, isCurrent);
  if (!isCurrent()) return;
  await change.putOn();
  if (!isCurrent()) return;
  if (profile.stale) {
    say(`GitHub sedang tidak bisa dihubungi. Ini salinan dari ${ago(profile.fetchedAt)}.`);
  }
  if (play) player.play();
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
document.addEventListener("visibilitychange", () => document.hidden && player.pause());
document.addEventListener("keydown", (event) => {
  const typing = event.target.closest("input, select, textarea");
  if (event.key === "/" && !typing) {
    event.preventDefault();
    search.focus();
  } else if (event.key === " " && event.target === document.body) {
    event.preventDefault();
    player.toggle();
  }
});

rack.show();
open(loginInAddress());
