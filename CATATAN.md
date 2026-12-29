# Catatan proyek

**Fungsi:** tampilan PWA keluarga di atas API Bot Keluarga. Telegram dan PWA memakai data yang sama.

**Status (29 Des 2026):** tahap 1, asisten dengan baca foto, dan album menjadi satu rilis di branch `tahap-1`. Belum dipasang; teks kesehatannya menunggu pemeriksaan.

## Keputusan

- Tanpa kerangka kerja dan tanpa build: sedikit yang bisa rusak, cepat dibuka di HP lama.
- Catatan selalu masuk antrean HP dulu, baru dikirim, juga saat online. Nomor `client_id` membuat kiriman ulang tidak pernah dobel.
- Timer, obat, dan koreksi butuh sinyal, karena bergantung pada keadaan terbaru dari HP lain atau Telegram.
- Ringkasan keluarga tidak disimpan di HP. Dibuka tanpa sinyal, Beranda hanya menampilkan tombol catat dan antrean.
- "Jeda" tidur dan tangis menutup rentang yang berjalan; "Lanjut" membuka rentang baru. Waktu bangun tidak terhitung tidur.
- iPhone tidak mengirim antrean saat aplikasi tertutup. Antrean terkirim ketika aplikasi dibuka lagi.

- **Tidak ada alarm obat.** Halaman Obat hanya daftar, catatan terakhir, "Sudah diminum", dan "Jam lain", dan menuliskannya dengan jelas.
- **Tanda bahaya tetap ada tanpa sinyal.** Suhu dinilai di HP (`public/js/temperature.js`) dengan aturan yang sama dengan server. Kalimat (`public/js/health-texts.js`) dan tabel ujinya dibuat otomatis oleh server; jangan disunting di sini. Untuk itu tanggal lahir dan kontak darurat disimpan di HP dan dihapus saat keluar.
- Asisten hanya menyiapkan draf. Tidak ada yang tersimpan sebelum tombol Simpan ditekan.
- Unggahan (`public/js/uploads.js`) menyimpan berkas di IndexedDB sampai Drive menerimanya. Jalur langsung ke Google dicoba dulu, lalu lewat server.

- **Versi 2 (branch `v2`):** penyiapan keluarga, pengasuh, PIN, obat, ukuran, kontrol, dan koreksi semua catatan dari aplikasi. Lembar isian ada di `public/js/forms.js`: satu tampilan dan satu pemeriksa isian per lembar.

## Belum diuji

- Unggahan dari iPhone sungguhan ke Drive. Dari browser komputer sudah diuji ke Drive asli: JPEG, HEIC, video 20 MB, putus lalu lanjut, dan jalur lewat server.
- Foto sungguhan. iPhone bisa mengubah HEIC menjadi JPEG saat dipilih; daftar jenis berkas di tombol pilih meminta HEIC aslinya, belum dibuktikan di iPhone.

- Safari iPhone sungguhan, pemasangan ke layar utama, dan area aman layar berponi.
- Proxy Netlify sungguhan: `Set-Cookie`, batas ukuran unggahan, isi header IP pengunjung, dan `Cache-Status`.

## Langkah berikutnya (tahap 2, belum dikerjakan)

Jadwal vaksin, persentil WHO, stok ASIP, notifikasi push.
