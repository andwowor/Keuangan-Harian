/**
 * ADAPTER OUTBOUND - Script Properties (PIN & setelan rahasia) + CacheService.
 *
 * Bagian dari Keuangan Harian - lihat docs/architecture/.
 */

/** Cek PIN untuk gate UI. True bila cocok ATAU bila APP_PIN belum diset (tanpa gate). */
function checkPin(pin) {
  var p = PropertiesService.getScriptProperties().getProperty('APP_PIN');
  if (!p) return true;
  return String(pin) === String(p);
}

/** Lempar error bila PIN tidak valid (dipakai pada fungsi mahal/menulis). */
function verifyPin_(pin) {
  var p = PropertiesService.getScriptProperties().getProperty('APP_PIN');
  if (p && String(pin) !== String(p)) throw new Error('PIN salah / akses ditolak.');
}

// ====================== KUNCI UPLOAD CEPAT (ADR-0018) ======================
// Kunci acak yang HANYA berlaku untuk menambah gambar ke Simpanan lewat doPost.

/** Kunci upload yang berlaku; dibuat bila belum ada. Butuh PIN. */
function ambilKunciUpload(pin) {
  verifyPin_(pin);
  var props = PropertiesService.getScriptProperties();
  var k = props.getProperty('UPLOAD_KEY');
  if (!k) {
    k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props.setProperty('UPLOAD_KEY', k);
  }
  return k;
}

/** Cabut kunci: upload cepat di semua HP berhenti sampai diaktifkan lagi. Butuh PIN. */
function cabutKunciUpload(pin) {
  verifyPin_(pin);
  propHapus_('UPLOAD_KEY');
  return true;
}

/** Lempar error bila kunci upload tidak berlaku. Tanpa kunci tersimpan, semuanya ditolak. */
function verifyKunciUpload_(kunci) {
  var k = PropertiesService.getScriptProperties().getProperty('UPLOAD_KEY');
  if (!kunciCocok_(kunci, k)) throw new Error('KUNCI_DITOLAK');
}

// ====================== PENYIMPANAN JSON (Script Properties) ======================
// Dibungkus di sini supaya application tidak memanggil PropertiesService langsung
// (aturan dependensi Sec. 5.1: vendor hanya di adapter). Dipakai untuk hasil yang harus
// bertahan lebih lama daripada cache, mis. analisa biaya harian.

/** Ambil objek JSON dari Script Property; null bila kosong atau isinya rusak. */
function propAmbilJson_(kunci) {
  try {
    var v = PropertiesService.getScriptProperties().getProperty(kunci);
    return v ? JSON.parse(v) : null;
  } catch (e) { return null; }
}

/** Simpan objek sebagai JSON ke Script Property. */
function propSimpanJson_(kunci, nilai) {
  PropertiesService.getScriptProperties().setProperty(kunci, JSON.stringify(nilai));
}

/** Hapus satu Script Property. */
function propHapus_(kunci) {
  try { PropertiesService.getScriptProperties().deleteProperty(kunci); } catch (e) {}
}

// ====================== CACHE SEMENTARA (CacheService) ======================

/** Ambil objek dari cache; null bila tidak ada atau isinya rusak. */
function cacheAmbil_(kunci) {
  try {
    var v = CacheService.getScriptCache().get(kunci);
    return v ? JSON.parse(v) : null;
  } catch (e) { return null; }
}

/**
 * Simpan objek ke cache. Entri di atas ~95 KB dilewati (batas CacheService 100 KB per
 * entri): lebih baik dihitung ulang daripada gagal. Gagal menyimpan tidak boleh
 * menggagalkan use case.
 */
function cacheSimpan_(kunci, nilai, detik) {
  try {
    var teks = JSON.stringify(nilai);
    if (teks.length > 95000) return false;
    CacheService.getScriptCache().put(kunci, teks, detik);
    return true;
  } catch (e) { return false; }
}

/** Hapus satu entri cache. */
function cacheHapus_(kunci) {
  try { CacheService.getScriptCache().remove(kunci); } catch (e) {}
}
