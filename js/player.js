// Pemutar: putaran piring, letak jarum, dan jadwal nada. Tidak tahu apa-apa tentang tampilan;
// tiap bingkai ia hanya mengabarkan sudut piring dan jarak jarum lewat onFrame.

import { trackAt } from "./disc.js";

const BEAT = 0.8; // detik per ketuk pada 33⅓ putaran per menit
const DEGREES = 200; // derajat per detik pada kecepatan yang sama
const SPEEDS = { 33: 1, 45: 1.35 };
const SPIN_UP = 0.6; // detik dari diam sampai kecepatan penuh
const SLIP = 9; // seberapa cepat piringan yang baru dilepas jari terseret lagi oleh piringnya
const LOOKAHEAD = 0.15; // detik, nada dijadwalkan sedikit lebih awal
const OUTRO = 6; // ketuk, ekor gong terakhir sebelum lengannya pulang
const SWEEP = 1.5; // kecepatan lengan bergeser, jari-jari piringan per detik
export const REST = 1.2; // tempat lengan beristirahat, di luar piringan

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const approach = (value, goal, step) =>
  value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step);

export function createPlayer({
  orchestra,
  onFrame,
  onTrack,
  onState,
  onEnd,
  isCalm = () => false,
}) {
  let record = null; // { side, disc, events }: events adalah nada dan gong, urut menurut ketukan
  let position = 0; // ketuk
  let speed = 1;
  let rate = 0; // kecepatan piring saat ini, 1 = 33⅓
  let angle = 0;
  let radius = REST;
  let lift = 1; // 1 jarum terangkat, 0 menyentuh piringan
  let running = false; // motor menyala
  let wanted = false; // jarum harus berada di piringan
  let grabbed = false; // lengannya sedang dipegang
  let held = null; // piringannya sedang dipegang: { turned: derajat sejak bingkai terakhir }
  let slipping = false;
  let down = false;
  let cursor = 0;
  let current = null;
  let last = 0;
  let frame = 0;

  // ---------- Putaran ----------

  function wake() {
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  }

  function tick(time) {
    const dt = last ? Math.min(0.1, (time - last) / 1000) : 0;
    last = time;
    spin(dt);
    moveArm(dt);
    if (down) advance(dt);
    onFrame({ angle: isCalm() ? 0 : angle, radius, lift, position });
    frame = isBusy() ? requestAnimationFrame(tick) : 0;
    if (!frame) orchestra.suspend();
  }

  const isBusy = () =>
    running || grabbed || held || rate !== 0 || lift !== (wanted ? 0 : 1) || radius !== goal();

  function spin(dt) {
    if (held) {
      if (dt) rate = held.turned / (DEGREES * dt);
      angle += held.turned;
      held.turned = 0;
    } else {
      const motor = running ? speed : 0;
      const catchUp = slipping && running ? Math.abs(motor - rate) * SLIP * dt : 0;
      rate = approach(rate, motor, dt / SPIN_UP + catchUp);
      slipping &&= rate !== motor;
      angle += rate * DEGREES * dt;
    }
    orchestra.setRate(Math.abs(rate));
  }

  // ---------- Lengan ----------

  const goal = () => (wanted && record ? record.disc.radiusAt(position) : REST);

  /** Lengan yang harus berpindah jauh diangkat dulu, digeser, baru diturunkan. */
  function moveArm(dt) {
    if (!grabbed) {
      const target = goal();
      const far = Math.abs(target - radius) > 0.004;
      if (far) {
        lift = approach(lift, 1, dt * 9);
        if (lift > 0.5) radius = glide(radius, target, dt);
      } else {
        radius = target;
        lift = approach(lift, wanted ? 0 : 1, dt * 5);
      }
    }
    const touching = !grabbed && wanted && lift === 0;
    if (touching !== down) {
      down = touching;
      orchestra.needle(down);
      if (down) cursor = firstEvent(position);
    }
  }

  /** Melambat saat hampir sampai, seperti tangan yang hati-hati. */
  function glide(from, to, dt) {
    if (isCalm()) return to;
    const distance = Math.abs(to - from);
    const step = Math.min(SWEEP, 0.12 + distance * 5) * dt;
    return approach(from, to, step);
  }

  // ---------- Musik ----------

  const sound = (event, when) =>
    event.kind ? orchestra.gong(event.kind, when, event.degree) : orchestra.play(event, when);

  const firstEvent = (beat) => {
    const index = record.events.findIndex((event) => event.beat >= beat);
    return index < 0 ? record.events.length : index;
  };

  function advance(dt) {
    const before = position;
    position = Math.max(0, position + (rate * dt) / BEAT);
    if (held || rate < 0) rub(before, position);
    else if (rate > 0.05) schedule();
    announce();
    if (position >= record.side.beats + OUTRO) finish();
  }

  function schedule() {
    const { events } = record;
    const now = orchestra.now();
    const horizon = position + (LOOKAHEAD * rate) / BEAT;
    while (cursor < events.length && events[cursor].beat < horizon) {
      const event = events[cursor++];
      sound(event, now + Math.max(0, ((event.beat - position) * BEAT) / rate));
    }
  }

  /** Digosok jari atau masih terseret mundur: nada yang terlewati berbunyi saat itu juga. */
  function rub(before, after) {
    const [low, high] = [Math.min(before, after), Math.max(before, after)];
    const { events } = record;
    for (let i = firstEvent(low); i < events.length && events[i].beat < high; i++) {
      sound(events[i], orchestra.now());
    }
    cursor = firstEvent(after);
  }

  /** Sebelum jarumnya menuju piringan, belum ada repo yang sedang diputar. */
  function announce() {
    const track = wanted ? trackAt(record.side, Math.min(position, record.side.beats)) : null;
    if (track === current) return;
    current = track;
    onTrack(track);
  }

  function finish() {
    eject();
    announce();
    onEnd();
  }

  // ---------- Perintah ----------

  /** Lengannya pulang dan piringnya berhenti, misalnya sebelum piringannya diganti. */
  function eject() {
    running = false;
    wanted = false;
    position = 0;
    onState(false);
    wake();
  }

  function load({ side, disc, score }) {
    eject();
    const events = [...score.notes, ...score.gongs].sort((one, two) => one.beat - two.beat);
    record = { side, disc, events };
    current = undefined; // supaya keadaan awalnya selalu dikabarkan
    announce();
  }

  function play() {
    if (!record?.side.tracks.length) return;
    orchestra.resume();
    running = true;
    wanted = true;
    onState(true);
    announce();
    wake();
  }

  function pause() {
    running = false;
    onState(false);
  }

  function seek(beat) {
    if (!record) return;
    position = clamp(beat, 0, Math.max(0, record.side.beats - 0.5));
    wanted = true;
    announce();
    if (down) cursor = firstEvent(position);
    wake();
  }

  /** Maju atau mundur satu repo. Mundur dari tengah lagu kembali ke awal lagu itu dulu. */
  function step(by) {
    if (!record?.side.tracks.length) return;
    if (!current) return seek(0);
    const { tracks } = record.side;
    const restart = by < 0 && position - current.start > 2;
    const index = clamp(current.n - 1 + (restart ? 0 : by), 0, tracks.length - 1);
    seek(tracks[index].start);
  }

  return {
    load,
    eject,
    play,
    pause,
    seek,
    step,
    toggle: () => (running ? pause() : play()),
    isRunning: () => running,
    track: () => current,
    progress: () => (current ? clamp((position - current.start) / current.beats, 0, 1) : 0),
    setSpeed(name) {
      speed = SPEEDS[name];
      wake();
    },
    arm: {
      grab() {
        grabbed = true;
        lift = 1;
        wake();
      },
      move(next) {
        const { edge, inner } = record.disc;
        radius = clamp(next, inner, REST);
        wanted = radius <= edge;
        position = wanted ? record.disc.beatAt(radius) : 0;
        announce();
      },
      drop() {
        grabbed = false;
        if (wanted) play();
        else pause();
      },
    },
    platter: {
      hold() {
        orchestra.resume();
        held = { turned: 0 };
        wake();
      },
      turn(degrees) {
        if (held) held.turned += degrees;
      },
      release() {
        orchestra.resume(); // di iPhone, menyentuh saja belum cukup untuk menyalakan suara
        held = null;
        slipping = true;
      },
    },
  };
}
