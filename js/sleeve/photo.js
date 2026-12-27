// Kamar gelap: avatar apa pun diratakan nadanya, ditempel, lalu disaring jadi titik atau alur.

const SIZE = 256; // sisi potret abu-abu dalam piksel

const limit = (value, low, high) => Math.min(high, Math.max(low, value));

function createBoard(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

/** Terang tiap piksel, 0–255, dari sepotong gambar yang diubah ukurannya jadi size × size. */
function readTones(image, { x, y, side }, size) {
  const ctx = createBoard(size, size);
  ctx.fillStyle = "#808080"; // logo tembus pandang tetap kelihatan, yang hitam maupun yang putih
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(image, x, y, side, side, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  const tones = new Float32Array(size * size);
  for (let i = 0; i < tones.length; i++) {
    tones[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  return tones;
}

/** Titik berat detail: wajah di pinggir foto dan logo kecil di bidang kosong ikut ketemu. */
function findFocus(tones, size) {
  let [sum, sumX, sumY, sumSquare] = [1e-6, 0, 0, 0];
  for (let i = size; i < tones.length - size; i++) {
    const [x, y] = [(i % size) / size - 0.5, i / size / size - 0.5];
    if (i % size === 0 || i % size === size - 1) continue;
    const across = tones[i + 1] - tones[i - 1];
    const down = tones[i + size] - tones[i - size];
    const weight = across * across + down * down;
    sum += weight;
    sumX += weight * x;
    sumY += weight * y;
    sumSquare += weight * (x * x + y * y);
  }
  const [x, y] = [sumX / sum, sumY / sum];
  const spread = Math.sqrt(Math.max(0, sumSquare / sum - x * x - y * y));
  return { x: x + 0.5, y: y + 0.5, zoom: limit(0.36 / (spread + 1e-3), 1, 2.4) };
}

/** Potongan persegi di sekitar fokus, tetap di dalam gambar. */
function frameSubject(image) {
  const wide = image.naturalWidth || image.width;
  const tall = image.naturalHeight || image.height;
  const full = Math.min(wide, tall);
  const [left, top] = [(wide - full) / 2, (tall - full) / 2];
  const focus = findFocus(readTones(image, { x: left, y: top, side: full }, 64), 64);
  const side = full / focus.zoom;
  return {
    x: left + limit(focus.x * full - side / 2, 0, full - side),
    y: top + limit(focus.y * full - side / 2, 0, full - side),
    side,
  };
}

/** Beda dengan versi buramnya dilebihkan, supaya mata dan mulut tidak tenggelam di raster kasar. */
function sharpen(tones, image, { x, y, side }, size) {
  const small = createBoard(10, 10);
  small.drawImage(image, x, y, side, side, 0, 0, 10, 10);
  const soft = readTones(small.canvas, { x: 0, y: 0, side: 10 }, size);
  return tones.map((tone, i) => limit(tone + (tone - soft[i]) * 0.6, 0, 255));
}

/** Kurva nada, diukur di tengah foto supaya wajah yang gelap atau pudar tetap terbaca. */
function measureCurve(tones, size) {
  const histogram = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < tones.length; i++) {
    const [x, y] = [(i % size) / size - 0.5, i / size / size - 0.5];
    if (x * x + y * y > 0.19) continue;
    histogram[tones[i] | 0]++;
    count++;
  }
  let sum = 0;
  const rank = Float32Array.from(histogram, (amount) => (sum += amount) / count);
  const low = rank.findIndex((share) => share > 0.02);
  const high = rank.findIndex((share) => share > 0.98);
  const stretch = Float32Array.from(rank, (_, tone) =>
    limit((tone - low) / Math.max(8, high - low), 0, 1),
  );
  const extreme = histogram.reduce(
    (total, amount, tone) => (Math.abs(stretch[tone] - 0.5) > 0.38 ? total + amount : total),
    0,
  );
  const flat = extreme > count * 0.86; // identicon dan logo cuma punya dua nada
  const photo = rank.map((share, tone) => ((share + stretch[tone]) / 2) ** 0.9);
  return { flat, curve: flat ? stretch : photo };
}

/** Potret abu-abu persegi yang siap ditempel, atau null kalau pikselnya tidak bisa dibaca. */
export function developPhoto(image, size = SIZE) {
  if (!image) return null;
  let tones;
  let frame;
  try {
    frame = frameSubject(image);
    tones = readTones(image, frame, size);
  } catch {
    return null; // gambar dari situs yang tidak mengizinkan pikselnya dibaca
  }
  let { flat, curve } = measureCurve(tones, size);
  if (!flat) {
    tones = sharpen(tones, image, frame, size);
    ({ curve } = measureCurve(tones, size));
  }
  const shades = tones.map((tone) => curve[tone | 0]);
  // Logo putih di latar gelap dibalik, supaya yang tercetak tandanya, bukan latarnya.
  const corners = shades[0] + shades[size - 1] + shades.at(-1) + shades.at(-size);
  const negative = flat && corners < 2;
  const ctx = createBoard(size, size);
  const picture = ctx.createImageData(size, size);
  const pixels = new Uint32Array(picture.data.buffer);
  shades.forEach((shade, i) => {
    const gray = Math.round((negative ? 1 - shade : shade) * 255);
    pixels[i] = 0xff000000 + gray * 0x010101;
  });
  ctx.putImageData(picture, 0, 0);
  return ctx.canvas;
}

/** Rata-rata terang bagian tengah potret, 0 hitam sampai 1 putih. */
export function centreTone(photo) {
  const third = photo.width / 3;
  const tones = readTones(photo, { x: third, y: third, side: third }, 16);
  return tones.reduce((sum, tone) => sum + tone, 0) / tones.length / 255;
}

/** Pengganti foto: piringan album ini sendiri, satu cincin tiap repo, dengan kilap lampu studio. */
export function photographRecord({ sides: { a }, languages }) {
  const ctx = createBoard(SIZE, SIZE);
  const disc = (radius, tone) => {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.setTransform(SIZE / 100, 0, 0, SIZE / 100, SIZE / 2, SIZE / 2);
  disc(48, "#000");
  const tones = ["#000", "#999", "#444", "#bbb"];
  for (const { language, start } of a.tracks) {
    const rank = languages.findIndex(({ name }) => name === language);
    disc(48 - (start / a.beats) * 29, tones[rank % tones.length]);
  }
  const shine = ctx.createConicGradient(0.5, 0, 0);
  for (const half of [0, 0.5]) {
    shine.addColorStop(half, "rgb(255 255 255 / 0.95)");
    shine.addColorStop(half + 0.1, "rgb(255 255 255 / 0.2)");
    shine.addColorStop(half + 0.2, "rgb(0 0 0 / 0.75)");
    shine.addColorStop(half + 0.4, "rgb(0 0 0 / 0.6)");
    shine.addColorStop(half + 0.5, "rgb(255 255 255 / 0.95)");
  }
  disc(48, shine);
  disc(17, "#ddd");
  disc(1.6, "#000");
  return ctx.canvas;
}

const TILT = 0.4; // dimiringkan supaya titiknya tidak sejajar tepi sampul
const WAVE = Uint8Array.from({ length: 256 }, (_, i) => 64 - 63.75 * Math.cos((i / 128) * Math.PI));

/**
 * Saringan titik: dua gelombang bersilangan, jadi papan catur di nada tengah seperti raster asli.
 * `fill` mengisi ambang 0-255 untuk satu baris piksel, mulai dari (x, y) dengan jarak `step`.
 */
export function dots(cell) {
  const [cos, sin] = [(Math.cos(TILT) / cell) * 256, (Math.sin(TILT) / cell) * 256];
  const fill = (row, x, y, step) => {
    for (let i = 0; i < row.length; i++, x += step) {
      row[i] = WAVE[(x * cos + y * sin) & 255] + WAVE[(y * cos - x * sin) & 255];
    }
  };
  return { sharp: cell / 1.7, fill };
}

/**
 * Film raster: `paste` menempel foto abu-abu di papan putih dengan satuan u, lalu tiap piksel
 * dibandingkan dengan saringan.
 */
export function makeFilm(ctx, screen, { x, y, width, height }, paste) {
  const scale = ctx.canvas.width / 100;
  const board = createBoard(Math.ceil(width * scale), Math.ceil(height * scale));
  const { width: wide, height: tall } = board.canvas;
  board.fillStyle = "#fff";
  board.fillRect(0, 0, wide, tall);
  board.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  paste(board);
  const frame = board.getImageData(0, 0, wide, tall);
  const pixels = new Uint32Array(frame.data.buffer);
  const sharp = screen.sharp * scale;
  const slack = 128 / sharp; // supaya putih benar-benar kosong dan hitam benar-benar penuh
  const ink = Float32Array.from({ length: 256 }, (_, gray) => {
    return (1 - gray / 255) * (255 + 2 * slack) - slack;
  });
  const row = new Uint8Array(wide);
  for (let line = 0, i = 0; line < tall; line++) {
    screen.fill(row, x, y + line / scale, 1 / scale);
    for (let column = 0; column < wide; column++, i++) {
      const cover = (ink[pixels[i] & 255] - row[column]) * sharp + 128;
      pixels[i] = limit(cover, 0, 255) << 24;
    }
  }
  board.putImageData(frame, 0, 0);
  return { canvas: board.canvas, x, y };
}

/** Mencetak film dengan tinta pelat yang aktif, hanya di dalam bidang yang digambar `trace`. */
export function printFilm(ctx, { canvas, x, y }, trace) {
  const scale = ctx.canvas.width / 100;
  const board = createBoard(canvas.width, canvas.height);
  board.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  board.fillStyle = ctx.fillStyle;
  board.beginPath();
  trace(board);
  board.fill();
  board.setTransform(1, 0, 0, 1, 0, 0);
  board.globalCompositeOperation = "destination-in";
  board.drawImage(canvas, 0, 0);
  const { e, f } = ctx.getTransform();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, Math.round(e + x * scale), Math.round(f + y * scale));
  ctx.drawImage(board.canvas, 0, 0);
  ctx.restore();
}

/**
 * Potret sebagai alur piringan. `paste` menempel foto seperti di makeFilm; hasilnya fungsi yang
 * menambahkan satu garis melingkar ke jalur gambar, menebal di bagian foto yang gelap.
 */
export function engrave({ x, y, pitch, height }, paste) {
  const detail = 2; // piksel per u
  const board = createBoard(100 * detail, height * detail);
  board.scale(detail, detail);
  paste(board);
  const { data } = board.getImageData(0, 0, 100 * detail, height * detail);
  /** Setengah tebal garis di satu tempat. Garis tertipis dan sela tersempit tetap tercetak. */
  const weightAt = (u, v) => {
    const column = limit((u * detail) | 0, 0, 100 * detail - 1);
    const row = limit((v * detail) | 0, 0, height * detail - 1);
    const gray = data[(row * 100 * detail + column) * 4] / 255;
    return (0.06 + limit((0.5 - gray) * 1.5 + 0.5, 0, 1) * 0.84) * (pitch / 2);
  };
  return (ctx, radius) => {
    let edge = [];
    const close = () => {
      edge.forEach(([cos, sin, weight], i) => {
        const point = [x + cos * (radius + weight), y + sin * (radius + weight)];
        if (i) ctx.lineTo(...point);
        else ctx.moveTo(...point);
      });
      for (const [cos, sin, weight] of edge.reverse()) {
        ctx.lineTo(x + cos * (radius - weight), y + sin * (radius - weight));
      }
      edge = [];
    };
    const steps = Math.ceil((radius * Math.PI * 2) / 0.6);
    for (let i = 0; i <= steps; i++) {
      const [cos, sin] = [Math.cos((i / steps) * Math.PI * 2), Math.sin((i / steps) * Math.PI * 2)];
      const [u, v] = [x + cos * radius, y + sin * radius];
      if (u < -1 || v < -1 || u > 101 || v > height + 1) close();
      else edge.push([cos, sin, weightAt(u, v)]);
    }
    close();
  };
}
