# Panduan Menjalankan Bumi Puzzle

Bumi Puzzle adalah game puzzle 3D santai: putar globe planet mungil bergaya low poly, lalu pasang potongan jigsaw ke lubang-lubangnya. Proyek ini memakai HTML, CSS, dan JavaScript murni, tanpa framework dan tanpa proses build.

## Isi paket

```
bumi-puzzle/
├── index.html        Beranda (landing)
├── game.html         Halaman game
├── css/style.css     Gaya beranda dan game (termasuk tema per planet)
├── js/
│   ├── audio.js      Musik bawaan (Web Audio API), efek suara, Media Session
│   ├── planet.js     Generator planet: medan, laut, atmosfer, awan, dekorasi, palet
│   └── game.js       Logika game: kontrol, potongan, hitung mundur, mini-map, pemutar
├── prototipe/
│   └── bumi-puzzle-prototipe.html   Versi satu file (beranda + game), bisa dibuka langsung
└── panduan.md        Berkas ini
```

## Kebutuhan

- Python 3 (hanya untuk server statis lokal).
- Browser modern dengan WebGL (Chrome, Edge, Firefox, Safari terbaru).
- Koneksi internet saat membuka game, karena three.js r128 dan Google Fonts dimuat dari CDN.

## Menjalankan

1. Ekstrak zip, lalu buka terminal di folder `bumi-puzzle`.
2. Jalankan server statis:

   ```
   py3 -m http.server 8080
   ```

   Jika perintah di atas tidak dikenali, pakai `python3 -m http.server 8080` (macOS/Linux) atau `py -3 -m http.server 8080` (Windows).
3. Buka `http://localhost:8080` di browser. Tekan **Mulai main** di beranda.

Membuka `index.html` langsung dengan klik ganda (alamat `file://`) tidak disarankan untuk versi multi-berkas. Untuk mencoba tanpa server, buka `prototipe/bumi-puzzle-prototipe.html`.

### Mencoba di ponsel

1. Pastikan ponsel dan komputer berada di jaringan Wi-Fi yang sama.
2. Cari alamat IP komputer (misalnya `192.168.1.20`).
3. Buka `http://192.168.1.20:8080` di browser ponsel.

## Cara bermain

- **Putar bumi:** seret dengan jari atau mouse ke arah mana pun. Setelah dilepas, globe meluncur halus.
- **Zoom:** gulir mouse atau cubit dua jari.
- **Memasang potongan:** ketuk potongan di baki lalu ketuk lubang yang bentuknya cocok, atau seret potongan langsung ke lubang. Gambar di potongan adalah medan tempat ia berasal di planet.
- **Petunjuk:** memutar bumi ke lubang kosong dan menyorotnya.
- **Mini-map "Seluruh sisi":** menunjukkan semua lubang (hijau berarti terisi). Ketuk satu titik untuk memutar globe ke sana.
- **Ulang:** mengulang level dari awal. **Menu:** cara bermain dan tautan ke beranda.
- **Musik:** pemutar di bagian bawah berisi playlist bawaan dan pratinjau lagu online lewat tombol Daftar.

## Penyimpanan progres

Progres dan waktu tiap level tersimpan otomatis di `localStorage` browser dengan kunci `bumi-puzzle-v1`. Untuk mengulang dari nol, jalankan ini di konsol browser:

```js
localStorage.removeItem("bumi-puzzle-v1")
```

## Kustomisasi cepat

| Ingin mengubah | Lokasi |
| --- | --- |
| Jumlah lubang per level | `LEVEL` di `js/game.js` |
| Nama mode dan nama dunia | `MODE` dan `TEMA` di `js/game.js` |
| Palet warna planet, kerapatan dekorasi | `PALET` dan `bangun()` di `js/planet.js` |
| Detail mesh planet (jumlah segitiga) | `DETAIL` di `js/planet.js` (lebih kecil berarti lebih ringan) |
| Warna tema antarmuka tiap planet | blok `body.game[data-tema=...]` di `css/style.css` |
| Lagu bawaan | `SUASANA` di `js/audio.js` |

## Pemecahan masalah

- **Layar kosong atau tidak ada globe:** periksa koneksi internet (three.js dimuat dari cdnjs) dan pastikan browser mendukung WebGL.
- **Muat level terasa lama atau berat:** turunkan `DETAIL` di `js/planet.js`. Game juga menurunkan resolusi render otomatis bila perangkat lambat.
- **Musik tidak berbunyi:** browser baru mengizinkan suara setelah ada interaksi. Tekan tombol putar di pemutar.
- **Pratinjau lagu online gagal:** tautan harus berupa berkas audio langsung (mp3, ogg, wav) dan servernya harus mengizinkan CORS. Tautan YouTube atau Spotify tidak bisa diputar. Di versi prototipe satu file yang dihosting, fitur ini mungkin diblokir.
- **Port 8080 sedang dipakai:** ganti angka port, misalnya `py3 -m http.server 8081`.
