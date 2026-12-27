import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAlbum } from "../js/album.js";
import { ago, clock, count, duration, introduce } from "../js/words.js";
import { NOW, profile, repo } from "./contoh.js";

const intro = (repos, user, extra) => {
  const data = { ...profile(repos, user), ...extra };
  return introduce(makeAlbum(data, NOW), data);
};

test("angka di bawah sepuluh ribu ditulis lengkap, sisanya diringkas", () => {
  assert.deepEqual([0, 999, 3412, 9999].map(count), ["0", "999", "3.412", "9.999"]);
  assert.match(count(12_345), /^12,3\srb$/);
  assert.match(count(1_234_567), /^1,2\sjt$/);
});

test("lama pengerjaan memakai satuan yang wajar", () => {
  const cases = {
    0: "sehari",
    1: "sehari",
    2: "2 hari",
    30: "30 hari",
    31: "1 bulan",
    59: "2 bulan",
    364: "1 tahun",
    400: "1 tahun 1 bulan",
    1170: "3 tahun 2 bulan",
    4400: "12 tahun",
  };
  for (const [days, text] of Object.entries(cases))
    assert.equal(duration(Number(days)), text, days);
});

test("jarak waktu dihitung per hari kalender, bukan per 24 jam", () => {
  const noon = new Date(2026, 11, 27, 0, 30).getTime();
  assert.equal(ago(new Date(2026, 11, 27, 0, 5), noon), "hari ini");
  assert.equal(ago(new Date(2026, 11, 26, 23, 55), noon), "kemarin");
  assert.equal(ago(new Date(2026, 11, 20), noon), "7 hari lalu");
  assert.equal(ago(new Date(2026, 9, 20), noon), "2 bulan lalu");
  assert.equal(ago(new Date(2022, 5, 1), noon), "4 tahun lalu");
});

test("jam ditulis dengan titik dan dua angka", () => {
  assert.equal(clock(new Date(2026, 11, 27, 9, 5)), "pukul 09.05");
});

test("perkenalan menyebut jumlah repo, awal mulanya, dan bahasa tersering", () => {
  const repos = [repo({ created: "2025-10-08T03:00:00Z" }), repo(), repo({ language: "Java" })];
  assert.equal(intro(repos), "3 repo sejak Oktober 2025, paling sering JavaScript.");
});

test("perkenalan menyebut bintang dan pengikut hanya kalau ada", () => {
  assert.equal(
    intro([repo({ stars: 41 })], { followers: 12 }),
    "1 repo sejak Januari 2026, paling sering JavaScript. Mengumpulkan 41 bintang dan diikuti 12 orang.",
  );
  assert.match(intro([repo()], { followers: 3 }), /Diikuti 3 orang\.$/);
});

test("perkenalan untuk akun kosong, akun yang hanya punya fork, dan repo tanpa bahasa", () => {
  assert.equal(intro([]), "Belum punya repo publik. Akunnya ada sejak Maret 2021.");
  assert.equal(intro([repo({ fork: true })]), "Belum punya repo sendiri, baru 1 fork.");
  assert.equal(intro([repo({ language: null })]), "1 repo sejak Januari 2026.");
});

test("perkenalan jujur kalau tidak semua reponya diputar", () => {
  const text = intro([repo(), repo()], { repoCount: 7213 }, { complete: false });
  assert.match(text, /Yang diputar 2 repo terbaru dari 7\.213\./);
  const starred = intro([repo({ stars: 900 })], { repoCount: 7213 }, { complete: false });
  assert.doesNotMatch(starred, /bintang/, "bintang repo yang tidak diambil tidak diketahui");
});
