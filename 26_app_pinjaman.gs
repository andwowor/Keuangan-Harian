/**
 * APPLICATION - Use case PINJAMAN: menambahkan transaksi pinjaman ke tagihan bulan berikutnya.
 *
 * Bagian dari Keuangan Harian - lihat docs/architecture/ (ADR-0016).
 */

/**
 * Pastikan semua sel tujuan ada & bisa ditambah SEBELUM transaksi ditulis, supaya transaksi
 * tidak tersimpan tanpa tagihannya. Melempar galat bila ada yang tidak bisa.
 */
function periksaLangkahTagihan_(langkah) {
  for (var i = 0; i < langkah.length; i++) {
    var sel = sheetsBacaSelRekap_(langkah[i].pos, langkah[i].label);               // adapter Sheets
    try { isiSelDitambah_(sel.nilai, sel.formula, langkah[i].delta); }             // aturan domain
    catch (e) {
      throw new Error('Budget "' + langkah[i].pos + '" ' + langkah[i].label + ' tidak bisa ditambah: ' + e.message + '.');
    }
  }
}

/**
 * Jalankan langkah tagihan dan catat hasilnya di baris transaksi. Kegagalan TIDAK dilempar
 * (transaksinya sudah tersimpan) melainkan dikembalikan sebagai { error }.
 * Mengembalikan null bila tidak ada yang berubah.
 */
function terapkanTagihan_(row, jenis, lama, langkah) {
  var tercatat = lama, ubah = [];
  try {
    for (var i = 0; i < langkah.length; i++) {
      var l = langkah[i];
      var sel = sheetsBacaSelRekap_(l.pos, l.label);
      sheetsTulisSelRekap_(sel, isiSelDitambah_(sel.nilai, sel.formula, l.delta), l.delta);
      tercatat = l.sesudah;
      ubah.push({ pos: l.pos, label: l.label, delta: l.delta });
    }
    sheetsTulisPinjaman_(row, jenis, tulisTagihan_(tercatat));
  } catch (e) {
    try { sheetsTulisPinjaman_(row, jenis, tulisTagihan_(tercatat)); } catch (e2) {}
    return { error: String(e && e.message || e), ubah: ubah };
  }
  return ubah.length ? { ubah: ubah } : null;
}
