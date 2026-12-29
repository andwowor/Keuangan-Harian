# ADR-0017: Rilis otomatis dari GitHub Actions
Tanggal   : 2026-12-29
Status    : Accepted. Belum terbukti pada proyek nyata sampai rilis pertama lewat jalur ini berhasil.

## Konteks
ADR-0012 menyisakan dua langkah manual: Sinkronkan dan Deploy → New version. Pemilik meminta
rilis berjalan sampai deployment tanpa langkahnya, termasuk saat Mac mati, dan menerima risiko
izin Google tersimpan sebagai rahasia GitHub.

## Keputusan
Push ke `main` menjalankan `tools/rilis.mjs`, yang memanggil Apps Script API langsung: kirim isi
proyek, buat versi, arahkan deployment yang sudah ada ke versi itu. URL `/exec` tetap.

Dua keberatan ADR-0012 dijawab begini:
- **Izin mati tiap 7 hari** hanya berlaku untuk client OAuth berstatus *Testing*. Client di sini
  dibuat di project *Personal mode*, yang bebas batas itu. Project itu milik client, BUKAN dipasang
  ke proyek Apps Script, jadi larangan ADR-0012 mengganti Cloud project tetap dipatuhi.
- **Token di repo publik**: disimpan di environment `Produksi1` yang hanya melayani cabang `main`,
  dengan scope `script.projects` + `script.deployments` saja.

## Alternatif yang ditolak
- **clasp**: login bawaannya meminta scope lebih luas dan menambah paket npm ke job yang memegang token.
- **Aplikasi men-deploy dirinya sendiri** (token di Script Properties): tidak ada rahasia di GitHub,
  tetapi kode yang rusak ikut mematikan alat pemulihnya, dan hasil rilis tidak terlihat dari luar.
- **Service account**: tidak didukung Apps Script API.

## Pengaman
Test domain harus lulus; `periksaBerkasSinkron_` sama dengan tombol Sinkronkan; proyek yang bukan
Keuangan Harian dan versi yang mundur ditolak; izin Google baru menahan deploy; web app yang berhenti
menjawab dikembalikan ke versi sebelumnya; ID, URL, dan token tidak dicetak karena log-nya publik.

## Konsekuensi
+ Rilis tidak bergantung pada Mac.
- Siapa pun yang bisa menulis ke `main` langsung menjalankan kode di akun Google pemilik, tanpa
  jeda tombol Deploy. Verifikasi dua langkah pada akun GitHub menjadi wajib.
- Scope Google berlaku untuk SEMUA proyek Apps Script pemilik, tidak bisa dibatasi ke satu proyek.
- Client dan refresh token mati bila enam bulan tidak dipakai, yaitu bila tidak ada rilis selama itu.
- Pemulihan otomatis hanya mendeteksi web app yang tidak menjawab, bukan salah hitung.
