/**
 * DOMAIN - PINJAMAN: jenis pinjaman pada SUMBER DANA "PINJAMAN LAIN" dan tagihannya.
 * MURNI: dilarang memanggil API Google apa pun.
 *
 * Keputusan yang disembunyikan modul ini (Parnas):
 *   - jenis pinjaman mana yang punya tagihan, dan masuk ke POS BIAYA apa,
 *   - tagihan jatuh di bulan mana (bulan sesudah TANGGAL transaksi),
 *   - bagaimana nominal ditambahkan ke isi sel budget tanpa menghapus isi lamanya,
 *   - bagaimana tagihan yang sudah tercatat dibaca kembali saat transaksi diedit.
 *
 * Bagian dari Keuangan Harian - lihat docs/architecture/ (ADR-0016).
 */

/** Jenis pinjaman baku dari nama; null bila tidak dikenal. */
function cariJenisPinjaman_(nama) {
  var n = String(nama == null ? '' : nama).trim().toUpperCase();
  for (var i = 0; i < JENIS_PINJAMAN.length; i++) {
    if (JENIS_PINJAMAN[i].nama.toUpperCase() === n) return JENIS_PINJAMAN[i];
  }
  return null;
}

/**
 * Nilai kolom JENIS PINJAMAN: hanya terisi bila SUMBER DANA = PINJAMAN LAIN, dan saat itu
 * WAJIB. `bolehKosong` hanya untuk mengedit transaksi lama yang memang belum punya jenis.
 */
function jenisPinjamanTransaksi_(sumberDana, jenis, bolehKosong) {
  if (sumberDana !== SUMBER_DANA_PINJAMAN) return '';
  if (!String(jenis || '').trim()) {
    if (bolehKosong) return '';
    throw new Error('PINJAMAN LAIN: pilih dulu jenis pinjamannya.');
  }
  var j = cariJenisPinjaman_(jenis);
  if (!j) throw new Error('Jenis pinjaman tidak dikenal: ' + jenis);
  return j.nama;
}

/**
 * Tagihan akibat satu transaksi: { pos, label:'JANUARI 2027', nominal }; null bila jenisnya
 * tidak punya tagihan otomatis. Bulan dihitung dari TANGGAL transaksi (yyyy-MM-dd).
 */
function tagihanPinjaman_(jenis, tanggalIso, nominal) {
  var j = cariJenisPinjaman_(jenis);
  if (!j || !j.posTagihan) return null;
  var m = /^(\d{4})-(\d{2})/.exec(String(tanggalIso || ''));
  var b = m ? bulanBerikut_(BULAN_UPPER[Number(m[2]) - 1], m[1]) : null;
  if (!b) throw new Error('TANGGAL tidak sah, bulan tagihan tidak bisa ditentukan.');
  return { pos: j.posTagihan, label: b.bulan + ' ' + b.tahun, nominal: Math.round(Number(nominal) || 0) };
}

/** Tagihan -> isi kolom TAGIHAN PINJAMAN: "JANUARI 2027=33300" ('' bila tidak ada). */
function tulisTagihan_(t) { return t ? t.label + '=' + t.nominal : ''; }

/** Isi kolom JENIS & TAGIHAN PINJAMAN -> tagihan yang SUDAH ditambahkan ke budget; null bila tidak ada. */
function bacaTagihan_(jenis, teks) {
  var j = cariJenisPinjaman_(jenis);
  var m = /^\s*([A-Z]+ \d{4})\s*=\s*(\d+)\s*$/.exec(String(teks || ''));
  if (!j || !j.posTagihan || !m) return null;
  return { pos: j.posTagihan, label: m[1], nominal: Number(m[2]) };
}

/**
 * Langkah mengubah budget dari tagihan `lama` ke `baru` (masing-masing boleh null):
 * [{ pos, label, delta, sesudah }]. `sesudah` = tagihan yang tercatat setelah langkah itu
 * berhasil, sehingga kegagalan di tengah tetap meninggalkan catatan yang benar.
 */
function langkahTagihan_(lama, baru) {
  if (lama && baru && lama.pos === baru.pos && lama.label === baru.label) {
    return lama.nominal === baru.nominal ? []
      : [{ pos: baru.pos, label: baru.label, delta: baru.nominal - lama.nominal, sesudah: baru }];
  }
  var out = [];
  if (lama) out.push({ pos: lama.pos, label: lama.label, delta: -lama.nominal, sesudah: null });
  if (baru) out.push({ pos: baru.pos, label: baru.label, delta: baru.nominal, sesudah: baru });
  return out;
}

/**
 * Isi baru sebuah sel budget setelah ditambah `delta`, dengan gaya yang dipakai pemilik:
 * 339550 -> "=339550+33300"; "=339550+33300" -> "=339550+33300+50000"; kosong -> "=33300".
 * Pengurangan membuang suku yang sama bila ada di ujung, supaya sel kembali seperti semula.
 */
function isiSelDitambah_(nilai, formula, delta) {
  var kosong = nilai === '' || nilai == null;
  if (!kosong && (typeof nilai !== 'number' || !isFinite(nilai))) {
    throw new Error('isinya bukan angka ("' + nilai + '")');
  }
  var dasar = formula ? String(formula) : (kosong ? '' : '=' + String(nilai).replace('.', ','));
  if (!delta) return dasar;
  var besar = String(Math.abs(delta));
  if (!dasar) return '=' + (delta < 0 ? '-' : '') + besar;
  if (delta < 0) {
    if (dasar === '=' + besar) return '';
    var suku = '+' + besar;
    if (dasar.slice(-suku.length) === suku) return dasar.slice(0, -suku.length);
  }
  return dasar + (delta < 0 ? '-' : '+') + besar;
}
