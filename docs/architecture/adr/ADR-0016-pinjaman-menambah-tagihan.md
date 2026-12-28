# ADR-0016: Transaksi Shopee Paylater menambah budget tagihan bulan berikutnya
Tanggal   : 2026-12-28
Status    : Accepted

## Konteks
Belanja dengan Shopee Paylater dicatat ber-SUMBER DANA `PINJAMAN LAIN`, lalu ditagih bulan
berikutnya. Selama ini pemilik menambahkan sendiri nominalnya ke budget **Tagihan Shopee
Paylater** di sheet REKAP, mis. sel Desember 2026 berisi `=339550+33300`.

## Keputusan
- SUMBER DANA `PINJAMAN LAIN` mewajibkan **JENIS PINJAMAN**: `Shopee Paylater` atau
  `Pinjaman Lainnya`. Kolom G tetap berisi `PINJAMAN LAIN`, karena rumus REAL menjumlah nama itu.
- `Shopee Paylater`: nominal ditambahkan ke REKAP, baris `Tagihan Shopee Paylater`, kolom **bulan
  sesudah TANGGAL transaksi**, sebagai suku baru (`+33300`). Isi lama tidak ditimpa.
- `Pinjaman Lainnya`: hanya dicatat jenisnya.
- Kolom P (JENIS PINJAMAN) dan Q (TAGIHAN PINJAMAN, mis. `JANUARI 2027=33300`) mencatat apa yang
  **sudah** ditambahkan, sehingga Edit hanya menerapkan selisihnya, atau memindahkannya bila
  bulan/sumber dana berubah.

## Pengaman
- Sebelum transaksi ditulis, sel tujuan dipastikan ada: baris dicari dari nama POS, kolom dari
  label bulan REAL yang dicocokkan dengan baris 2 REKAP. Bila tidak pasti, simpan ditolak.
- Setelah ditulis, nilai sel diperiksa = nilai lama + tambahan. Bila tidak, isi lama dikembalikan
  dan pemilik diberi tahu.

## Alternatif yang ditolak
- **Rumus SUMIFS di sel REKAP**: menghitung ganda bila pemilik mengganti sel dengan angka tagihan
  sebenarnya, dan mengubah cara pemilik menulis sel itu.

## Konsekuensi
− Menghapus baris langsung di sheet TRANSAKSI tidak mengurangi tagihan. Sesuaikan REKAP manual.
− Belanja yang nominalnya sudah lebih dulu dianggarkan manual di bulan tagihan akan terhitung dua kali.
− Penggantian (ADR-0015) tidak mengurangi tagihan: Paylater tetap menagih nominal penuh.
− Baris `PINJAMAN LAIN` di blok INCOME REKAP tidak ikut diisi.
