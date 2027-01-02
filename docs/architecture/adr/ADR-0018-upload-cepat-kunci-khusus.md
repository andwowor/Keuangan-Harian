# ADR-0018: Upload cepat dari widget memakai kunci khusus, bukan PIN
Tanggal   : 2027-01-02
Status    : Accepted

## Konteks
Widget "Upload simpanan" diminta langsung memunculkan pilihan foto/file. Browser hanya membuka
pemilih berkas setelah ketukan di halaman, dan aplikasi meminta PIN di setiap pembukaan.

## Keputusan
- Halaman pembungkus (`docs/index.html`) menampilkan layar Photos / File / Kamera sendiri dan
  mengirim gambar ke `doPost`.
- `doPost` menerima **kunci acak khusus upload** (`UPLOAD_KEY` di Script Properties), bukan PIN.
  Kunci dibuat setelah PIN benar, lewat tombol **Aktifkan** di menu Simpanan, lalu dititipkan
  ke penyimpanan browser HP itu dengan `postMessage` yang asalnya diperiksa di kedua sisi.
- Kunci hanya bisa menambah gambar. Jawaban server hanya status, tanpa nama atau isi bukti.

- Browser widget yang belum menyimpan URL dihubungkan lewat tautan `#u=...&k=...` dari aplikasi.
  Bagian `#` tidak dikirim ke server dan langsung dihapus dari alamat; URL yang sudah tersimpan
  tidak pernah ditimpa tautan. Tautan berisi kunci upload, jadi diperlakukan rahasia.
- Tautan itu ditempel di layar URL, bukan diketuk dari aplikasi: Android membuka tautan dalam
  cakupan PWA di PWA itu sendiri, sehingga tidak pernah sampai ke browser widget.
- Setelah terkirim hanya muncul pemberitahuan berhasil; ketukan padanya memanggil `window.close()`.
  Bila browser menolak, halaman memberi tahu bahwa tab boleh ditutup.

## Konsekuensi
+ Widget -> 1 ketukan -> pemilih berkas, tanpa menunggu Apps Script dan tanpa PIN.
- Pemegang HP (atau kunci) bisa menambah gambar ke folder Simpanan. **Cabut** membatalkan kunci
  di semua HP; membaca, mengubah, dan menghapus data tetap butuh PIN.
