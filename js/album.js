// Mengubah profil GitHub jadi album: repo jadi lagu, tahunnya jadi urutan, bahasanya jadi tinta.

import { partOf } from "./languages.js";

const DAY = 24 * 60 * 60 * 1000;
const YEAR = 365.25 * DAY;
const FORMATS = [
  { most: 7, name: "single" },
  { most: 24, name: "ep" },
  { most: Infinity, name: "lp" },
];
const AWARDS = [
  { stars: 10_000, name: "platina" },
  { stars: 1_000, name: "emas" },
  { stars: 100, name: "perak" },
];
const SPARE_INKS = ["kunyit", "laut", "cabai", "toska", "jambu", "nila", "daun", "terung", "karat"];

export function makeAlbum({ user, repos }, now = Date.now()) {
  const a = makeSide(repos.filter((repo) => !repo.fork));
  const b = makeSide(repos.filter((repo) => repo.fork));
  const languages = countLanguages(a.tracks);
  const stars = a.tracks.reduce((sum, track) => sum + track.stars, 0);
  return {
    login: user.login,
    id: user.id,
    title: user.name?.trim() || user.login,
    organization: user.organization,
    avatar: user.avatar,
    joined: user.joined,
    years: Math.max(0, Math.floor((now - Date.parse(user.joined)) / YEAR)),
    format: FORMATS.find(({ most }) => a.tracks.length <= most).name,
    sides: { a, b },
    languages,
    inks: chooseInks([...languages, ...countLanguages(b.tracks)], user.id),
    stars,
    award: AWARDS.find((award) => stars >= award.stars)?.name ?? null,
  };
}

/** Berapa lama repo itu dikerjakan, dalam gatra: birama empat ketuk. */
const gatraOf = (days) => (days < 7 ? 1 : days < 90 ? 2 : days < 730 ? 3 : 4);

function makeSide(repos) {
  const ordered = [...repos].sort(
    (one, two) => Date.parse(one.created) - Date.parse(two.created) || one.id - two.id,
  );
  let start = 0;
  let lastYear = null;
  const tracks = ordered.map((repo, index) => {
    const created = Date.parse(repo.created);
    // Fork membawa tanggal push dari repo asalnya, jadi bisa lebih tua daripada fork-nya sendiri.
    const days = Math.max(0, Math.floor((Date.parse(repo.pushed) - created) / DAY));
    const gatra = gatraOf(days);
    const year = new Date(created).getFullYear();
    const track = {
      ...repo,
      ...partOf(repo.language),
      n: index + 1,
      days,
      year,
      newYear: year !== lastYear,
      gatra,
      start,
      beats: gatra * 4,
    };
    start += track.beats;
    lastYear = year;
    return track;
  });
  return { tracks, beats: start, gatra: start / 4 };
}

/** Bahasa dari yang paling sering dipakai. Repo tanpa bahasa dihitung juga, sebagai `null`. */
export function countLanguages(tracks) {
  const found = new Map();
  for (const { language, ink } of tracks) {
    const item = found.get(language) ?? { name: language, ink, count: 0 };
    item.count += 1;
    found.set(language, item);
  }
  return [...found.values()]
    .map((item) => ({ ...item, share: item.count / tracks.length }))
    .sort((one, two) => two.count - one.count);
}

/** Tiga tinta berbeda untuk sampul. Kekurangannya diisi menurut nomor akun, jadi selalu sama. */
function chooseInks(languages, id) {
  const named = languages.filter(({ name }) => name !== null).map(({ ink }) => ink);
  const spare = SPARE_INKS.map((_, i) => SPARE_INKS[(id + i) % SPARE_INKS.length]);
  return [...new Set([...named, ...spare])].slice(0, 3);
}
