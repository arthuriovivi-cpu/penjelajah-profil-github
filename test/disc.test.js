import assert from "node:assert/strict";
import { test } from "node:test";
import { makeAlbum } from "../js/album.js";
import { SIZES, armAngle, armRadius, grooveAt, layDisc, trackAt } from "../js/disc.js";
import { NOW, profile, repo } from "./contoh.js";

const discOf = (length) => {
  const { sides, format } = makeAlbum(profile(Array.from({ length }, () => repo())), NOW);
  return { side: sides.a, disc: layDisc(sides.a, format), size: SIZES[format] };
};
const near = (one, two, range = 1e-9) => assert.ok(Math.abs(one - two) < range, `${one} ≠ ${two}`);

test("alur tidak pernah bertumpuk atau keluar dari bidangnya", () => {
  for (const length of [1, 7, 24, 25, 300]) {
    const { disc, size } = discOf(length);
    let edge = size.outer;
    for (const { from, to } of disc.grooves) {
      near(from, edge, 0.02);
      assert.ok(from <= edge + 1e-9 && to < from && to >= size.inner - 1e-9);
      edge = to;
    }
  }
});

test("mengetuk tengah sebuah alur selalu mengenai alur itu, setipis apa pun", () => {
  for (const length of [1, 6, 20, 41, 300]) {
    const { disc } = discOf(length);
    for (const groove of disc.grooves) {
      assert.equal(grooveAt(disc, (groove.from + groove.to) / 2), groove);
    }
    assert.equal(grooveAt(disc, disc.end - 0.001), undefined);
    assert.equal(grooveAt(disc, disc.outer + 0.001), undefined);
  }
});

test("piringan yang masih sepi menyisakan ruang di dekat label", () => {
  const { disc, size } = discOf(2);
  assert.ok(disc.end > size.inner + 0.1);
});

test("letak jarum dan ketukannya saling cocok", () => {
  const { disc, side } = discOf(40);
  for (const beat of [0, 1, 17.5, side.beats]) near(disc.beatAt(disc.radiusAt(beat)), beat, 1e-6);
  assert.equal(disc.beatAt(2), 0);
  assert.equal(disc.beatAt(0), side.beats);
});

test("repo di bawah jarum ditemukan dari ketukannya", () => {
  const { side } = discOf(12);
  assert.equal(trackAt(side, 0).n, 1);
  assert.equal(trackAt(side, side.tracks[4].start).n, 5);
  assert.equal(trackAt(side, side.tracks[4].start - 0.01).n, 4);
  assert.equal(trackAt(side, side.beats + 9).n, 12);
  assert.equal(trackAt({ tracks: [] }, 0), null);
});

test("sudut lengan selalu membawa jarum ke jarak yang diminta", () => {
  for (let radius = 0.4; radius <= 1.2; radius += 0.05) near(armRadius(armAngle(radius)), radius);
});
