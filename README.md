# Zera

Catatan tumbuh keluarga: aplikasi web (PWA) untuk mencatat keseharian bayi: menyusu, botol, pompa, popok, tidur, obat, suhu. Bisa dipasang di layar utama HP dan tetap bisa mencatat tanpa sinyal.

Repo ini hanya berisi tampilan. Data berada di server keluarga dan diambil lewat `/api` setelah masuk dengan PIN. Tidak ada data asli, alamat server, atau kata sandi di sini; semua contoh adalah data buatan.

## Susunan

| Folder | Isi |
|---|---|
| `public/` | Aplikasi: HTML, CSS, modul JavaScript, ikon, huruf. Tanpa proses build dan tanpa pustaka luar. |
| `public/sw.js` | Menyimpan kerangka aplikasi di HP. Tidak menyentuh `/api`. |
| `plugins/api-proxy/` | Membentuk aturan proxy `/api` bertanda tangan saat build Netlify. |
| `dev/server.mjs` | Server lokal yang meniru Netlify. |
| `tests/` | `npm test` |

## Mencoba di komputer

1. Jalankan server API di `http://127.0.0.1:8099`.
2. `npm run dev`, lalu buka `http://127.0.0.1:4310`.

Setelah mengubah isi `public/`, jalankan `npm run stamp` supaya HP mengambil versi baru. Tes gagal bila lupa.

## Memasang di Netlify

Isi dua variabel lingkungan di Netlify (lihat `.env.example`):

- `API_ORIGIN`: alamat https server API.
- `PWA_PROXY_SECRET`: rahasia acak minimal 32 karakter, sama dengan yang ada di server.

Build sengaja gagal bila salah satunya kosong.

## Keamanan

- Sesi memakai cookie `HttpOnly`; token CSRF hanya dipegang di memori.
- Yang tersimpan di HP: nama pencatat, zona waktu, ringkasan terakhir Beranda (bisa dimatikan), pesan asisten yang belum terkirim, pilihan tampilan, isian botol terakhir, catatan yang belum terkirim, serta tanggal lahir dan kontak darurat (supaya tanda bahaya tetap bisa dinilai tanpa sinyal). Foto dan video yang belum selesai dikirim juga menunggu di HP. Keluar akan menghapus semuanya kecuali tema.
- Mikrofon hanya dipakai bila tombolnya diketuk. Pengenalan suara dikerjakan browser atau HP dan bisa melewati Google atau Apple; aplikasi memberi tahu sekali sebelum pemakaian pertama. Hasilnya menjadi tulisan yang dikirim sendiri oleh pengguna.
- Foto hanya dibaca AI bila pengguna memilihnya untuk foto itu. Berkas asli dikirim langsung ke Google Drive keluarga lewat sesi unggah sekali pakai; token Google tidak pernah sampai ke HP.
- Jawaban `/api` tidak disimpan di service worker maupun CDN.

## Lisensi pihak ketiga

Huruf [Nunito](https://github.com/googlefonts/nunito), SIL Open Font License 1.1 (`public/fonts/OFL.txt`). Ikon dan ilustrasi dibuat sendiri. Tidak ada kode dari proyek lain.
