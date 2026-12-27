// Angka, waktu, dan kalimat perkenalan dalam bahasa Indonesia.

const DAY = 24 * 60 * 60 * 1000;
const MONTH = 30.44; // hari

const plain = new Intl.NumberFormat("id-ID");
const short = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const month = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" });

/** 3.412 ditulis lengkap, mulai 10.000 diringkas jadi 12,3 rb. */
export const count = (number) => (number < 10_000 ? plain : short).format(number);

/** Lama waktu dalam satu atau dua satuan: sehari, 12 hari, 5 bulan, 3 tahun 2 bulan. */
export function duration(days) {
  if (days < 2) return "sehari";
  if (days < 31) return `${days} hari`;
  const months = Math.max(1, Math.round(days / MONTH));
  if (months < 12) return `${months} bulan`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest && years < 10 ? `${years} tahun ${rest} bulan` : `${years} tahun`;
}

/** Jarak dari sekarang: hari ini, kemarin, 3 hari lalu, 2 bulan lalu, 4 tahun lalu. */
export function ago(time, now = Date.now()) {
  const midnight = (moment) => new Date(moment).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(time)) / DAY);
  if (days <= 0) return "hari ini";
  if (days === 1) return "kemarin";
  if (days < 31) return `${days} hari lalu`;
  const months = Math.max(1, Math.round(days / MONTH));
  return months < 12 ? `${months} bulan lalu` : `${Math.floor(months / 12)} tahun lalu`;
}

export function clock(time) {
  const date = new Date(time);
  const two = (number) => String(number).padStart(2, "0");
  return `pukul ${two(date.getHours())}.${two(date.getMinutes())}`;
}

/** Satu atau dua kalimat tentang pemilik album, hanya dari fakta yang ada. */
export function introduce(album, { user, repos, complete }) {
  const { a, b } = album.sides;
  const own = a.tracks.length;
  const sentences = [];
  if (!repos.length) {
    sentences.push(
      `Belum punya repo publik. Akunnya ada sejak ${month.format(new Date(user.joined))}.`,
    );
  } else if (!own) {
    sentences.push(`Belum punya repo sendiri, baru ${b.tracks.length} fork.`);
  } else {
    const language = album.languages.find(({ name }) => name)?.name;
    const since = `${count(own)} repo sejak ${month.format(new Date(a.tracks[0].created))}`;
    sentences.push(language ? `${since}, paling sering ${language}.` : `${since}.`);
  }
  if (!complete) {
    sentences.push(`Yang diputar ${repos.length} repo terbaru dari ${count(user.repoCount)}.`);
  }
  const reach = [];
  if (album.stars && complete) reach.push(`mengumpulkan ${count(album.stars)} bintang`);
  if (user.followers) reach.push(`diikuti ${count(user.followers)} orang`);
  if (reach.length) {
    const text = reach.join(" dan ");
    sentences.push(`${text[0].toUpperCase()}${text.slice(1)}.`);
  }
  return sentences.join(" ");
}
