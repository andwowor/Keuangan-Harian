# Runbook — Keuangan Harian

Cara mengoperasikan & memulihkan sistem. Standar §4.1.

## 1. Rilis otomatis (ADR-0017)
Merge ke `main` menjalankan workflow **Rilis**: test → kirim isi proyek → versi baru → deployment
yang sama. Hasilnya di tab **Actions**. Naikkan `VERSI_APP` dan jalankan `tools/buat-manifest.sh`
seperti biasa. Bila workflow mati, pakai cara manual di §1a.

### 1b. Rahasia (sekali pasang)
GitHub → Settings → Environments → `Produksi1`, dibatasi ke cabang `main`: `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `SCRIPT_ID`, dan `DEPLOYMENT_ID` (hanya bila ada
lebih dari satu deployment web app).

Refresh token dibuat di <https://developers.google.com/oauthplayground> memakai client milik sendiri
(ikon roda gigi → *Use your own OAuth credentials*), dengan scope:
`https://www.googleapis.com/auth/script.projects https://www.googleapis.com/auth/script.deployments`

| Gejala di log | Tindakan |
|---|---|
| `invalid_grant` | Izin dicabut atau tidak dipakai 6 bulan: buat refresh token baru, ganti rahasianya |
| `invalid_client` / `deleted_client` | Client salah atau terhapus karena 6 bulan tidak dipakai: buat client baru |
| `User has not enabled the Apps Script API` | Nyalakan di <https://script.google.com/home/usersettings> |
| `izin Google baru` | Jalankan satu fungsi di editor → Allow, lalu ulangi job |
| Batas jumlah versi tercapai | Hapus versi lama di editor → Project History |

**Mencabut akses:** <https://myaccount.google.com/connections> → hapus akses aplikasinya.

### 1a. Cara manual (cadangan)

**Disarankan (satu perintah, anti-lupa berkas):**
```bash
npm i -g @google/clasp && clasp login
clasp clone <SCRIPT_ID>     # sekali saja, di folder kosong
clasp push                  # kirim semua modul .gs + Index.html + appsscript.json
```

**Manual (bila tanpa clasp):** salin **seluruh** berkas `*.gs`, `Index.html`, dan
`appsscript.json` ke editor Apps Script. Urutan berkas tidak memengaruhi hasil
(semua modul berbagi namespace global), tetapi **tidak boleh ada yang tertinggal**.

Lalu **wajib**: `Deploy → Manage deployments → Edit → Version: New version → Deploy`.
Menekan Save saja TIDAK memperbarui URL `/exec`.

## 2. Setelah menambah scope OAuth
Jalankan fungsi apa pun dari editor → **Review permissions → Allow**.
Scope saat ini: `spreadsheets`, `drive`, `script.external_request`, `script.scriptapp`.

## 3. Awal bulan — cukup buat spreadsheet bulan baru
Tidak perlu lagi mengganti link CASHFLOW (ADR-0013). Pastikan saja spreadsheet bulan baru
sudah ada dengan judul **persis** `CASHFLOW DAN BIAYA <BULAN> <TAHUN>` (mis.
`CASHFLOW DAN BIAYA NOVEMBER 2026`). Dashboard memilihnya sendiri dari tanggal transaksi.
Bila judulnya tidak cocok, penyimpanan Pendapatan Usaha menolak dengan pesan yang menyebut
judul yang dicari — bukan diam-diam menulis ke bulan lain.

## 4. Rutinitas akhir bulan — pastikan CASHFLOW lengkap
Tab **Setelan → 🔁 Periksa "Setoran Owner" CASHFLOW** → pilih bulan & tahun → **Periksa**.
Bila ada yang belum masuk → **Lengkapi**. Idempoten: aman diulang, tidak menggandakan.

## 5. Mengaktifkan baca-otomatis bukti
Tab **Simpanan** → tombol **Aktifkan** (memasang trigger `autoReadInbox` tiap ±5 menit).
Status per bukti: `… antre baca` → `⏳ dibaca` → `✓ terbaca` (atau `⚠️ gagal baca`, dengan penyebabnya).
Gagal karena **akun API** atau **gangguan sementara** dicoba ulang otomatis (jeda 15 mnt, berlipat
sampai 12 jam); gagal karena **buktinya** tidak diulang otomatis.

## 6. Diagnostik dari editor Apps Script

| Fungsi | Gunanya |
|---|---|
| `jalankanSemuaTest` | 373 test unit domain (tanpa menyentuh data nyata) + penanda versi salinan |
| `cekFolderPenyimpanan` | Memastikan izin Drive & folder inbox terbaca |
| `cekDeteksiRekening` | Memastikan aturan sumber dana bekerja pada contoh bukti nyata |
| `cekStrukturReal` | Melaporkan struktur sheet REAL + POS yang terbaca (jalankan setiap kali REAL diubah) |
| `cekBudgetRekap` | Membandingkan budget (REKAP) vs sisa (REAL) berdampingan — pastikan barisnya sejajar |

## 7. Pemulihan masalah umum

| Gejala | Penyebab paling mungkin | Tindakan |
|---|---|---|
| Perubahan tidak muncul di HP | Deploy tanpa "New version" | Ulangi langkah 1 |
| Tab Simpanan error izin | Scope Drive belum disetujui | Langkah 2 |
| Spanduk "bukti gagal dibaca karena akun API Claude" | Akun Anthropic menolak (saldo/billing, batas pemakaian, organisasi diblokir) | Buka console.anthropic.com → Billing & Limits. Setelah pulih, bukti dibaca ulang otomatis; atau centang → **Proses terpilih** untuk segera |
| Bukti `⚠️ gagal baca` dengan alasan lain | Masalah pada buktinya (mis. tipe gambar) | Centang bukti → **Proses terpilih**, atau hapus & unggah ulang |
| Setoran Owner tidak lengkap | `CASHFLOW_URL` salah bulan | Langkah 3 lalu langkah 4 |
| Tanggal bergeser 1 hari | Zona waktu spreadsheet ≠ WITA | Spreadsheet → File → Setelan → Zona waktu → (GMT+08:00) Makassar |
| Bukti terhapus tak sengaja | — | Google Drive → Sampah (tersimpan 30 hari) |

## 8. Kredensial
Semua rahasia di **Script Properties** (lihat `.env.example`). Tidak pernah di kode atau Git.
Mengganti PIN: ubah `APP_PIN`, lalu beri tahu perangkat yang dipakai.
