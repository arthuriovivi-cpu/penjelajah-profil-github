// Rak dilihat dari depan: punggung sampul berjajar, satu bisa ditarik keluar lalu diputar.

import { el } from "../dom.js";
import { BLACK, INKS, PAPER, textOn } from "../inks.js";
import { createRandom } from "../sleeve/press.js";

// Tinggi dibanding LP. Ukuran profil yang belum pernah dibuka belum diketahui, jadi disamakan.
const TALL = { single: 0.7, ep: 0.85, lp: 1 };
const PLAIN = 0.85;
const SIZES = { single: "single", ep: "EP", lp: "LP" };

const BANDS = ["foot", "pair", "head"]; // letak tinta kedua
const CARDS = ["#c3b190", "#bba986", "#cbbb9c"]; // karton sampul polos tidak pernah persis sama
const SHORT = 11; // huruf, username yang lebih panjang memakai huruf rapat

const PULL = 560; // ms dari celahnya sampai sampulnya menghadap ke depan
const HURRY = 1.35; // pulangnya lebih cepat daripada keluarnya

const calm = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

// ---------- Cara berdiri ----------

const seedOf = (text) =>
  [...text].reduce((sum, letter) => (Math.imul(sum, 31) + letter.charCodeAt(0)) >>> 0, 7);

const slope = (degrees) => Math.tan((degrees * Math.PI) / 180);

/**
 * Kemiringan (derajat), kedalaman, dan ruang tiap piringan, selalu sama untuk username yang sama.
 * Dua piringan terakhir merebah ke kiri karena tidak ada yang menahannya dari kanan.
 */
export function stand(records) {
  const last = records.length - 1;
  const poses = records.map(({ login, format }, index) => {
    const random = createRandom(seedOf(login));
    const [tilt, side, depth] = [random(), random(), random()];
    let lean = tilt < 0.22 ? (0.5 + tilt * 5) * (side < 0.5 ? -1 : 1) : 0;
    if (index === last) lean = -3.2 - side * 1.6;
    else if (index === last - 1) lean = -1.2 - side * 0.8;
    const deep = depth < 0.7 ? 0 : depth < 0.88 ? 1 : 2;
    return { tall: TALL[format] ?? PLAIN, lean, deep, pivot: Number(lean > 0) };
  });
  return poses.map((pose, index) => {
    const wall = { tall: 1, lean: 0, deep: 0 }; // kartu pembatas di kedua ujungnya
    const [left, right] = [poses[index - 1] ?? wall, poses[index + 1] ?? wall];
    // Yang miring bertumpu di sudut atas tetangganya, jadi kakinya butuh tempat sejauh ini.
    const room = (a, b) => Math.max(0, Math.min(a.tall, b.tall) * (slope(a.lean) - slope(b.lean)));
    return {
      ...pose,
      before: pose.lean < 0 ? room(left, pose) : 0,
      after: pose.lean > 0 && right.lean >= 0 ? room(pose, right) : 0,
      cast: Math.max(0, pose.deep - left.deep),
      beside: Math.min(1, left.tall / pose.tall),
    };
  });
}

// ---------- Rak ----------

/**
 * `onPlay(login, kotak)` dipanggil saat pengunjung memilih Putar, `kotak` letak sampulnya di layar.
 * `cover(login)` menjanjikan kanvas sampulnya, `facts(login)` memberi satu baris keterangan.
 */
export function createShelf(root, { onPlay, cover, facts }) {
  // Tanpa tabindex -1, Firefox menjadikan barisnya sendiri perhentian Tab.
  const row = el("div", { class: "shelf-row", tabindex: -1 });
  const empty = el("p", {
    class: "shelf-empty",
    text: "Rak ini masih kosong. Profil yang kamu putar nanti berdiri di sini.",
  });
  root.classList.add("shelf");
  root.append(row, empty);

  const bays = new Map();
  const spines = new Map(); // "bagian/username" → punggung
  let order = []; // semua punggung, dari kiri ke kanan
  let current = null; // satu-satunya yang bisa dicapai dengan Tab
  let raised = null;
  let pulled = null;
  let playing = null;

  const spineOf = (target) => spines.get(target.closest?.(".spine")?.dataset.key);

  // ---------- Isi rak ----------

  /** Boleh dipanggil kapan saja: letak gulungan, fokus, dan piringan yang di luar tidak berubah. */
  function show(sections) {
    const filled = sections.filter(({ records }) => records.length);
    const keys = new Set(
      filled.flatMap(({ id, records }) => records.map(({ login }) => `${id}/${login}`)),
    );
    const focused = row.contains(document.activeElement);
    const anchor = findAnchor(keys, focused);
    for (const key of spines.keys()) if (!keys.has(key)) spines.delete(key);
    arrange(row, filled.map(fillBay));

    order = [...row.querySelectorAll(".spine")].map(spineOf);
    empty.hidden = order.length > 0;
    if (!order.includes(current)) setCurrent(order[0] ?? null);
    if (focused) current?.button.focus({ preventScroll: true });
    if (anchor) row.scrollLeft += anchor.spine.node.getBoundingClientRect().left - anchor.left;
    if (order.includes(pulled?.spine)) pulled.update();
    else takeAway();
    play(playing);
  }

  function fillBay({ id, title, records }) {
    if (!bays.has(id)) bays.set(id, createBay(id));
    const poses = stand(records);
    const items = records.map((record, index) => {
      const key = `${id}/${record.login}`;
      if (!spines.has(key)) spines.set(key, createSpine(key, record.login));
      spines.get(key).update(record, poses[index]);
      return spines.get(key).node;
    });
    return bays.get(id)(title, items);
  }

  /** Punggung yang harus tetap di tempatnya walaupun isi di sebelah kirinya berubah. */
  function findAnchor(keys, focused) {
    if (row.scrollLeft < 1) return null;
    const edge = row.getBoundingClientRect().left;
    const seen = order.filter(({ node }) => node.getBoundingClientRect().right > edge);
    const watched = [pulled?.spine, focused && current, ...seen];
    const spine = watched.find((item) => item && keys.has(item.key));
    return spine && { spine, left: spine.node.getBoundingClientRect().left };
  }

  // ---------- Menunjuk, menarik, memutar ----------

  function setCurrent(spine) {
    if (current) current.button.tabIndex = -1;
    current = spine;
    if (current) current.button.tabIndex = 0;
  }

  function moveTo(spine) {
    spine.button.focus({ preventScroll: true });
    spine.node.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  /** Punggung yang ditunjuk naik sedikit. Tetangganya memberi tempat lewat CSS. */
  function raise(spine) {
    const next = spine && !spine.away && spine !== pulled?.spine ? spine : null;
    if (next === raised) return;
    raised?.node.classList.remove("is-raised");
    next?.node.classList.add("is-raised");
    raised = next;
  }

  /** Menekan celah piringan yang sedang di luar berarti mengembalikannya. */
  function pull(spine) {
    if (spine.away) return;
    const same = pulled?.spine === spine;
    close();
    if (!same) pulled = createPulled({ root, spine, cover, facts, onPlay });
    raise(null);
  }

  function close() {
    pulled?.close();
    pulled = null;
  }

  /** Piringan ini sedang di pemutar, jadi tempatnya di rak kosong. */
  function play(login) {
    playing = login;
    for (const spine of order) spine.setAway(spine.login === login);
    if (pulled?.spine.away) takeAway();
  }

  /** Piringan yang di luar tidak kembali ke celahnya. Fokusnya pindah ke tempatnya di rak. */
  function takeAway() {
    if (!pulled) return;
    const { spine, node, leave } = pulled;
    const home = order.find(({ login }) => login === spine.login) ?? current;
    if (node.contains(document.activeElement)) home?.button.focus({ preventScroll: true });
    leave();
    pulled = null;
  }

  function busy(login, on) {
    if (pulled?.spine.login === login) pulled.setBusy(on);
  }

  // Klik kedua dari klik ganda diabaikan, supaya piringannya tidak langsung kembali.
  row.addEventListener("click", ({ target, detail }) => {
    const spine = spineOf(target);
    if (spine && detail < 2) pull(spine);
  });
  row.addEventListener("pointermove", ({ target }) => raise(spineOf(target)));
  row.addEventListener("pointerdown", ({ target }) => raise(spineOf(target)));
  row.addEventListener("pointerleave", () => raise(null));
  row.addEventListener("wheel", () => raise(null), { passive: true }); // menggulung bukan menunjuk
  row.addEventListener("focusin", ({ target }) => {
    const spine = spineOf(target);
    if (spine) setCurrent(spine);
    if (target.matches(":focus-visible")) raise(spine);
  });
  row.addEventListener("focusout", () => raise(null));
  row.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const at = order.indexOf(current);
    const goals = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: order.length - 1 };
    if (!(event.key in goals)) return;
    event.preventDefault();
    if (order[goals[event.key]]) moveTo(order[goals[event.key]]);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !pulled) return;
    const { spine } = pulled;
    close();
    moveTo(spine);
  });
  // Bukan click: iPhone tidak mengirimnya untuk bagian halaman yang tidak bisa diklik.
  document.addEventListener("pointerup", ({ target }) => {
    if (pulled && !pulled.node.contains(target) && !spineOf(target)) close();
  });
  addEventListener("resize", () => pulled?.place());

  return { show, play, busy, close, focus: () => current && moveTo(current) };
}

// ---------- Bagian dan punggung ----------

/** Mengembalikan fungsi yang mengisi bagian ini dan memberikan elemennya. */
function createBay(id) {
  const title = el("h3", { class: "divider", id: `rak-${id}` });
  const list = el("ul", { class: "records" });
  const node = el("div", { class: "bay", role: "group", "aria-labelledby": title.id }, title, list);

  return (text, items) => {
    if (title.textContent !== text) title.textContent = text;
    arrange(list, items);
    return node;
  };
}

function createSpine(key, login) {
  const body = el(
    "span",
    { class: "spine-body" },
    el("span", { class: "spine-login", text: login }),
  );
  const button = el(
    "button",
    { class: "spine", type: "button", tabindex: -1, "data-key": key, "aria-haspopup": "dialog" },
    body,
  );
  const node = el("li", {}, button);
  const seed = seedOf(login);
  const spine = { key, login, node, body, button, record: null, pose: null, away: false };

  function update(record, pose) {
    const { ink, second, format, printed } = record;
    Object.assign(spine, { record, pose });
    Object.assign(body.dataset, {
      format: printed ? format : "plain",
      band: printed ? BANDS[seed % BANDS.length] : "none",
      face: !printed ? "text" : login.length > SHORT ? "narrow" : "wide",
    });
    write(node, {
      ...pose,
      ink: printed ? INKS[ink] : CARDS[seed % CARDS.length],
      band: INKS[second] ?? "transparent",
      // Hitam halaman kurang kontras di atas cabai dan karat, jadi di sini hitam penuh.
      type: printed && textOn(ink) !== BLACK ? PAPER : "#000",
      letters: login.length,
    });
    describe();
  }

  function describe() {
    const { name, format } = spine.record;
    const parts = [login, name !== login && name, SIZES[format], spine.away && "sedang diputar"];
    button.setAttribute("aria-label", parts.filter(Boolean).join(", "));
  }

  function setAway(on) {
    if (spine.away === on) return;
    spine.away = on;
    node.classList.toggle("is-away", on);
    button.setAttribute("aria-disabled", String(on));
    describe();
  }

  return Object.assign(spine, { update, setAway });
}

// ---------- Piringan yang ditarik keluar ----------

function createPulled({ root, spine, cover, facts, onPlay }) {
  const front = el("div", { class: "box-front" });
  const side = el("div", { class: "box-spine" });
  const box = el("div", { class: "box", "aria-hidden": "true" }, side, front);
  const flight = el("div", { class: "flight" }, box);
  const name = el("h4", { id: "rak-nama" });
  const fact = el("p", { id: "rak-fakta" });
  const button = el("button", { type: "button", text: "Putar" });
  const note = el("div", { class: "note" }, name, fact, button);
  const node = el(
    "div",
    { class: "pulled", role: "dialog", "aria-labelledby": name.id, "aria-describedby": fact.id },
    flight,
    note,
  );
  let parts = []; // gerakan yang sedang atau sudah berjalan
  let drawn = null; // format sampul yang terakhir digambar

  function update() {
    const { record, login, body } = spine;
    name.textContent = record.name ?? login;
    fact.textContent = facts(login);
    if (body.dataset.format === drawn) return;
    drawn = node.dataset.format = body.dataset.format;
    side.style.cssText = spine.node.style.cssText;
    side.replaceChildren(body.cloneNode(true));
    front.style.background = side.style.getPropertyValue("--ink");
    cover(login).then(
      (canvas) => front.replaceChildren(canvas),
      () => {}, // tanpa gambar pun sampulnya masih punya warna
    );
  }

  /** Tepat di atas celahnya, kecuali kalau itu membuatnya terpotong tepi halaman. */
  function place() {
    const size = flight.offsetWidth;
    const zoom = size / spine.body.offsetHeight;
    const { left, width } = root.getBoundingClientRect();
    const edge = parseFloat(getComputedStyle(node).marginLeft);
    const most = width - node.offsetWidth - 2 * edge;
    const wanted = middle(spine.body).x - left - size / 2 - edge;
    node.style.left = `${Math.max(0, Math.min(most, wanted))}px`;
    write(node, { zoom, thick: `${spine.body.offsetWidth * zoom}px` });
  }

  /**
   * Dari celahnya: naik, bergeser, berputar, lalu lembar dalamnya keluar dari mulut sampul.
   * Tiap baris: elemen, bingkai awal dan akhir, mulai dan lamanya (bagian dari PULL), lajunya.
   */
  function path() {
    const size = flight.offsetWidth;
    const home = node.getBoundingClientRect();
    const gap = middle(spine.body);
    const x = gap.x - home.left - size / 2;
    const y = gap.y - home.top - home.height / 2;
    const edgeOn = `translateZ(${-size / 2}px) rotateY(90deg)`;
    const { transform: facing } = getComputedStyle(box);
    const { filter: shade } = getComputedStyle(side);
    return [
      [node, { translate: [`${x}px 0`, "0 0"] }, 0, 1, "cubic-bezier(0.5, 0, 0.2, 1)"],
      [flight, { translate: [`0 ${y}px`, "0 0"] }, 0, 0.9, "cubic-bezier(0.25, 0.6, 0.2, 1)"],
      [flight, { scale: [spine.body.offsetHeight / size, 1] }, 0, 0.9, "ease-in-out"],
      [flight, { rotate: [`${spine.pose.lean}deg`, "0deg"] }, 0, 0.4, "ease-out"],
      [box, { transform: [edgeOn, facing] }, 0.26, 0.74, "cubic-bezier(0.4, 0, 0.2, 1)"],
      [side, { filter: ["brightness(1)", shade] }, 0.26, 0.74, "linear"],
      [note, { translate: ["-90% 0", "0 0"] }, 0.66, 0.34, "cubic-bezier(0.2, 0.8, 0.3, 1)"],
      [note, { opacity: [0, 1, 1], offset: [0, 0.01, 1] }, 0.66, 0.34, "linear"],
    ];
  }

  function open() {
    root.append(node);
    update();
    place();
    if (!calm.matches) {
      parts = path().map(([target, frames, start, length, easing]) =>
        target.animate(frames, {
          delay: start * PULL,
          duration: length * PULL,
          endDelay: (1 - start - length) * PULL,
          easing,
          fill: "backwards",
        }),
      );
    }
    spine.out = node;
    spine.node.classList.add("is-out");
    button.focus({ preventScroll: true });
    node.scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
  }

  /** Jalan yang sama dibalik, ke celahnya di mana pun rak sekarang tergulung. */
  async function close() {
    retire();
    const settled = parts.every((part) => part.playState === "finished");
    const back = settled ? path() : [];
    parts.forEach((part, index) => {
      if (settled) part.effect.setKeyframes(back[index][1]);
      part.playbackRate = -HURRY;
      part.play();
    });
    await Promise.all(parts.map((part) => part.finished)).catch(() => {});
    remove();
  }

  /** Dibawa ke pemutar. Dari sini halaman yang meneruskan. */
  async function leave() {
    retire();
    if (!calm.matches) await node.animate({ opacity: 0 }, 180).finished.catch(() => {});
    remove();
  }

  /** Tidak bisa dipakai lagi, dan id-nya dilepas untuk piringan berikutnya. */
  function retire() {
    node.inert = true;
    name.removeAttribute("id");
    fact.removeAttribute("id");
  }

  function remove() {
    node.remove();
    // Bisa jadi piringan yang sama sudah ditarik lagi sebelum yang ini sampai.
    if (spine.out === node) spine.node.classList.remove("is-out");
  }

  function setBusy(on) {
    button.textContent = on ? "Mengambil…" : "Putar";
    button.setAttribute("aria-disabled", String(on));
  }

  const start = () => {
    if (button.getAttribute("aria-disabled") === "true") return;
    onPlay(spine.login, front.getBoundingClientRect());
  };
  button.addEventListener("click", start);
  front.addEventListener("click", start);

  open();
  return { spine, node, update, place, close, leave, setBusy };
}

// ---------- Alat kecil ----------

/** Menulis variabel CSS: write(node, { ink: "#000" }) menjadi --ink: #000. */
function write(node, values) {
  for (const [name, value] of Object.entries(values)) node.style.setProperty(`--${name}`, value);
}

function middle(node) {
  const { left, top, width, height } = node.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

/** Susun anak-anak `parent` persis seperti `nodes`, tanpa menyentuh yang sudah pas. */
function arrange(parent, nodes) {
  nodes.forEach((node, index) => {
    if (parent.children[index] !== node) parent.insertBefore(node, parent.children[index] ?? null);
  });
  while (parent.children.length > nodes.length) parent.lastElementChild.remove();
}
