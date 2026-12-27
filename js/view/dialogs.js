// Dua jendela: sampul ukuran besar yang bisa diunduh, dan penjelasan cara membaca piringan.

import { $, el } from "../dom.js";
import { INKS } from "../inks.js";
import { sideOf } from "../sleeve/imprint.js";
import { aboutCover, printSleeve } from "../sleeve/index.js";

const LARGE = 1200; // px, sampul yang diunduh

export function createDialogs({ onRepick }) {
  const sleeve = $("sampul-besar");
  const guide = $("cara");
  let shown = null; // { album, avatar }

  // Menekan bagian gelap di luar jendela juga menutupnya. Klik kedua dari klik ganda diabaikan,
  // supaya jendela yang dibuka dengan klik ganda tidak langsung menutup.
  for (const dialog of [sleeve, guide]) {
    dialog.addEventListener("click", ({ target, clientX, clientY, detail }) => {
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      const isInside = clientX > left && clientX < right && clientY > top && clientY < bottom;
      if (target === dialog && !isInside && detail < 2) dialog.close();
    });
  }

  async function printLarge() {
    const { album, avatar } = shown;
    await printSleeve($("sampul-besar-gambar"), album, avatar, { size: LARGE });
    $("sampul-besar-arti").textContent = aboutCover(album);
  }

  $("sampul").addEventListener("click", async () => {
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
    const { tracks } = sideOf(album);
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
      sleeve.close();
      shown = { album, avatar };
    },
  };
}
