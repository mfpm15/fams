# Catatan proyek

**Fungsi:** tampilan PWA keluarga di atas API Bot Keluarga. Telegram dan PWA memakai data yang sama.

**Status (29 Des 2026):** tahap 1, asisten dengan baca foto, dan album selesai di lokal pada branch `tahap-1`. Belum dipasang.

## Keputusan

- Tanpa kerangka kerja dan tanpa build: sedikit yang bisa rusak, cepat dibuka di HP lama.
- Catatan selalu masuk antrean HP dulu, baru dikirim, juga saat online. Nomor `client_id` membuat kiriman ulang tidak pernah dobel.
- Timer, obat, dan koreksi butuh sinyal, karena bergantung pada keadaan terbaru dari HP lain atau Telegram.
- Ringkasan keluarga tidak disimpan di HP. Dibuka tanpa sinyal, Beranda hanya menampilkan tombol catat dan antrean.
- "Jeda" tidur dan tangis menutup rentang yang berjalan; "Lanjut" membuka rentang baru. Waktu bangun tidak terhitung tidur.
- iPhone tidak mengirim antrean saat aplikasi tertutup. Antrean terkirim ketika aplikasi dibuka lagi.

- Asisten hanya menyiapkan draf. Tidak ada yang tersimpan sebelum tombol Simpan ditekan.
- Unggahan (`public/js/uploads.js`) menyimpan berkas di IndexedDB sampai Drive menerimanya. Jalur langsung ke Google dicoba dulu, lalu lewat server.

## Belum diuji

- Google Drive asli: unggah langsung dari browser baru dibuktikan sampai izin alamat (CORS), belum sampai berkas utuh.
- Foto sungguhan dan HEIC dari iPhone.

- Safari iPhone sungguhan, pemasangan ke layar utama, dan area aman layar berponi.
- Proxy Netlify sungguhan: `Set-Cookie`, batas ukuran unggahan, isi header IP pengunjung, dan `Cache-Status`.

## Langkah berikutnya (tahap 2, belum dikerjakan)

Jadwal vaksin, persentil WHO, stok ASIP, notifikasi push.
