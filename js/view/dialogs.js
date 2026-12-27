// Dua jendela: sampul ukuran besar yang bisa diunduh, dan penjelasan cara membaca piringan.

import { $, el } from "../dom.js";
import { INKS } from "../inks.js";
import { coverOf, printSleeve } from "../sleeve/index.js";

const LARGE = 1200; // px, sampul yang diunduh

export function createDialogs({ onRepick }) {
  const sleeve = $("sampul-besar");
  const guide = $("cara");
  let shown = null; // { album, avatar }

  for (const dialog of [sleeve, guide]) {
    // Menekan bagian gelap di luar jendela juga menutupnya.
    dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
  }

  async function printLarge() {
    const { album, avatar } = shown;
    await printSleeve($("sampul-besar-gambar"), album, avatar, { size: LARGE });
    $("sampul-besar-arti").textContent = coverOf(album).about;
  }

  $("sampul").addEventListener("click", async () => {
    if (!shown) return;
    await printLarge();
    sleeve.showModal();
  });

  $("sampul-ganti").addEventListener("click", () => {
    onRepick();
    printLarge();
  });

  $("sampul-unduh").addEventListener("click", () => {
    $("sampul-besar-gambar").toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      el("a", { href: url, download: `alur-${shown.album.login}.png` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });
  });

  // Pembukanya ada di bilah atas, dan di HP di bawah pemutar.
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-guide]")) return;
    if (shown) drawStrip(shown.album);
    guide.showModal();
    guide.scrollTop = 0;
  });

  /** Alur piringan ini dibentangkan lurus, dari tepi ke tengah. */
  function drawStrip(album) {
    const { tracks } = album.sides.a.tracks.length ? album.sides.a : album.sides.b;
    $("cara-alur").replaceChildren(
      ...tracks.map(({ ink, gatra }) =>
        el("i", { style: `flex:${gatra} 1 0;background:${INKS[ink]}` }),
      ),
    );
    const caption = (track) => (track ? `${track.name}, ${track.year}` : "");
    $("cara-awal").textContent = caption(tracks[0]);
    $("cara-akhir").textContent = tracks.length > 1 ? caption(tracks.at(-1)) : "";
  }

  return {
    use(album, avatar) {
      shown = { album, avatar };
    },
  };
}
