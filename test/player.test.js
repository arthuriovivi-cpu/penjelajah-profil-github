import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { makeAlbum } from "../js/album.js";
import { layDisc } from "../js/disc.js";
import { REST, createPlayer } from "../js/player.js";
import { NOW, profile, repo } from "./contoh.js";

const FRAME = 1000 / 60;
let frames; // bingkai yang sedang diminta
let time;

beforeEach(() => {
  frames = [];
  time = 0;
  globalThis.requestAnimationFrame = (draw) => frames.push(draw);
});
afterEach(() => delete globalThis.requestAnimationFrame);

/** Menjalankan bingkai demi bingkai selama sekian detik, seperti yang dilakukan browser. */
function run(seconds) {
  for (let i = 0; i < seconds * 60; i++) {
    time += FRAME;
    for (const draw of frames.splice(0)) draw(time);
  }
}

function setup(length = 4) {
  const { sides } = makeAlbum(profile(Array.from({ length }, () => repo())), NOW);
  const side = sides.a; // tiap repo satu gatra, jadi 4 ketuk
  const log = { sounds: [], needle: [], names: [], states: [], ends: 0, frame: null };
  const orchestra = {
    resume() {},
    suspend() {},
    now: () => time / 1000,
    setRate: (rate) => (log.rate = rate),
    needle: (down) => log.needle.push(down),
    play: (note, when) => log.sounds.push({ beat: note.beat, when }),
    gong: (kind, when, degree) => log.sounds.push({ beat: kind, when, degree }),
  };
  const player = createPlayer({
    orchestra,
    onFrame: (frame) => (log.frame = frame),
    onTrack: (track) => log.names.push(track?.n ?? null),
    onState: (playing) => log.states.push(playing),
    onEnd: () => (log.ends += 1),
  });
  const notes = Array.from({ length: side.beats }, (_, beat) => ({ beat }));
  const score = { notes, gongs: [{ beat: side.beats, kind: "gong", degree: 6 }] };
  player.load({ side, score, disc: layDisc(side, "single") });
  return { player, side, log };
}

test("putar: lengan bergeser, jarum turun, lalu repo pertama berbunyi", () => {
  const { player, log } = setup();
  player.play();
  run(0.3);
  assert.equal(log.sounds.length, 0);
  run(1.7);
  assert.deepEqual(log.needle, [true]);
  assert.equal(player.track().n, 1);
  assert.equal(log.frame.lift, 0);
  assert.equal(log.sounds[0].beat, 0);
});

test("kecepatan 45 menghabiskan ketukan lebih cepat daripada 33", () => {
  const beatsIn = (speed) => {
    const { player, log } = setup(7);
    player.setSpeed(speed);
    player.play();
    run(2);
    const before = log.frame.position;
    run(4);
    return log.frame.position - before;
  };
  assert.ok(Math.abs(beatsIn(33) - 5) < 0.1); // 4 detik, 0,8 detik per ketuk
  assert.ok(Math.abs(beatsIn(45) - 6.75) < 0.1);
});

test("tiap nada berbunyi sekali dan urut, juga setelah dihentikan di tengah jalan", () => {
  const { player, side, log } = setup();
  player.play();
  run(5);
  player.pause();
  run(2);
  player.play();
  run(25);
  const beats = Array.from({ length: side.beats }, (_, beat) => beat);
  assert.deepEqual(
    log.sounds.map(({ beat }) => beat),
    [...beats, "gong"],
  );
  assert.equal(log.sounds.at(-1).degree, 6, "gong membawa nadanya sendiri");
});

test("berhenti: piringnya melambat sampai diam, dan tidak ada bingkai yang terus diminta", () => {
  const { player, log } = setup();
  player.play();
  run(3);
  player.pause();
  run(0.3);
  assert.ok(log.rate > 0 && log.rate < 1);
  run(1);
  assert.equal(log.rate, 0);
  assert.equal(frames.length, 0);
});

test("berikutnya dan sebelumnya berpindah satu repo, jarumnya terangkat dulu", () => {
  const { player, log } = setup();
  player.play();
  run(2);
  player.step(1);
  assert.equal(player.track().n, 2);
  run(0.1);
  assert.equal(log.needle.at(-1), false);
  run(1);
  assert.equal(log.needle.at(-1), true);
  player.step(-1);
  assert.equal(player.track().n, 1);
});

test("sebelumnya dari tengah lagu kembali ke awal lagu itu dulu", () => {
  const { player } = setup();
  player.seek(7);
  assert.equal(player.track().n, 2);
  player.step(-1);
  assert.equal(player.track().n, 2);
  player.step(-1);
  assert.equal(player.track().n, 1);
});

test("di akhir sisi, lengannya pulang dan semuanya diam", () => {
  const { player, log } = setup(2);
  player.play();
  run(16);
  assert.equal(log.ends, 1);
  assert.equal(player.isRunning(), false);
  assert.equal(player.track(), null);
  assert.equal(log.frame.radius, REST);
  assert.equal(frames.length, 0);
});

test("lengan yang diseret keluar piringan menghentikan musiknya", () => {
  const { player, log } = setup();
  player.play();
  run(2);
  player.arm.grab();
  player.arm.move(0.6);
  run(0.1);
  assert.equal(log.frame.lift, 1);
  assert.ok(player.track());
  player.arm.move(1.15);
  assert.equal(player.track(), null);
  player.arm.drop();
  run(2);
  assert.equal(player.isRunning(), false);
  assert.equal(log.frame.radius, REST);
});

test("piringan yang digosok mundur membawa jarumnya mundur", () => {
  const { player, log } = setup();
  player.play();
  run(6);
  const before = log.frame.position;
  player.platter.hold();
  for (let i = 0; i < 30; i++) {
    player.platter.turn(-12);
    run(1 / 60);
  }
  const lowest = log.frame.position;
  assert.ok(lowest < before - 1.5);
  player.platter.release();
  run(2);
  assert.ok(log.frame.position > lowest, "setelah dilepas, piringannya segera maju lagi");
});

test("musiknya tidak bolong setelah piringan digosok mundur lalu dilepas", () => {
  const { player, log } = setup(7);
  player.play();
  run(12);
  player.platter.hold();
  for (let i = 0; i < 10; i++) {
    player.platter.turn(-40);
    run(1 / 60);
  }
  player.platter.release();
  const from = time / 1000;
  run(5);
  const heard = log.sounds.map(({ when }) => when).filter((when) => when > from);
  const silences = heard.map((when, i) => when - (heard[i - 1] ?? from));
  assert.ok(Math.max(...silences) < 1.1, `diam terlama ${Math.max(...silences).toFixed(2)} detik`);
});

test("jari yang bergerak pelan melewati sebuah nada membunyikannya sekali", () => {
  const { player, log } = setup();
  player.play();
  run(4);
  player.platter.hold();
  run(1);
  const from = log.frame.position;
  log.sounds.length = 0;
  while (log.frame.position < Math.ceil(from) + 0.5) {
    player.platter.turn(0.2);
    run(1 / 60);
  }
  assert.deepEqual(
    log.sounds.map(({ beat }) => beat),
    [Math.ceil(from)],
  );
});

test("piringan tanpa repo tidak bisa diputar", () => {
  const { player, log } = setup(0);
  player.play();
  player.step(1);
  run(1);
  assert.equal(player.isRunning(), false);
  assert.equal(log.sounds.length, 0);
});
