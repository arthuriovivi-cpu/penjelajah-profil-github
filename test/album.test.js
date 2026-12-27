import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAlbum } from "../js/album.js";
import { partOf } from "../js/languages.js";
import { NOW, profile, repo } from "./contoh.js";

const album = (repos, user) => makeAlbum(profile(repos, user), NOW);
const many = (length, extra) => Array.from({ length }, () => repo(extra));
const after = (days) => new Date(Date.parse("2020-01-01T00:00:00Z") + days * 86_400_000);
const lasting = (days) =>
  repo({ created: after(0).toISOString(), pushed: after(days).toISOString() });

test("repo jadi lagu, urut dari yang pertama dibuat", () => {
  const { a } = album([
    repo({ name: "baru", created: "2026-05-01T00:00:00Z" }),
    repo({ name: "lama", created: "2019-05-01T00:00:00Z" }),
    repo({ name: "kembar-2", id: 900, created: "2020-05-01T00:00:00Z" }),
    repo({ name: "kembar-1", id: 800, created: "2020-05-01T00:00:00Z" }),
  ]).sides;
  assert.deepEqual(
    a.tracks.map(({ n, name }) => `${n} ${name}`),
    ["1 lama", "2 kembar-1", "3 kembar-2", "4 baru"],
  );
});

test("fork pindah ke sisi B dan tidak ikut dihitung di sisi A", () => {
  const { sides, stars, languages } = album([
    repo({ stars: 5 }),
    repo({ fork: true, stars: 900, language: "Go" }),
  ]);
  assert.equal(sides.a.tracks.length, 1);
  assert.equal(sides.b.tracks.length, 1);
  assert.equal(stars, 5);
  assert.deepEqual(
    languages.map(({ name }) => name),
    ["JavaScript"],
  );
});

test("makin lama dikerjakan, makin panjang lagunya", () => {
  const gatra = (days) => album([lasting(days)]).sides.a.tracks[0].gatra;
  assert.deepEqual([0, 6, 7, 89, 90, 729, 730, 5000].map(gatra), [1, 1, 2, 2, 3, 3, 4, 4]);
});

test("tiap lagu mulai tepat setelah lagu sebelumnya habis", () => {
  const { a } = album([lasting(0), lasting(30), lasting(1000)]).sides;
  const [one, two, three] = a.tracks;
  assert.deepEqual([one.start, two.start, three.start], [0, one.beats, one.beats + two.beats]);
  assert.equal(a.beats, three.start + three.beats);
});

test("fork yang tanggal push-nya lebih tua dianggap dikerjakan nol hari", () => {
  const { b } = album([
    repo({ fork: true, created: "2024-01-01T00:00:00Z", pushed: "2015-01-01T00:00:00Z" }),
  ]).sides;
  assert.equal(b.tracks[0].days, 0);
});

test("tahun baru ditandai sekali saja", () => {
  const { tracks } = album([
    repo({ created: "2024-06-01T00:00:00Z" }),
    repo({ created: "2024-07-01T00:00:00Z" }),
    repo({ created: "2026-07-01T00:00:00Z" }),
  ]).sides.a;
  assert.deepEqual(
    tracks.map(({ newYear }) => newYear),
    [true, false, true],
  );
});

test("jumlah repo menentukan single, EP, atau LP", () => {
  const format = (length) => album(many(length)).format;
  assert.deepEqual([0, 7, 8, 24, 25].map(format), ["single", "single", "ep", "ep", "lp"]);
});

test("penghargaan mengikuti jumlah bintang", () => {
  const award = (stars) => album([repo({ stars })]).award;
  assert.deepEqual([99, 100, 1000, 10_000].map(award), [null, "perak", "emas", "platina"]);
});

test("sampul selalu mendapat tiga tinta berbeda, yang pertama bahasa utamanya", () => {
  for (const repos of [
    [],
    many(3),
    many(2, { language: null }),
    [...many(2, { language: "Go" }), repo({ language: "Rust" }), repo({ language: "C" })],
  ]) {
    const { inks } = album(repos);
    assert.equal(new Set(inks).size, 3, inks.join());
  }
  assert.equal(album(many(3, { language: "Go" })).inks[0], partOf("Go").ink);
  assert.deepEqual(album(many(3)).inks, album(many(3)).inks);
});

test("judul memakai username kalau namanya kosong", () => {
  assert.equal(album([], { name: null }).title, "SariMelati");
  assert.equal(album([], { name: "   " }).title, "SariMelati");
  assert.equal(album([], { name: " Sari " }).title, "Sari");
});

test("umur akun dihitung dalam tahun penuh", () => {
  assert.equal(album([], { joined: "2025-12-28T00:00:00Z" }).years, 0);
  assert.equal(album([], { joined: "2009-04-01T00:00:00Z" }).years, 17);
});

test("bahasa yang sering muncul bersama tidak berbagi tinta", () => {
  for (const names of [
    ["JavaScript", "TypeScript", "HTML", "CSS"],
    ["Python", "Jupyter Notebook"],
    ["Java", "Kotlin"],
    ["C", "C++"],
    ["PHP", "Blade", "JavaScript", "CSS", "HTML"],
    ["C#", "HLSL"],
  ]) {
    assert.equal(new Set(names.map((name) => partOf(name).ink)).size, names.length, names.join());
  }
});

test("bahasa yang belum terdaftar tetap mendapat tinta dan alat", () => {
  assert.deepEqual(partOf("BahasaMasaDepan"), partOf(null));
});
