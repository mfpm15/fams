// DIBUAT OTOMATIS oleh scripts/export_health_texts.py di server. Jangan disunting di sini.
// Teks kesehatan yang harus tetap ada tanpa sinyal; sama persis dengan server dan Telegram.
export const T = {
  "igd": "Suhu terukur {suhu} °C. Pada usia ini, suhu tersebut perlu pertolongan segera. Ke IGD sekarang, jangan menunggu jawaban aplikasi.",
  "soon": "Suhu terukur {suhu} °C. Pada bayi semuda ini, suhu 37,5 °C ke atas atau di bawah 36,5 °C adalah tanda bahaya. Segera periksakan ke bidan, dokter, atau puskesmas; bila tutup, ke IGD. Bila bayi lemas, tidak mau menyusu, atau sulit bernapas, langsung ke IGD.",
  "watch": "Suhu terukur {suhu} °C. Hubungi dokter bila Anda khawatir. Ke IGD sekarang bila bayi lemas, sulit dibangunkan, tidak mau menyusu, napasnya cepat, atau sulit bernapas.",
  "warming": "Sambil berangkat, ganti kain yang basah, dekap bayi kulit ke kulit, tutup kepalanya, dan selimuti.",
  "offline": "Suhu tersimpan di HP, tetapi belum dinilai karena tidak ada sinyal. Jangan menunggu aplikasi. Ke IGD sekarang bila suhu 38 °C ke atas pada usia di bawah 3 bulan, 39 °C ke atas pada usia 3-6 bulan, atau di bawah 36 °C pada usia berapa pun. Usia di bawah 2 bulan dengan 37,5 °C ke atas atau di bawah 36,5 °C: segera periksakan ke bidan atau dokter.",
  "head": {
    "igd": "KE IGD SEKARANG",
    "soon": "SEGERA PERIKSAKAN BAYI"
  },
  "temperatureSource": "Sumber batas suhu: NHS dan MTBS Kemenkes.",
  "callHelp": "Telepon 119 (ambulans), atau 112 bila aktif di daerah Anda. Bila tidak tersambung atau ambulans lama, langsung berangkat ke IGD terdekat.",
  "noContacts": "Kontak darurat keluarga belum diisi. Isi nomor IGD terdekat dan bidan lewat Telegram: /pengaturan.",
  "bodyWatch": "Foto tidak bisa menggantikan pemeriksaan.\nKe IGD sekarang bila bayi sulit bernapas atau napasnya cepat, kebiruan atau pucat, kejang, lemas atau sulit dibangunkan, tidak mau menyusu, merintih atau menangis melengking terus, muntah hijau atau kuning kehijauan, muntah darah, punya bercak yang tidak pudar saat ditekan, tidak pipis 12 jam, atau bersuhu 38 °C ke atas (usia di bawah 3 bulan) atau di bawah 36 °C.\nHubungi dokter sekarang bila ada darah di BAB atau popok; bila tidak terhubung, ke IGD. Periksakan hari ini bila BAB pucat, tidak pipis 6 jam, kulit atau mata kuning, atau tali pusat merah, bernanah, atau berbau.",
  "skinYellow": "Kuning pada bayi tidak bisa dinilai dari foto. Kadarnya diukur dengan tes darah atau alat cahaya di kulit. Bila kulit atau mata bayi tampak kuning, periksakan ke bidan atau dokter hari ini. Ke IGD sekarang bila usianya belum 24 jam, kuningnya sampai telapak tangan atau kaki, atau bayi lemas, sulit dibangunkan, tidak mau menyusu, demam, atau dingin.",
  "unreadable": "Foto ini tidak bisa dibaca dengan yakin, dan itu bukan berarti tidak ada masalah. Bila Anda khawatir, hubungi bidan atau dokter dan tunjukkan fotonya langsung. Jangan menunggu foto ulang bila ada tanda bahaya.",
  "bodySources": [
    {
      "name": "Buku KIA Kemenkes 2024, tanda bahaya 0-28 hari (hal. PDF 22)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=22"
    },
    {
      "name": "Buku KIA Kemenkes 2024, napas, biru, muntah hijau, kejang (hal. PDF 23)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=23"
    },
    {
      "name": "Buku KIA Kemenkes 2024, BAB, kencing, tali pusat, mata, bintil (hal. PDF 24)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=24"
    },
    {
      "name": "Buku KIA Kemenkes 2024, tanda bahaya 29 hari - 5 tahun (hal. PDF 27)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=27"
    },
    {
      "name": "NHS, bantuan segera anak di bawah 5 tahun (ditinjau 6 Agu 2026)",
      "url": "https://www.nhs.uk/baby/health/when-to-get-urgent-medical-help-for-babies-and-children-under-5/"
    },
    {
      "name": "NHS, diare dan muntah (ditinjau 21 Des 2023)",
      "url": "https://www.nhs.uk/conditions/diarrhoea-and-vomiting/"
    },
    {
      "name": "NHS, sepsis (ditinjau 14 Mei 2026)",
      "url": "https://www.nhs.uk/conditions/sepsis/"
    }
  ],
  "skinSources": [
    {
      "name": "NHS, kuning pada bayi (ditinjau 24 Mar 2026)",
      "url": "https://www.nhs.uk/conditions/jaundice-newborn/diagnosis/"
    },
    {
      "name": "Buku KIA Kemenkes 2024, tanda bahaya 0-28 hari (hal. PDF 22)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=22"
    },
    {
      "name": "Bagan MTBS Kemenkes, bayi muda di bawah 2 bulan (hal. PDF 38-39)",
      "url": "https://platform.who.int/docs/default-source/mca-documents/policy-documents/guideline/IDN-CH-20-01-GUIDELINE-2015-ind-Chart-Book-of-Integrated-Management-of-Sick-Toddler.pdf#page=38"
    }
  ],
  "emergency": [
    [
      "",
      "Bayi sulit bernapas atau napasnya cepat, kebiruan, pucat, atau belang, kejang, lemas atau sulit dibangunkan, tidak mau menyusu, muntah hijau atau kuning kehijauan, muntah darah atau seperti ampas kopi, punya bercak yang tidak pudar saat ditekan, atau tidak pipis 12 jam: ke IGD sekarang. Jangan tunggu jawaban bot."
    ],
    [
      "Suhu tubuh",
      "usia di bawah 3 bulan dengan suhu 38,0 °C ke atas, atau bayi mana pun di bawah 36,0 °C: ke IGD sekarang. Usia di bawah 2 bulan dengan suhu 37,5 °C ke atas atau di bawah 36,5 °C: segera periksakan, jangan menunggu sampai 38 °C."
    ],
    [
      "Popok",
      "pipis sedikit, tidak pipis 6 jam, pipis sangat pekat, atau BAB pucat seperti dempul: periksakan hari ini. Ada darah di BAB atau popok: hubungi dokter sekarang; bila tidak terhubung, ke IGD."
    ],
    [
      "Kuning",
      "kulit atau mata kuning: periksakan hari ini. Ke IGD sekarang bila usia belum 24 jam, atau bayi lemas, sulit dibangunkan, atau tidak mau menyusu."
    ],
    [
      "Tangis",
      "lemah, melengking, merintih, atau terus-menerus dan tidak bisa ditenangkan: ke IGD sekarang."
    ],
    [
      "Tali pusat dan bintil",
      "Tali pusat yang merah, bernanah, atau berbau, dan bintil berisi air atau nanah, adalah tanda bahaya pada bayi baru lahir. Periksakan ke bidan, dokter, atau puskesmas hari ini. Ke IGD sekarang bila merahnya meluas ke perut, atau bayi demam, lemas, atau tidak mau menyusu."
    ],
    [
      "Lainnya",
      "BAB cair lebih sering, muntah terus-menerus, mata bernanah, bengkak nyeri di belakang telinga, atau bayi baru lahir belum BAB lebih dari 48 jam: periksakan hari ini."
    ]
  ],
  "emergencySources": [
    {
      "name": "Buku KIA Kemenkes 2024, tanda bahaya 0-28 hari (hal. PDF 22)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=22"
    },
    {
      "name": "Buku KIA Kemenkes 2024, napas, biru, muntah hijau, kejang (hal. PDF 23)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=23"
    },
    {
      "name": "Buku KIA Kemenkes 2024, BAB, kencing, tali pusat, mata, bintil (hal. PDF 24)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=24"
    },
    {
      "name": "Buku KIA Kemenkes 2024, tanda bahaya 29 hari - 5 tahun (hal. PDF 27)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=27"
    },
    {
      "name": "Bagan MTBS Kemenkes, bayi muda di bawah 2 bulan (hal. PDF 38-39)",
      "url": "https://platform.who.int/docs/default-source/mca-documents/policy-documents/guideline/IDN-CH-20-01-GUIDELINE-2015-ind-Chart-Book-of-Integrated-Management-of-Sick-Toddler.pdf#page=38"
    },
    {
      "name": "NHS, bantuan segera anak di bawah 5 tahun (ditinjau 6 Agu 2026)",
      "url": "https://www.nhs.uk/baby/health/when-to-get-urgent-medical-help-for-babies-and-children-under-5/"
    },
    {
      "name": "NHS, diare dan muntah (ditinjau 21 Des 2023)",
      "url": "https://www.nhs.uk/conditions/diarrhoea-and-vomiting/"
    },
    {
      "name": "NHS, kuning pada bayi (ditinjau 24 Mar 2026)",
      "url": "https://www.nhs.uk/conditions/jaundice-newborn/diagnosis/"
    },
    {
      "name": "Buku KIA Kemenkes 2024, nomor telepon penting (hal. PDF 79)",
      "url": "https://kesprimkom.kemkes.go.id/assets/uploads/contents/others/Buku_KIA_2024.pdf#page=79"
    },
    {
      "name": "Kemenkes, layanan 119 (5 Okt 2024)",
      "url": "https://kemkes.go.id/id/akses-darurat-medis-119-kini-bisa-melalui-satusehat-mobile"
    }
  ]
};
