import assert from "node:assert/strict";
import { test } from "node:test";
import { balungan, writeScore } from "../js/audio/score.js";

const LEADS = ["saron", "gender", "bonang", "slenthem", "kemanak"];

/** Sisi piringan dari daftar repo. Yang tidak disebut diisi nilai biasa. */
function makeSide(repos) {
  let start = 0;
  const tracks = repos.map((repo, i) => {
    const gatra = repo.gatra ?? 2;
    const track = {
      name: `repo-${i}`,
      instrument: LEADS[i % LEADS.length],
      stars: 0,
      archived: false,
      newYear: i === 0,
      ...repo,
      gatra,
      start,
      beats: gatra * 4,
    };
    start += track.beats;
    return track;
  });
  return { tracks, beats: start, gatra: start / 4 };
}
const repeat = (count, make) => Array.from({ length: count }, (_, i) => make(i));
const played = (score, instrument) => score.notes.filter((note) => note.instrument === instrument);
const total = (notes) => notes.reduce((sum, note) => sum + note.strength, 0) / notes.length;

test("nama yang sama menghasilkan melodi yang sama", () => {
  assert.deepEqual(balungan("papan-kanban", 3), balungan("Papan-Kanban", 3));
  assert.notDeepEqual(balungan("papan-kanban", 3), balungan("dashboard-cuaca", 3));
  assert.deepEqual(
    balungan("papan-kanban", 4).slice(0, 8),
    balungan("papan-kanban", 2),
    "repo yang lebih lama digarap hanya menambah gatra",
  );
  const side = makeSide([{ name: "a" }, { name: "b" }]);
  assert.deepEqual(writeScore(side, 7), writeScore(side, 7));
});

test("tiap gatra berakhir di nada kuat, dan repo berikutnya mulai dari nada itu", () => {
  for (const name of repeat(200, (i) => `proyek-${i}`)) {
    const line = balungan(name, 4);
    for (const i of [3, 7, 11, 15]) assert.ok([-1, 0, 1, 2, 4, 5].includes(line[i]), name);
  }
  const first = { name: "catatan-kuliah", gatra: 1 };
  const score = writeScore(makeSide([first, { instrument: "saron", gatra: 1 }]), 1);
  const handover = played(score, "saron").find((note) => note.beat >= 4);
  const seleh = balungan(first.name, 1)[3];
  assert.equal(handover.degree, [6, 1, 2, 3, 5, 6, 1][seleh + 1]);
});

test("nada terurut, sléndro, dan tidak keluar dari sisinya", () => {
  const side = makeSide(repeat(40, (i) => ({ gatra: 1 + (i % 4), stars: i * 40 })));
  const { notes, beats } = writeScore(side, 99);
  assert.equal(beats, side.beats);
  assert.ok(notes.every((note, i) => i === 0 || note.beat >= notes[i - 1].beat));
  assert.ok(notes.every(({ beat }) => beat >= 0 && beat <= side.beats));
  assert.ok(notes.every(({ degree }) => [1, 2, 3, 5, 6].includes(degree)));
  assert.ok(notes.every(({ strength }) => strength > 0 && strength <= 1));
});

test("gong besar menandai tahun baru", () => {
  const side = makeSide(repeat(4, (i) => ({ gatra: 4, newYear: i !== 2 })));
  const big = writeScore(side, 1).gongs.filter(({ kind }) => kind === "gong");
  assert.deepEqual(
    big.map(({ beat }) => beat),
    [0, 16, 48, 64],
    "pembuka, dua tahun baru, penutup",
  );
});

test("tahun yang berganti terus tidak jadi rentetan gong", () => {
  const { gongs } = writeScore(makeSide(repeat(30, () => ({ gatra: 1, newYear: true }))), 1);
  const big = gongs.filter(({ kind }) => kind === "gong").map(({ beat }) => beat);
  assert.ok(big.every((beat, i) => i === 0 || beat - big[i - 1] >= 16));
  assert.equal(gongs.length, 31, "tapi tiap tahun baru tetap punya tanda");
});

test("gong terakhir dan nada penutup jatuh tepat di akhir sisi", () => {
  const side = makeSide([{ gatra: 3 }, { gatra: 1 }]);
  const { gongs, notes } = writeScore(side, 5);
  assert.deepEqual(gongs.at(-1), { beat: 16, kind: "gong", degree: 6 });
  assert.equal(notes.at(-1).beat, 16);
});

test("repo yang diarsipkan diredam dan lebih pelan", () => {
  const [active, archived] = [false, true].map((archived) => {
    const { notes } = writeScore(makeSide([{ name: "a", archived }]), 3);
    return notes.filter(({ beat }) => beat < 8);
  });
  assert.ok(active.every(({ damped }) => !damped));
  assert.ok(archived.every(({ damped }) => damped));
  assert.ok(total(archived) < total(active) * 0.8);
});

test("bintang menambah pemain, bukan mengeraskan", () => {
  const [none, some, many] = [0, 10, 1000].map((stars) => {
    const score = writeScore(makeSide([{ name: "a", instrument: "saron", stars, gatra: 4 }]), 3);
    return { ...score, notes: score.notes.filter(({ beat }) => beat < 16) };
  });
  const players = ({ notes }) => [...new Set(notes.map(({ instrument }) => instrument))].sort();
  assert.deepEqual(players(none), ["saron", "slenthem"]);
  assert.deepEqual(players(some), ["peking", "saron", "slenthem"]);
  assert.deepEqual(players(many), ["gender", "peking", "saron", "slenthem"]);
  const loudest = (score) => Math.max(...played(score, "saron").map(({ strength }) => strength));
  assert.ok(Math.abs(loudest(many) - loudest(none)) < 0.15);
});

test("300 repo ditulis cepat dan kepadatannya terbatas", () => {
  const side = makeSide(repeat(300, (i) => ({ gatra: 4, stars: 2000, newYear: i % 20 === 0 })));
  const time = (seed) => {
    const start = performance.now();
    writeScore(side, seed);
    return performance.now() - start;
  };
  // Yang tercepat dari beberapa kali, supaya tidak ikut mengukur kompilasi dan beban mesin lain.
  const fastest = Math.min(...repeat(8, time));
  assert.ok(fastest < 30, `${fastest.toFixed(1)} ms`);
  assert.ok(writeScore(side, 1).notes.length / side.beats < 8, "nada per ketukan");
});

test("sisi kosong tidak berbunyi", () => {
  assert.deepEqual(writeScore(makeSide([]), 1), { beats: 0, notes: [], gongs: [] });
});
