# Catatan proyek

**Fungsi:** tampilan PWA keluarga di atas API Bot Keluarga. Telegram dan PWA memakai data yang sama.

**Nama:** Zera (dulu Fams). Nama repo, kunci penyimpanan `fams.*`, dan cookie sengaja tetap, supaya pemasangan lama tidak putus.

**Status (30 Des 2026):** BOTKEL-V2-14 tayang dari `main` (`b6ce548`). Branch `v2` menambah menu ikon dan Atur tampilan, belum tayang. Hanya tampilan; server tidak berubah.

## Keputusan

- Tanpa kerangka kerja dan tanpa build: sedikit yang bisa rusak, cepat dibuka di HP lama.
- Catatan selalu masuk antrean HP dulu, baru dikirim, juga saat online. Nomor `client_id` membuat kiriman ulang tidak pernah dobel.
- Timer, obat, dan koreksi butuh sinyal, karena bergantung pada keadaan terbaru dari HP lain atau Telegram.
- Ringkasan terakhir Beranda (jam, jumlah, sisi; tanpa nama dan catatan) disimpan di HP supaya terlihat tanpa sinyal. Bisa dimatikan di Lainnya, Otomatis, dan dihapus saat keluar.
- "Jeda" tidur dan tangis menutup rentang yang berjalan; "Lanjut" membuka rentang baru. Waktu bangun tidak terhitung tidur.
- iPhone tidak mengirim antrean saat aplikasi tertutup. Antrean terkirim ketika aplikasi dibuka lagi.

- **Tidak ada alarm obat.** Halaman Obat hanya daftar, catatan terakhir, "Sudah diminum", dan "Jam lain", dan menuliskannya dengan jelas.
- **Tanda bahaya tetap ada tanpa sinyal.** Suhu dinilai di HP (`public/js/temperature.js`) dengan aturan yang sama dengan server. Kalimat (`public/js/health-texts.js`) dan tabel ujinya dibuat otomatis oleh server; jangan disunting di sini. Untuk itu tanggal lahir dan kontak darurat disimpan di HP dan dihapus saat keluar.
- Kalimat yang jelas langsung tersimpan dengan tombol Urungkan; obat, suhu, ukuran, dan hasil baca foto selalu menunggu Simpan. Jawaban AI diambil kemudian (`public/js/chat.js`), jadi layar tidak pernah menunggu.
- Gambar ulang ditunda selama jari menyentuh layar. Tanpa ini, ketukan yang bertepatan dengan penyegaran hilang.
- Unggahan (`public/js/uploads.js`) menyimpan berkas di IndexedDB sampai Drive menerimanya. Jalur langsung ke Google dicoba dulu, lalu lewat server.

- **Versi 2 (branch `v2`):** penyiapan keluarga, pengasuh, PIN, obat, ukuran, kontrol, dan koreksi semua catatan dari aplikasi. Lembar isian ada di `public/js/forms.js`: satu tampilan dan satu pemeriksa isian per lembar.

- Tombol asisten (`nav()` di `public/js/views.js`) tetap di pojok kanan atas empat layar utama. Dipilih di atas, bukan di atas menu bawah, supaya tidak menutupi tombol Simpan dan Urungkan. Kembali dari obrolan menuju layar asal.
- **Dimuat dua tahap.** Layar pertama hanya `main.js`, `views.js` (masuk, Beranda, Log), `sheets.js`, dan dasarnya. `extra.js` membawa sisanya: `pages.js`, `care.js`, `forms.js`, `photo-sheets.js`, `chat.js`. Diambil begitu layar pertama selesai, dan disimpan service worker, jadi tetap terbuka tanpa sinyal. Modul baru: tambahkan ke daftar `modulepreload` hanya bila dipakai layar pertama; `tests/sw.test.mjs` memeriksanya.
- **Beranda** berupa empat kartu (menyusui, botol, popok, tidur) dan pompa. Isi kartu membuka lembar lengkap; tombol di bawahnya sekali ketuk dan selalu bisa diurungkan. Kegiatan yang timernya berjalan pindah ke atas, jadi kartunya tidak diulang.
- **Stok ASI** (`public/js/care.js`): wadah tidak pernah dianjurkan atau terpilih sendiri. Setiap wadah menulis "sampai ..." atau "lewat batas sejak ...". Yang lewat batas saat botolnya diminum membuka peringatan, bukan terambil. Hitungannya di server. Mengubah atau menghapus botol tidak mengembalikan stok; lembar `stockover` menanyakannya, dan menutupnya berarti stok tetap.
- **Galat dibedakan** (`trouble()` dan `needSignal()`): HP tanpa internet, server bermasalah, dan permintaan yang ditolak punya kalimat sendiri. "Menunggu sinyal" hanya untuk yang memang tanpa sinyal.
- **Lembar** bisa digeser ke bawah. Isian yang sudah diketik tidak hilang pada penutupan pertama. Tombol kembali Android ditangani dialog bawaan Chrome (versi 126 ke atas).
- **Keyboard HP:** `--kb` berisi tinggi keyboard; lembar dan kotak tulis naik mengikutinya.
- **Ketuk ganda** di halaman dalam setengah detik dihitung sekali. **Tengah malam:** Log pindah ke hari baru bila sebelumnya sedang di hari ini.
- Timer besar, vaksin per usia, grafik WHO, ringkasan dokter, dan sakelar otomatis juga ada di `public/js/care.js`.

- **Laporan galat** (`public/js/report.js`): jenis galat, berkas dan baris, versi, dan halaman dikirim ke `/api/client-error`. Pesan galat, isian, dan nomor catatan tidak ikut. Tanpa sinyal atau sebelum masuk: dibuang atau ditunggu di memori, tidak pernah disimpan. Paling banyak 10 jenis selama aplikasi terbuka. Galat yang membuat `main.js` sendiri gagal dimuat belum bisa dilaporkan.
- **Nomor versi** ditulis `npm run stamp` ke `sw.js` dan `<meta name="app-version">`; keduanya selalu sama.
- **Layar tunggu asisten** menulis keadaan di server (`helpers`, `usual`), bukan perkiraan HP. Dari Beranda, barisnya tetap terlihat selama asisten bekerja.
- **Kesehatan Zera** (`#/status`, hanya pemilik): server, pemantau, cadangan, Drive, asisten, dan gangguan 7 hari.

- **Atur tampilan** (`#/look`, `public/js/custom.js`): urutan dan isi kartu Beranda, dua tempat di menu bawah, warna tombol, ukuran tulisan, dan isi tombol sekali ketuk. Aturannya di `public/js/look.js` (diuji `tests/look.test.mjs`), disimpan di `fams.look` per HP, tidak dikirim ke server, dan tetap ada setelah keluar karena bukan data keluarga. Simpanan yang rusak kembali ke bawaan.
- **Yang tidak bisa disembunyikan:** timer yang berjalan, catatan yang belum terkirim, kartu peringatan, Tanda bahaya di Lainnya, dan peringatan ASI lewat batas (muncul sendiri bila kartu pompa disembunyikan). Lembar tombol + selalu lengkap; hanya urutannya yang ikut Beranda.
- **Lainnya** berisi semua fitur sebagai ikon. Namanya sengaja tetap, karena teks server dan teks kesehatan menyebut "di Lainnya, lalu Keluarga". Tautan boleh menunjuk satu tab: `#/health?vaccine`, `#/log?history`.

## Terukur (29 Des 2026, data buatan, Chromium, CPU diperlambat 4x)

| | Sebelum (`97cb2bc`) | Sesudah |
|---|---|---|
| Muatan pertama | 131 KB | 112 KB |
| Buka pertama, 4G lambat | 1,7-2,0 detik | 1,5-1,7 detik |
| Buka pertama, 3G | 4,6-4,7 detik | 3,8 detik |
| Buka lagi sampai Beranda tampil, 4G lambat / 3G | 0,33 / 0,43 detik | 0,36 / 0,44 detik |
| Buka lagi sampai data terbaru, 4G lambat / 3G | 0,69 / 1,37 detik | 0,56 / 0,90 detik |
| Ketuk sampai tersimpan, 4G lambat / 3G | 0,29 / 0,58 detik | 0,29 / 0,56 detik |
| Pindah halaman, pertama / berikutnya | 0,20-0,23 / 0,04 detik | 0,22-0,24 / 0,05 detik |

Tiga baris terakhir sama dalam batas ketelitian ukur. "Buka lagi" dan "ketuk" diukur berselang-seling supaya beban komputernya sama.

- Layar diperiksa di WebKit dan Chromium, 375 dan 430 px, terang dan gelap, huruf 130%: kontras AA, sasaran sentuh, dan isi terpotong tanpa temuan.

## Belum diuji

- iPhone sungguhan: pemasangan, layar tetap menyala, lembar bagikan PDF, dikte, dan area berponi. WebKit di Windows tidak menggambar ketebalan huruf Nunito, jadi tampilannya di sana lebih tipis.
- Pintasan ikon (tekan lama) hanya didukung Android; iPhone tidak menampilkannya.
- Unggahan dari iPhone sungguhan ke Drive, dan foto sungguhan.
- Proxy Netlify sungguhan untuk jalur baru.

## Langkah berikutnya

Notifikasi push.
