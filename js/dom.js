// Pembantu kecil untuk membuat elemen. Teks selalu lewat textContent, jadi isi dari GitHub aman.

export const $ = (id) => document.getElementById(id);

/** Pengunjung meminta animasi dikurangi lewat pengaturan perangkatnya. */
export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** el("a", { class: "x", href: "…", text: "…" }, anak1, anak2). Atribut null dilewati. */
export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) continue;
    if (name === "text") node.textContent = value;
    else if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.filter(Boolean));
  return node;
}

/** Hanya alamat http dan https yang boleh jadi link; alamat lain dari profil diabaikan. */
export function webAddress(text) {
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}
