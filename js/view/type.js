// Menata judul besar supaya mengisi lebar kolom: nama pendek memakai huruf lebar, nama panjang huruf rapat.

const WIDTHS = [150, 125, 100, 80, 65, 50];
const context = document.createElement("canvas").getContext("2d");

const measure = (text, width, size) => {
  context.font = `900 ${size}px "Anybody ${width}", sans-serif`;
  return context.measureText(text).width;
};

const SIZES = [44, 38, 33, 28];
const NARROW = 50; // paling rapat, hanya untuk ukuran terkecil karena sulit dibaca

/** Ukuran terbesar yang masih muat dengan huruf yang enak dibaca. Kalau tidak ada, turun baris. */
export function fitTitle(element) {
  const text = element.textContent;
  const room = element.clientWidth;
  const smallest = SIZES.at(-1);
  for (const size of SIZES) {
    const width = WIDTHS.find((value) => measure(text, value, size) <= room);
    if (size === smallest || (width && width !== NARROW)) {
      element.style.font = `900 ${size}px/0.95 "Anybody ${width ?? NARROW}", sans-serif`;
      return;
    }
  }
}
