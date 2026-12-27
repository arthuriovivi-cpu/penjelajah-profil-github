// Pemutar di layar: piringan yang bisa diputar jari, lengan yang bisa dipindah, dan tombolnya.

import { ARM, armAngle, armRadius, grooveAt, layDisc } from "../disc.js";
import { $ } from "../dom.js";
import { INKS } from "../inks.js";
import { paintGrooves } from "./grooves.js";

const TAP = 7; // px, gerakan yang lebih pendek dari ini dianggap ketukan

export function createTurntable(player, { paintLabel }) {
  const root = $("pemutar");
  const discBox = $("piringan");
  const label = $("label");
  const grip = $("jarum");
  const keys = [$("sebelumnya"), $("putar"), $("berikutnya")];
  let shown = null; // { album, side, disc }
  let language; // bahasa yang disorot; undefined berarti semua

  // ---------- Menggambar ----------

  function show(album, name) {
    const side = album.sides[name];
    const disc = layDisc(side, album.format);
    shown = { album, name, side, disc };
    language = undefined;
    root.style.setProperty("--edge", disc.edge);
    root.style.setProperty("--label", disc.label);
    grip.setAttribute("aria-valuemax", String(Math.max(1, side.tracks.length)));
    grip.setAttribute("aria-disabled", String(!side.tracks.length));
    for (const key of keys) key.disabled = !side.tracks.length;
    paint();
    return disc;
  }

  function paint() {
    if (!shown) return;
    const { album, name, disc } = shown;
    const size = Math.round(discBox.clientWidth * Math.min(2, devicePixelRatio));
    $("alur").width = $("alur").height = size;
    label.width = label.height = Math.round(size * disc.label);
    paintGrooves($("alur"), disc, isDimmed);
    paintLabel(label, album, name);
  }

  const isDimmed = (track) => language !== undefined && track.language !== language;

  function light(track) {
    const ring = $("alur-aktif");
    const groove = shown?.disc.grooves.find((item) => item.track === track);
    ring.hidden = !groove;
    grip.setAttribute("aria-valuenow", String(track?.n ?? 1));
    grip.setAttribute(
      "aria-valuetext",
      track ? `${track.name}, repo ${track.n} dari ${shown.side.tracks.length}` : "Belum diputar",
    );
    if (!groove) return;
    ring.style.setProperty("--ink", INKS[track.ink]);
    ring.style.setProperty("--from", `${groove.from * 100}%`);
    ring.style.setProperty("--to", `${groove.to * 100}%`);
  }

  function highlight(name) {
    language = name;
    if (shown) paintGrooves($("alur"), shown.disc, isDimmed);
  }

  function frame({ angle, radius, lift }) {
    label.style.transform = `rotate(${angle % 360}deg)`;
    root.style.setProperty("--turn", `${armAngle(radius)}rad`);
    root.style.setProperty("--lift", lift.toFixed(3));
  }

  // ---------- Memindah lengan ----------

  /** Letak penunjuk dibanding tengah piringan, dalam satuan jari-jari LP. */
  function locate(event) {
    const box = discBox.getBoundingClientRect();
    const r = box.width / 2;
    return { x: (event.clientX - box.left) / r - 1, y: (event.clientY - box.top) / r - 1 };
  }

  const pivotAngle = ({ x, y }) => Math.atan2(y - ARM.y, x - ARM.x);

  function bindArm() {
    let offset = 0;
    grip.addEventListener("pointerdown", (event) => {
      if (event.button || !shown?.side.tracks.length || root.classList.contains("is-armed")) return;
      event.preventDefault();
      grip.setPointerCapture(event.pointerId);
      offset = currentAngle() - pivotAngle(locate(event));
      root.classList.add("is-armed");
      player.arm.grab();
    });
    grip.addEventListener("pointermove", (event) => {
      if (!grip.hasPointerCapture(event.pointerId)) return;
      player.arm.move(armRadius(pivotAngle(locate(event)) + offset));
    });
    const release = (event) => {
      if (!grip.hasPointerCapture(event.pointerId)) return;
      root.classList.remove("is-armed");
      player.arm.drop();
    };
    grip.addEventListener("pointerup", release);
    grip.addEventListener("pointercancel", release);
    grip.addEventListener("keydown", (event) => {
      const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (by) player.step(by);
      else if (event.key === "Home") player.seek(0);
      else if (event.key === "End") player.seek(Infinity);
      else return;
      event.preventDefault();
    });
  }

  const currentAngle = () => parseFloat(root.style.getPropertyValue("--turn")) || 0;

  // ---------- Memutar piringan dengan jari ----------

  function bindDisc() {
    let start = null; // jari pertama yang menyentuh; jari berikutnya diabaikan
    let previous = 0;
    const turn = ({ x, y }) => (Math.atan2(y, x) * 180) / Math.PI;

    discBox.addEventListener("pointerdown", (event) => {
      if (event.button || !shown || start) return;
      const at = locate(event);
      if (Math.hypot(at.x, at.y) > shown.disc.edge) return;
      start = { id: event.pointerId, x: event.clientX, y: event.clientY, at, moved: false };
      previous = turn(at);
      discBox.setPointerCapture(event.pointerId);
    });
    discBox.addEventListener("pointermove", (event) => {
      if (start?.id !== event.pointerId) return;
      if (!start.moved) {
        const [dx, dy] = [event.clientX - start.x, event.clientY - start.y].map(Math.abs);
        if (Math.hypot(dx, dy) < TAP) return;
        if (event.pointerType === "touch" && dy > dx) {
          start = null; // usapan tegak itu menggulung halaman, bukan memutar piringan
          return;
        }
        start.moved = true;
        root.classList.add("is-held");
        player.platter.hold();
      }
      const now = turn(locate(event));
      player.platter.turn(((now - previous + 540) % 360) - 180);
      previous = now;
    });
    const release = (event) => {
      if (start?.id !== event.pointerId) return;
      const { moved, at } = start;
      start = null;
      root.classList.remove("is-held");
      if (moved) player.platter.release();
      else if (event.type === "pointerup") tap(Math.hypot(at.x, at.y));
    };
    discBox.addEventListener("pointerup", release);
    discBox.addEventListener("pointercancel", release);
  }

  /** Mengetuk alur memindahkan jarum ke repo itu, mengetuk label memutar atau menghentikan. */
  function tap(radius) {
    const { disc } = shown;
    if (radius <= disc.label) return player.toggle();
    const groove = grooveAt(disc, radius);
    if (!groove) return;
    player.seek(groove.track.start);
    player.play();
  }

  // ---------- Tombol ----------

  function setPlaying(playing) {
    root.classList.toggle("is-playing", playing);
    $("putar").setAttribute("aria-label", playing ? "Jeda" : "Putar");
  }

  $("putar").addEventListener("click", player.toggle);
  $("sebelumnya").addEventListener("click", () => player.step(-1));
  $("berikutnya").addEventListener("click", () => player.step(1));
  $("kecepatan").addEventListener("change", (event) => player.setSpeed(event.target.value));
  bindArm();
  bindDisc();
  new ResizeObserver(paint).observe(discBox);

  return { show, light, highlight, frame, setPlaying };
}
