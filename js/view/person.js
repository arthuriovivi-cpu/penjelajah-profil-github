// Sampul dan keterangan orangnya.

import { $, el, webAddress } from "../dom.js";
import { coverOf, printSleeve } from "../sleeve/index.js";
import { introduce } from "../words.js";

const PLATE_TIME = 130; // ms, jeda antarpelat saat sampulnya dicetak
const MOST_PLATES = 5;

export function createPerson({ isCalm }) {
  const canvas = $("sampul-gambar");

  function describe(album, profile) {
    const { user } = profile;
    $("nama").textContent = album.title;
    $("perkenalan").textContent = introduce(album, profile);
    $("bio").textContent = user.bio ?? "";
    $("bio").hidden = !user.bio;
    const blog = webAddress(user.blog);
    $("tautan").replaceChildren(
      el("a", { href: user.url, target: "_blank", rel: "noopener", text: "Profil GitHub" }),
      ...(blog
        ? [
            el("a", {
              href: blog.href,
              target: "_blank",
              rel: "noopener nofollow",
              text: blog.hostname.replace(/^www\./, ""),
            }),
          ]
        : []),
    );
    $("sampul").disabled = false;
    $("sampul").setAttribute("aria-label", `Lihat sampul ${album.title} lebih besar`);
    explain(album);
  }

  const explain = (album) => {
    $("sampul-arti").textContent = coverOf(album).about;
  };

  /** Mencetak sampul pelat demi pelat, supaya terlihat tintanya bertumpuk satu per satu. */
  async function print(album, avatar, isCurrent) {
    if (!isCalm()) {
      for (let plates = 1; plates < MOST_PLATES; plates++) {
        await printSleeve(canvas, album, avatar, { plates });
        await new Promise((resolve) => setTimeout(resolve, PLATE_TIME));
        if (!isCurrent()) return;
      }
    }
    await printSleeve(canvas, album, avatar);
  }

  return {
    describe,
    print,
    reprint(album, avatar) {
      explain(album);
      return printSleeve(canvas, album, avatar);
    },
  };
}
