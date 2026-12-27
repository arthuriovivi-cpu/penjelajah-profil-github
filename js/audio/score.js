// Gubahan gamelan untuk satu sisi piringan. Hanya hitungan, tanpa Web Audio.
//
// Di karawitan ketukan terberat sebuah gatra ada di akhir, namanya seleh. Karena itu seleh sebuah
// repo jatuh tepat saat jarum masuk ke repo berikutnya, bersama kenong, kempul, atau gong. Repo
// berikutnya berangkat dari nada itu juga, jadi lagunya selalu tersambung.

// Gatra yang lazim di sléndro pathet manyura, ditulis dengan huruf font Kepatihan: y = 6 rendah,
// ! = 1 tinggi. Di seluruh berkas ini nada dihitung dalam langkah dari nada 1 tengah.
const GATRA =
  "321y 212y 312y 121y 3356 !5!6 2321 5321 356! 3532 6532 3232 5653 6523 !653 y123 2123 5253 1123"
    .split(" ")
    .map((gatra) => [...gatra].map((key) => "y12356!".indexOf(key) - 1));
const DEGREES = [1, 2, 3, 5, 6];
const OCTAVE = DEGREES.length;
const LEAP = 3; // lompatan terjauh antargatra
const HIGHEST = 7; // bilah tertinggi gendèr, 3 tinggi

// Tekanan per setengah ketukan dalam satu gatra, mulai dari seleh.
const ACCENTS = [1, 0.7, 0.84, 0.72, 0.92, 0.7, 0.84, 0.78];
// Hiasan tangan kanan gendèr di sekitar sepasang nada balungan.
const TURNS = [
  [1, 0, 1, 0],
  [1, 0, -1, 0],
  [-1, 0, 1, 0],
  [0, 1, 0, null],
];

const pick = (list, dice) => list[Math.floor(dice() * list.length)];
const degreeOf = (step) => DEGREES[(step + 2 * OCTAVE) % OCTAVE];

/** Pengacak kecil (mulberry32). Benih yang sama selalu memberi urutan yang sama. */
function createDice(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Nama jadi angka (FNV-1a). GitHub tidak membedakan huruf besar, jadi di sini juga tidak. */
const hash = (name) =>
  [...name.toLowerCase()].reduce(
    (value, letter) => Math.imul(value ^ letter.codePointAt(0), 0x01000193),
    0x811c9dc5,
  );

/**
 * Kerangka melodi sebuah repo, empat nada per gatra. `null` berarti pin: nada sebelumnya dibiarkan
 * berbunyi. Nama yang sama selalu memberi melodi yang sama.
 */
export function balungan(name, gatra) {
  const dice = createDice(hash(name));
  const line = [];
  let last = null;
  for (let i = 0; i < gatra; i++) {
    const seleh = last?.[3] ?? 1;
    last = pick(
      GATRA.filter((next) => next !== last && Math.abs(next[0] - seleh) <= LEAP),
      dice,
    );
    const isSparse = dice() < 0.2; // nibani: hanya nada kedua dan keempat yang dibunyikan
    line.push(...last.map((step, k) => (isSparse && k % 2 === 0 ? null : step)));
  }
  return line;
}

// Cara tiap instrumen menggarap balungan. `line[0]` adalah seleh repo sebelumnya, dan nada terakhir
// `line` dibunyikan oleh repo berikutnya. Hasilnya daftar [ketukan, langkah, lama berbunyi].

const held = (line, lift) =>
  line.slice(0, -1).flatMap((step, i) => {
    return step === null ? [] : [[i, step + lift, line[i + 1] === null ? 2 : 1]];
  });
const plain = (line) => held(line, 0);

/** Peking mengetuk tiap nada dua kali, satu oktaf di atas. */
const peking = (line) =>
  [0, 0.5].flatMap((late) =>
    line.slice(0, -1).map((step, i) => [i + late, (step ?? line[i - 1]) + OCTAVE, 0.5]),
  );

/** Mipil: tiap pasang nada diulang dan mendahului balungan. Saat pin, bonang memukul oktaf. */
function mipil(line) {
  const notes = [[0, line[0], 1.5]];
  for (let i = 1; i < line.length; i += 2) {
    const [a, b] = [line[i], line[i + 1]];
    if (a === null) {
      for (const at of [i - 0.5, i + 0.5]) notes.push([at, b, 1.5], [at, b + OCTAVE, 1.5]);
      continue;
    }
    notes.push([i - 0.5, a, 1.5], [i, b, 1.5], [i + 0.5, a, 1.5]);
    if (i % 4 === 3) notes.push([i + 1, b, 1.5]);
  }
  return notes;
}

/** Dua tangan: kanan mengalir di oktaf atas, kiri menyusul di ketukan genap. */
function weave(line, dice) {
  const high = (step) => step + [OCTAVE, 3, 0].find((lift) => step + lift <= HIGHEST);
  const notes = [line[0], high(line[0])].map((step) => [0, step, 1.5]);
  for (let i = 1; i < line.length; i += 2) {
    const pair = [line[i] ?? line[i - 1], line[i + 1]].map(high);
    pick(TURNS, dice).forEach((sway, k) => {
      const step = pair[k >> 1];
      const turned = step + sway > HIGHEST ? step - sway : step + sway;
      if (sway !== null) notes.push([i - 0.5 + k / 2, turned, 1]);
    });
    notes.push([i + 1, line[i + 1], 1.5]);
  }
  return notes;
}

/** Sepasang kemanak bersahutan: tinggi, rendah, tinggi, diam. */
const kemanak = (line) =>
  line.slice(0, -1).flatMap((_, i) => [[i, 2, 1], ...(i % 2 === 0 ? [[i + 0.5, 1, 1]] : [])]);

const PARTS = { slenthem: plain, saron: plain, bonang: mipil, gender: weave, kemanak };

/** Bintang menambah pemain, bukan volume. */
function arrange(track, line, dice) {
  const lead = track.instrument;
  const layers = [
    // Kemanak tidak punya melodi, jadi slenthem naik satu oktaf supaya terdengar jelas.
    lead === "kemanak" ? ["slenthem", plain(line), 0.6] : ["slenthem", held(line, -OCTAVE), 0.5],
    [lead, PARTS[lead](line, dice), 0.8],
  ];
  if (track.stars >= 10) layers.push(["peking", peking(line), 0.35]);
  if (track.stars >= 1000) {
    const second = lead === "gender" ? "bonang" : "gender";
    layers.push([second, PARTS[second](line, dice), 0.34]);
  }
  const touch = track.archived ? 0.75 : 1;
  const notes = [];
  for (const [instrument, events, level] of layers) {
    for (const [at, step, beats] of events) {
      if (at >= track.beats) continue; // sudah masuk repo berikutnya
      notes.push({
        beat: track.start + at + dice() * 0.02, // tangan manusia tidak pernah persis
        beats,
        instrument,
        degree: degreeOf(step),
        octave: Math.floor(step / OCTAVE),
        strength: touch * level * ACCENTS[(at * 2) % 8] * (0.92 + dice() * 0.16),
        damped: track.archived,
      });
    }
  }
  return notes.sort((a, b) => a.beat - b.beat);
}

/**
 * Tanda di tiap batas gatra. Gong besar membuka, menutup, dan menandai tahun baru. Kalau tahun
 * berganti terlalu rapat, gantinya gong suwukan yang lebih kecil, seperti di lancaran.
 */
function punctuate(selehs, years) {
  const last = selehs.length - 1;
  let gong = 0; // gatra tempat gong besar terakhir
  let mark = 0; // sama, tapi suwukan ikut dihitung
  return selehs.flatMap((step, i) => {
    const sound = (kind, degree = degreeOf(step)) => [{ beat: i * 4, kind, degree }];
    const isNewYear = years.has(i * 4);
    if (i === 0 || i === last || (isNewYear && Math.min(i - gong, last - i) >= 4)) {
      gong = mark = i;
      return sound("gong", 6);
    }
    if (isNewYear && Math.min(i - mark, last - i) >= 2) {
      mark = i;
      return sound("suwukan", 2);
    }
    if ((i - mark) % 2 === 0) return sound("kenong");
    // Kempul pertama sesudah gong dikosongkan (wela), supaya gongnya sempat terdengar.
    return i - mark > 1 || isNewYear ? sound("kempul") : [];
  });
}

/**
 * Partitur satu sisi: `notes` untuk instrumen dan `gongs` untuk penanda, terurut menurut ketukan.
 * Nada penutup dan gong terakhir jatuh tepat di `beats`, saat repo terakhir habis.
 */
export function writeScore({ tracks, beats }, seed) {
  if (tracks.length === 0) return { beats: 0, notes: [], gongs: [] };
  const dice = createDice(seed);
  const notes = [];
  const selehs = [];
  let seleh = pick([-1, 1], dice);
  for (const track of tracks) {
    const line = [seleh, ...balungan(track.name, track.gatra)];
    notes.push(...arrange(track, line, dice));
    selehs.push(...line.filter((_, i) => i % 4 === 0 && i < track.beats));
    seleh = line.at(-1);
  }
  // Penutup: slenthem dan kedua tangan gendèr berhenti di seleh terakhir, bersama gong.
  const closing = { beat: beats, beats: 8, degree: degreeOf(seleh), strength: 0.6, damped: false };
  const octave = Math.floor(seleh / OCTAVE);
  notes.push(
    { ...closing, instrument: "slenthem", octave: octave - 1 },
    { ...closing, instrument: "gender", octave },
    { ...closing, instrument: "gender", octave: Math.min(1, octave + 1) },
  );
  const years = new Set(tracks.filter((track) => track.newYear).map((track) => track.start));
  return { beats, notes, gongs: punctuate([...selehs, seleh], years) };
}
