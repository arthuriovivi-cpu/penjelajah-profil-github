// Gamelan di atas piringan. Bunyi tiap instrumen dihitung sekali menjadi AudioBuffer. Semua sumber
// lalu memakai satu putaran yang sama, jadi seluruh nadanya ikut melorot saat piringan direm.

const BEAT = 0.8; // detik per ketukan di 33⅓ rpm
const TURN = 1.8; // detik per putaran di 33⅓ rpm
const RATE = 32000; // sampel per detik, cukup karena piringannya redup di atas 9 kHz
const MAX_VOICES = 28;

// Laras sléndro dalam sen dari nada 1, rata-rata gamelan Yogyakarta dan Surakarta (Surjodiningrat
// dkk., dihitung Sethares). Oktafnya memang sedikit lebih lebar dari 1200.
const CENTS = { 1: 0, 2: 231, 3: 474, 5: 717, 6: 955 };
const OCTAVE = 1208;
const BARANG = 271; // Hz, nada 1 di oktaf tengah

// Nada atas tiap bentuk perunggu: kelipatan nada dasar, kerasnya, dan detik sampai tinggal sepertiga.
// Kelipatannya dari rekaman: bilah dan pencon oleh Sethares, gong oleh Bellows dkk. (2023).
const BODIES = {
  bar: {
    ratios: [1, 2.35, 2.72, 4.7, 5.06, 6, 8.9],
    levels: [1, 0.28, 0.7, 0.38, 0.62, 0.28, 0.32],
    fades: [0.9, 0.32, 0.38, 0.17, 0.15, 0.1, 0.06],
  },
  // Bilah di atas tabung: kolom udaranya menambah kelipatan bulat.
  tube: {
    ratios: [1, 2.01, 2.57, 3, 4.05, 4.8, 6.27],
    levels: [1, 0.22, 0.3, 0.12, 0.17, 0.22, 0.16],
    fades: [1.5, 0.9, 0.4, 0.7, 0.25, 0.14, 0.07],
  },
  kettle: {
    ratios: [1, 1.52, 3.46, 3.92, 4.45, 6.1],
    levels: [1, 0.42, 0.62, 0.58, 0.38, 0.26],
    fades: [0.6, 0.3, 0.2, 0.17, 0.12, 0.07],
  },
  gong: {
    ratios: [1, 1.47, 1.63, 2, 2.63, 2.94, 4.31, 4.44, 5.9, 6.8, 7.7, 9.1, 10.6, 12.7],
    levels: [0.7, 0.1, 0.12, 0.8, 0.18, 0.28, 0.38, 0.32, 0.46, 0.6, 0.6, 0.55, 0.5, 0.4],
    fades: [2.4, 1, 1, 2.4, 1.2, 1.2, 1.6, 1.5, 1.1, 1, 0.9, 0.7, 0.55, 0.4],
  },
  arm: { ratios: [1, 2.3, 5.1], levels: [1, 0.6, 0.4], fades: [0.05, 0.035, 0.015] },
};

// `hz` nada contohnya. `mallet` kekerasan tabuh dalam Hz: makin lunak, makin gelap. Dibuat berurutan,
// jadi suara jarum mendarat dan gong pembuka ada di depan.
const PLAYERS = {
  landing: { body: "arm", hz: 70, sustain: 1, mallet: 500, pan: 0, level: 0.3 },
  gong: { body: "gong", hz: 58, sustain: 1, mallet: 600, pan: 0, level: 0.62 },
  slenthem: { body: "tube", hz: 230, sustain: 1.3, mallet: 800, pan: 0, level: 0.32 },
  gender: { body: "tube", hz: 390, sustain: 0.9, mallet: 3000, pan: -0.3, level: 0.27 },
  saron: { body: "bar", hz: 350, sustain: 1, mallet: 4000, pan: 0.15, level: 0.57 },
  peking: { body: "bar", hz: 700, sustain: 0.4, mallet: 3600, pan: 0.35, level: 0.29 },
  bonang: { body: "kettle", hz: 420, sustain: 0.9, mallet: 4000, pan: 0.3, level: 0.48 },
  kemanak: { body: "kettle", hz: 330, sustain: 0.6, mallet: 2800, pan: -0.45, level: 0.5 },
  kenong: { body: "kettle", hz: 350, sustain: 1.9, mallet: 2200, pan: -0.2, level: 0.4 },
  kempul: { body: "gong", hz: 170, sustain: 0.45, mallet: 1000, pan: 0.2, level: 0.42 },
  suwukan: { body: "gong", hz: 77, sustain: 0.6, mallet: 700, pan: 0.05, level: 0.55 },
  lifting: { body: "arm", hz: 300, sustain: 0.3, mallet: 2500, pan: 0, level: 0.07 },
};
// Nada bawaan dan oktafnya. Kempul dan kenong bisa ikut nada seleh.
const GONGS = { gong: [6, -3], suwukan: [2, -2], kempul: [6, -1], kenong: [6, 0] };

const frequency = (degree, octave) => BARANG * 2 ** ((CENTS[degree] + OCTAVE * octave) / 1200);
const noise = () => Math.random() * 2 - 1;
const breathe = () => new Promise((resolve) => setTimeout(resolve));
const newBuffer = (seconds, sampleRate, numberOfChannels = 1) =>
  new AudioBuffer({ length: Math.ceil(seconds * sampleRate), sampleRate, numberOfChannels });

/** Sinus yang memudar, dihitung dari dua sampel sebelumnya. Jauh lebih murah dari Math.sin. */
function addPartial(data, angle, level, fade) {
  const decay = Math.exp(-1 / fade);
  const forward = 2 * decay * Math.cos(angle);
  const back = decay * decay;
  const end = Math.min(data.length, 7 * fade);
  let before = 0;
  let now = level * decay * Math.sin(angle);
  for (let i = 1; i < end; i++) {
    data[i] += now;
    const next = forward * now - back * before;
    before = now;
    now = next;
  }
}

/** Satu pukulan utuh: nada-nada atasnya, lalu bunyi tabuhnya sendiri. */
function forge({ body, hz, sustain, mallet }) {
  const { ratios, levels, fades } = BODIES[body];
  const rate = hz < 320 ? RATE / 2 : RATE; // yang rendah tidak butuh sampel serapat itu
  const buffer = newBuffer(fades[0] * sustain * 3.6, rate);
  const data = buffer.getChannelData(0);
  const ombak = body === "gong" ? 1.75 : 0.7; // Hz, layangan dua nada yang hampir sama
  ratios.forEach((ratio, i) => {
    const level = levels[i] / (1 + ((hz * (ratio - 1)) / mallet) ** 2);
    const fade = fades[i] * sustain;
    const add = (tone, loud) => addPartial(data, (2 * Math.PI * tone) / rate, loud, fade * rate);
    add(hz * ratio, level);
    if (fade > 0.25) add(hz * ratio + ombak, level * 0.45);
  });

  const rise = (body === "gong" ? 2.4 / hz : 1.2 / mallet) * rate; // gong mengembang pelan-pelan
  for (let i = 0; i < rise * 7; i++) data[i] *= 1 - Math.exp(-i / rise);
  const dullness = Math.exp((-2 * Math.PI * mallet) / rate);
  const contact = (3 / mallet) * rate;
  let knock = 0;
  for (let i = 0; i < contact * 6; i++) {
    knock = dullness * knock + (1 - dullness) * noise();
    data[i] += 0.5 * knock * Math.exp(-i / contact);
  }
  const tail = Math.floor(data.length / 4);
  for (let i = 0; i < tail; i++) data[data.length - 1 - i] *= i / tail;
  let peak = 0;
  for (const sample of data.subarray(0, rate / 4)) peak = Math.max(peak, Math.abs(sample));
  return { hz, buffer, gain: 1 / peak };
}

/** Permukaan piringan: desis, kretek acak, dan dua goresan yang lewat sekali tiap putaran. */
function pressSurface() {
  const buffer = newBuffer(4 * TURN, RATE);
  const data = buffer.getChannelData(0);
  let dull = 0;
  for (let i = 0; i < data.length; i++) {
    const white = noise();
    dull += 0.15 * (white - dull);
    data[i] = 0.001 * white + 0.0028 * dull;
  }
  const crackle = (turn, level) => {
    const start = Math.floor(turn * TURN * RATE);
    for (let i = 0; i < 60; i++) data[start + i] += level * Math.exp(-i / 9) * Math.sin(i * 0.55);
  };
  for (let i = 0; i < 14; i++) crackle(Math.random() * 3.9, 0.008 + 0.035 * Math.random() ** 4);
  for (const turn of [0, 1, 2, 3]) {
    crackle(turn + 0.31, 0.022 + 0.012 * Math.random());
    crackle(turn + 0.78, 0.012 + 0.01 * Math.random());
  }
  return buffer;
}

/** Gema pendek seperti pendapa: terbuka, jadi cepat habis dan redup. */
function buildRoom(rate) {
  const buffer = newBuffer(1, rate, 2);
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    let dull = 0;
    for (let i = Math.floor(0.012 * rate); i < data.length; i++) {
      const t = i / rate;
      dull += (0.5 - 0.4 * t) * (noise() - dull);
      data[i] = dull * Math.exp(-t / 0.24);
    }
  }
  return buffer;
}

/** `AudioContext` dikirim dari luar supaya bisa diganti saat uji. */
export function createOrchestra({ AudioContext, volume = 0.8 }) {
  const samples = {};
  const voices = [];
  const ramp = { from: 1, to: 1, start: 0, end: 0 };
  let context, ready, resting, turntable, groove, stage, table, master;
  let isDown = false;

  const make = (Node, options) => new Node(context, options);
  const loudness = () => volume ** 2; // telinga mendengar 0,5 sebagai setengah keras

  function rateAt(time) {
    if (time >= ramp.end) return ramp.to;
    return ramp.from + ((ramp.to - ramp.from) * (time - ramp.start)) / (ramp.end - ramp.start);
  }

  /** Nada piringan, peredam puncak, lalu lengkung tanh yang tidak pernah lewat 0,84. */
  function wireTable() {
    const curve = Float32Array.from({ length: 1025 }, (_, i) => 0.84 * Math.tanh((i - 512) / 410));
    const limiter = { threshold: -7, knee: 6, ratio: 10, attack: 0.003, release: 0.2 };
    const stereo = { channelCount: 2, channelCountMode: "explicit" };
    table = make(BiquadFilterNode, { type: "highpass", frequency: 45, Q: -3, ...stereo });
    groove = make(GainNode, { gain: 0 });
    master = make(GainNode, { gain: loudness() });
    groove.connect(table);
    table
      .connect(make(BiquadFilterNode, { type: "lowpass", frequency: 9000, Q: -3 }))
      .connect(make(DynamicsCompressorNode, limiter))
      .connect(make(WaveShaperNode, { curve }))
      .connect(master)
      .connect(context.destination);
  }

  /** Putarannya 1 ditambah goyangan kecil sekali tiap putaran, lalu dikali kecepatan. */
  function wireTurntable() {
    turntable = make(GainNode, { gain: rateAt(context.currentTime) });
    const steady = make(ConstantSourceNode);
    const wow = make(OscillatorNode, { frequency: 1 / TURN });
    const surface = { buffer: pressSurface(), loop: true, playbackRate: 0 };
    const dust = make(AudioBufferSourceNode, surface);
    const hiss = make(GainNode, { gain: 0 }); // makin pelan putarannya, makin pelan desisnya
    steady.connect(turntable);
    wow.connect(make(GainNode, { gain: 0.0016 })).connect(turntable);
    turntable.connect(dust.playbackRate);
    turntable.connect(hiss.gain);
    dust.connect(hiss).connect(groove);
    for (const source of [steady, wow, dust]) source.start();
  }

  function wireStage() {
    const room = make(ConvolverNode, { buffer: buildRoom(context.sampleRate) });
    stage = make(GainNode, { gain: 1.25 });
    stage.connect(groove);
    stage
      .connect(room)
      .connect(make(GainNode, { gain: 0.35 }))
      .connect(groove);
  }

  /** Dicicil supaya layar tidak tersendat di HP. */
  async function build() {
    for (const wire of [wireTable, wireTurntable, wireStage]) {
      wire();
      await breathe();
    }
    for (const [name, player] of Object.entries(PLAYERS)) {
      const seat = make(StereoPannerNode, { pan: player.pan });
      seat.connect(player.body === "arm" ? table : stage);
      samples[name] = { ...forge(player), seat };
      await breathe();
    }
    openGroove();
  }

  /** Musiknya ada di alur piringan, jadi hanya terdengar selama jarum menyentuhnya. */
  function openGroove(open = isDown) {
    groove?.gain.setTargetAtTime(open ? 1 : 0, context.currentTime, 0.01);
  }

  function release(voice, at, fade) {
    voice.level.gain.setTargetAtTime(0, at, fade);
    voice.end = at + fade * 7;
    voice.source.stop(voice.end);
  }

  function strike(name, hz, { strength, when, hold = Infinity, fade = 0.1 }) {
    if (!samples[name]) return;
    const { buffer, seat, gain, hz: original } = samples[name];
    const at = Math.max(when, context.currentTime);
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= at) voices.splice(i, 1);
    if (voices.length >= MAX_VOICES) release(voices.shift(), at, 0.01);

    const source = make(AudioBufferSourceNode, { buffer, playbackRate: 0 });
    const pitch = make(GainNode, { gain: hz / original });
    const level = make(GainNode, { gain: strength * PLAYERS[name].level * gain });
    turntable.connect(pitch).connect(source.playbackRate);
    source.connect(level).connect(seat);
    source.onended = () => {
      turntable.disconnect(pitch);
      level.disconnect();
    };
    source.start(at);
    const voice = { source, level, end: 0 };
    const ring = Math.min(hold, (buffer.duration * original) / hz) / Math.max(0.3, rateAt(at));
    release(voice, at + ring, fade);
    voices.push(voice);
  }

  /** Suara lengan jarum. Bukan bagian rekaman, jadi tidak ikut putaran piringan. */
  function knock(name) {
    if (!samples[name] || context.state !== "running") return;
    const { buffer, seat, gain } = samples[name];
    const source = make(AudioBufferSourceNode, { buffer });
    source.connect(make(GainNode, { gain: PLAYERS[name].level * gain })).connect(seat);
    source.start();
  }

  return {
    now: () => context?.currentTime ?? 0,

    /** Panggil dari ketukan atau klik. Selesai saat semua bunyi siap dimainkan. */
    resume() {
      context ??= new AudioContext();
      clearTimeout(resting);
      // Di iPhone, tetap terdengar walau sakelar senyapnya menyala, seperti pemutar musik lain.
      if (navigator.audioSession) navigator.audioSession.type = "playback";
      if (context.state !== "running") context.resume();
      openGroove();
      ready ??= build();
      return ready;
    },

    /** Hemat baterai saat tidak ada yang diputar. Ditutup dulu supaya tidak ada bunyi patah. */
    suspend() {
      openGroove(false);
      clearTimeout(resting);
      resting = setTimeout(() => context?.suspend(), 150);
    },

    play({ instrument, degree, octave, strength, beats, damped }, when) {
      const touch = damped ? { hold: 0.1, fade: 0.16 } : { hold: beats * BEAT };
      strike(instrument, frequency(degree, octave), { strength, when, ...touch });
    },

    gong(kind, when, degree = GONGS[kind][0]) {
      strike(kind, frequency(degree, GONGS[kind][1]), { strength: 0.8, when });
    },

    /** 1 = 33⅓, 1,35 = 45, 0 = berhenti. Boleh dipanggil tiap bingkai: lajunya tetap mulus. */
    setRate(rate, seconds = 0.03) {
      const next = Math.min(4, rate);
      if (next === ramp.to) return;
      const time = context?.currentTime ?? 0;
      Object.assign(ramp, { from: rateAt(time), to: next, start: time, end: time + seconds });
      if (!turntable) return;
      turntable.gain.cancelScheduledValues(time);
      turntable.gain.setValueAtTime(ramp.from, time);
      turntable.gain.linearRampToValueAtTime(next, ramp.end);
    },

    /** Begitu jarum diangkat, semua nada piringan langsung diam. */
    needle(down) {
      if (down === isDown) return;
      isDown = down;
      openGroove();
      while (!down && voices.length) release(voices.pop(), context.currentTime, 0.01);
      knock(down ? "landing" : "lifting");
    },

    setVolume(value) {
      volume = value;
      master?.gain.setTargetAtTime(loudness(), context.currentTime, 0.02);
    },

    dispose() {
      clearTimeout(resting);
      context?.close();
    },
  };
}
