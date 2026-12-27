// Isi rak: profil yang pernah diputar, orang yang diikuti pemilik album ini, dan beberapa saran.

import { makeAlbum } from "./album.js";
import { loadAvatar, printPlainSleeve, printSleeve } from "./sleeve/index.js";
import { count } from "./words.js";
import { createShelf } from "./view/shelf.js";

const COVER = 480; // px
const SUGGESTIONS = [
  { login: "torvalds", facts: "Pembuat Linux dan Git" },
  { login: "sandhikagalih", facts: "Pembuat kanal Web Programming UNPAS" },
  { login: "gvanrossum", facts: "Pembuat Python" },
  { login: "mrdoob", facts: "Pembuat three.js" },
  { login: "yyx990803", facts: "Pembuat Vue dan Vite" },
  { login: "taylorotwell", facts: "Pembuat Laravel" },
  { login: "godotengine", facts: "Mesin gim Godot" },
];

/** Punggung piringan yang disimpan supaya raknya bisa digambar tanpa membuka tiap profil. */
export const spineOf = (album) => ({
  login: album.login,
  id: album.id,
  name: album.title,
  avatar: album.avatar,
  ink: album.inks[0],
  second: album.inks[1],
  format: album.format,
  repos: album.sides.a.tracks.length,
  language: album.languages.find(({ name }) => name)?.name ?? null,
  pick: album.pick,
});

export function createRack(root, { store, github, onPlay }) {
  const people = new Map(); // login → yang diketahui tentangnya
  let playing = null; // album yang sedang di pemutar
  let following = [];

  const shelf = createShelf(root, { onPlay, cover, facts });

  async function cover(login) {
    const canvas = document.createElement("canvas");
    const profile = store.profile(login);
    if (profile) {
      const album = { ...makeAlbum(profile), pick: pickOf(login) };
      await printSleeve(canvas, album, await loadAvatar(album.avatar), { size: COVER });
    } else {
      const person = people.get(login);
      await printPlainSleeve(canvas, person, await loadAvatar(person.avatar), { size: COVER });
    }
    return canvas;
  }

  /** Rancangan sampul yang terakhir dipilih untuk akun ini. */
  const pickOf = (login) => store.recent().find((spine) => spine.login === login)?.pick ?? 0;

  function facts(login) {
    const person = people.get(login);
    if (person.printed) {
      const repos = person.repos ? `${count(person.repos)} repo` : "Belum punya repo sendiri";
      return person.language ? `${repos}, paling sering ${person.language}` : repos;
    }
    return person.facts;
  }

  function render() {
    people.clear();
    const recent = store.recent().map((spine) => ({ ...spine, printed: true }));
    const isLonely = recent.length === 1 && recent[0].login === playing?.login;
    const known = new Set(recent.map(({ login }) => login.toLowerCase()));
    const fresh = ({ login }) => !known.has(login.toLowerCase());
    const sections = [
      // Kalau satu-satunya isinya sedang di pemutar, bagian ini hanya akan tampak kosong.
      { id: "baru", title: "Baru diputar", records: isLonely ? [] : recent },
      {
        id: "diikuti",
        title: `Diikuti ${playing?.title ?? ""}`,
        records: following
          .filter(fresh)
          .map((person) => ({ ...person, facts: `Diikuti ${playing.title}` })),
      },
      {
        id: "saran",
        title: "Coba juga",
        records: SUGGESTIONS.filter(fresh).filter(
          ({ login }) => !following.some((person) => person.login === login),
        ),
      },
    ];
    for (const { records } of sections) {
      for (const record of records) people.set(record.login, record);
    }
    shelf.show(sections);
    if (playing) shelf.play(playing.login);
  }

  return {
    show: render,
    pickOf,
    keep: (album) => store.remember(spineOf(album)),
    busy: shelf.busy,

    /** Akun yang sudah tidak ada dibuang dari rak. */
    forget(login) {
      store.forget(login);
      render();
    },

    /** Album baru naik ke pemutar: punggungnya masuk rak, lalu orang yang diikutinya dicari. */
    async put(album, user, signal) {
      playing = album;
      following = [];
      store.remember(spineOf(album));
      render();
      if (!user.following) return;
      const found = await github.loadFollowing(album.login, { signal }).catch(() => []);
      if (playing !== album) return;
      following = found;
      render();
    },
  };
}
