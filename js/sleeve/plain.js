// Sampul polos untuk profil yang belum dibuka: karton berlubang, labelnya kelihatan dari luar.

import { developPhoto, dots, makeFilm, printFilm } from "./photo.js";
import { setTitle } from "./title.js";

const CARD = "#c3b190"; // karton cokelat tanpa lapisan, sengaja bukan warna tinta mana pun
const CUT = "#e0d3b8"; // tebal karton di bibir lubang
const GROOVE = "#35343a";
const HOLE = { x: 50, y: 40, radius: 31 };
const DISC = { x: 50, y: 42, label: 21 }; // piringannya longgar, jadi turun sedikit dari lubang

function circle(ctx, { x, y }, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

/** Lubang di karton, dan bagian piringan yang kelihatan lewat lubang itu. */
function printHole(press, ctx) {
  circle(ctx, HOLE, HOLE.radius);
  ctx.fillStyle = CUT;
  ctx.fill();
  ctx.save();
  circle(ctx, { x: HOLE.x - 0.4, y: HOLE.y - 0.4 }, HOLE.radius - 0.4);
  ctx.clip();
  ctx.fillStyle = press.black;
  ctx.fillRect(0, 0, 100, 100);
  ctx.strokeStyle = GROOVE;
  ctx.lineWidth = 0.3;
  for (let radius = DISC.label + 2; radius < HOLE.radius + 3; radius += 1.6) {
    circle(ctx, DISC, radius);
    ctx.stroke();
  }
  circle(ctx, DISC, DISC.label);
  ctx.fillStyle = press.white;
  ctx.fill();
  ctx.restore();
}

/** Yang diketahui baru nama akun dan fotonya, jadi belum ada tinta: warnanya datang saat dibuka. */
export function printPlain(press, { login, avatar }) {
  const photo = developPhoto(avatar, 128); // labelnya kecil dan banyak yang dicetak sekaligus
  const { x, y, label } = DISC;
  const area = { x: x - label, y: y - label, width: label * 2, height: label * 2 };
  press.paper(CARD);
  press.plate(press.black, (ctx) => {
    printHole(press, ctx);
    ctx.fillStyle = press.black;
    if (photo) {
      const film = makeFilm(ctx, dots(1.7), area, (board) =>
        board.drawImage(photo, area.x, area.y, area.width, area.height),
      );
      printFilm(ctx, film, (board) => board.arc(x, y, label, 0, Math.PI * 2));
    } else {
      press.line([...login][0], { x: x - 11, y: y + 10, width: 22, height: 20 });
    }
    circle(ctx, DISC, 1.1);
    ctx.fill();
    setTitle(press, login, { x: 6, y: 80, width: 88, height: 14, hang: "bottom" });
  });
}
