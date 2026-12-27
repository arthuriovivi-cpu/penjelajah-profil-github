# Alur

Penjelajah profil GitHub yang diputar seperti piringan hitam. Ketik sebuah username, piringannya keluar dari sampul, lalu jarumnya turun. Tiap alur adalah satu repo, urut dari yang pertama di tepi sampai yang terbaru di dekat label.

**[Coba di browser](https://arthuriovivi-cpu.github.io/penjelajah-profil-github/)**

![Memutar profil arthuriovivi-cpu, memindahkan jarum, lalu menarik piringan lain dari rak](docs/alur.gif)

Dibuat dengan HTML, CSS, dan JavaScript murni, tanpa framework dan tanpa dependensi. Sampul, piringan, dan bunyi gamelannya tidak disimpan sebagai gambar atau rekaman, tapi dihitung di browser dari data dan foto profil GitHub.

## Yang bisa dicoba

- **Cari username** apa pun. Alamat profil dan `@nama` juga boleh ditempel.
- **Seret jarumnya**, atau ketuk alur mana pun, untuk melompat ke repo itu.
- **Putar piringannya dengan jari**, maju atau mundur. Nadanya ikut melengkung.
- **Ganti kecepatan** ke 45, atau hentikan piringnya dan dengarkan suaranya melambat.
- **Balik ke Sisi B** untuk mendengar repo hasil fork.
- **Sorot satu bahasa** supaya alur lain meredup, dan urutkan daftarnya menurut bintang, lama pengerjaan, atau nama.
- **Tarik piringan dari rak**: profil yang pernah diputar, dan orang yang diikuti pemilik piringan ini.
- **Klik sampulnya** untuk meminta rancangan lain atau mengunduhnya.

<img src="docs/hp.webp" alt="Tampilan di HP: piringan yang sedang diputar, daftar repo dengan pemutar ringkas, dan piringan yang ditarik dari rak" width="812">

## Dari data ke piringan

| Di GitHub                                          | Di piringan                                       |
| -------------------------------------------------- | ------------------------------------------------- |
| Tanggal repo dibuat                                | Urutan alur, dari tepi ke tengah                  |
| Lama repo dikerjakan (dibuat sampai push terakhir) | Lebar alur dan panjang lagunya                    |
| Bahasa pemrograman utama                           | Warna alur dan alat gamelan yang memainkannya     |
| Nama repo                                          | Nadanya, jadi repo yang sama selalu berbunyi sama |
| Bintang                                            | Banyaknya suara yang ikut mengiringi              |
| Repo yang diarsipkan                               | Nadanya diredam                                   |
| Pergantian tahun                                   | Bunyi gong, besar atau kecil                      |
| Jumlah repo sendiri                                | Single (sampai 7), EP (sampai 24), atau LP        |
| Repo hasil fork                                    | Sisi B                                            |
| Umur akun                                          | Sampulnya makin usang                             |

Gambar sampulnya juga bukan hiasan. Ada tujuh rancangan, dan semuanya digambar dari data profilnya. Misalnya di sampul Bagas, tiap irisan adalah satu repo: yang dibuat awal tahun bergeser ke kiri, akhir tahun ke kanan. Klik sampulnya di situs untuk membaca artinya.

<img src="docs/sampul.webp" alt="Delapan sampul piringan dari profil yang berbeda-beda" width="812">

Orang-orang di gambar ini rekaan, kecuali arthuriovivi-cpu.

## Batas API

Situs ini memakai API publik GitHub tanpa login, jadi jatahnya 60 permintaan per jam untuk tiap alamat IP. Yang dilakukan supaya jatah itu cukup:

- Satu profil hanya butuh 2 permintaan, ditambah 1 untuk daftar yang diikuti. Akun dengan lebih dari 100 repo butuh 1 atau 2 lagi.
- Jawabannya disimpan di `localStorage`. Dalam satu jam, membuka profil yang sama tidak memakai jatah.
- Kalau jatahnya habis atau internetnya putus, salinan lama tetap diputar dan umurnya disebutkan. Tanpa salinan, halamannya memberi tahu jam berapa bisa mencoba lagi.
- Akun dengan lebih dari 300 repo hanya diputar 300 repo terbarunya, dan itu ditulis di bawah namanya.

## Tombol keyboard

| Tombol                     | Gunanya                                            |
| -------------------------- | -------------------------------------------------- |
| `/`                        | Cari username                                      |
| `Spasi`                    | Putar atau jeda                                    |
| `Tab` ke jarum, lalu panah | Repo sebelumnya dan berikutnya                     |
| `Tab` ke rak, lalu panah   | Pilih piringan, `Enter` untuk menariknya           |
| `Esc`                      | Menutup jendela atau mengembalikan piringan ke rak |

## Menjalankan

Halaman ini memakai ES modules, jadi harus dibuka lewat server lokal, bukan klik dua kali.

- **VS Code:** pasang ekstensi Live Server, buka folder ini, lalu klik **Go Live**.
- **Terminal:** `npx serve .`

Menjalankan tes (Node.js 22 atau lebih baru):

```bash
npm test
```

## Isi folder

| File                             | Isi                                                      |
| -------------------------------- | -------------------------------------------------------- |
| `js/app.js`                      | Menyambungkan pencarian, album, pemutar, dan rak         |
| `js/github.js`, `js/storage.js`  | Mengambil profil dan menyimpannya                        |
| `js/album.js`, `js/languages.js` | Mengubah profil jadi sisi, lagu, tinta, dan alat gamelan |
| `js/player.js`, `js/disc.js`     | Putaran piring, letak jarum, dan hitungan lengannya      |
| `js/audio/`                      | Menulis lagunya dan membunyikan gamelannya               |
| `js/sleeve/`                     | Mesin cetak sampul dan semua rancangannya                |
| `js/view/`                       | Pemutar, daftar repo, rak, dan bagian halaman lainnya    |
| `test/`                          | Tes logika                                               |

## Catatan teknis

- **Lengan jarumnya memakai ukuran pemutar sungguhan.** Sudutnya dihitung dengan aturan cosinus dari jarak poros dan panjang lengan, jadi jarum selalu tepat di alur yang sedang berbunyi, juga saat diseret.
- **Semua nada memakai satu putaran yang sama.** Kecepatan putar tiap sumber suara digerakkan satu `ConstantSourceNode`, jadi waktu piringannya direm atau digosok, seluruh gamelan ikut melengkung.
- **Gamelannya tidak direkam.** Bilah, pencon, dan gong disusun dari nada atasnya masing-masing dalam laras sléndro, dihitung sekali jadi `AudioBuffer` saat pertama kali diputar.
- **Kilau piringannya diam, labelnya yang berputar**, seperti di piringan sungguhan. Karena itu yang bergerak tiap bingkai hanya label kecilnya.
- **Sampul dicetak pelat demi pelat** dengan tinta yang bertumpuk (`multiply`) dan sedikit meleset, jadi dua tinta bisa menghasilkan warna ketiga.
- **Teks dari GitHub tidak pernah masuk lewat `innerHTML`**, dan hanya alamat `http` dan `https` yang dijadikan link.
- **Kalau perangkatnya diatur untuk mengurangi animasi**, piringannya tidak berputar dan semua gerakan ganti piringan dilewati. Fungsinya tetap sama.

## Batasan

- GitHub hanya memberi satu bahasa utama untuk tiap repo tanpa permintaan tambahan, jadi campuran bahasa di dalam satu repo tidak terlihat.
- Lama pengerjaan dihitung dari tanggal dibuat sampai push terakhir. Repo yang dipindah dari tempat lain bisa tampak lebih muda.
- Kontribusi ke repo orang lain tidak ikut diputar.

## Sumber

- Data: [REST API GitHub](https://docs.github.com/en/rest).
- Font: [Anybody](https://github.com/Etcetera-Type-Co/Anybody) dan [Mona Sans](https://github.com/github/mona-sans), keduanya berlisensi SIL Open Font License ([`fonts/OFL-Anybody.txt`](fonts/OFL-Anybody.txt), [`fonts/OFL-MonaSans.txt`](fonts/OFL-MonaSans.txt)). Isinya dikurangi ke huruf Latin supaya ringan.
