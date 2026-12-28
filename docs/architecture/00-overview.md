# 00 — Ikhtisar & Konteks Arsitektur

**Sistem:** Keuangan Harian — dashboard pencatatan biaya pribadi dari screenshot/bukti transfer.
**Standar acuan:** *Standar Arsitektur Perangkat Lunak v1.0 (Andre S. Wowor)* · ISO/IEC/IEEE 42010:2022.
**Gaya arsitektur:** Modular Monolith = **Layered + Ports & Adapters + Event-driven** pada batas otomasi (§3).

## Stakeholder & Concern (ISO 42010)

| Stakeholder | Concern utama |
|---|---|
| Pemilik (pengguna tunggal) | Input biaya cepat & minim koreksi; data akurat; bisa dipakai dari HP |
| Pemilik (sebagai pengembang) | *Modifiability* — aturan rekening/POS/bulan sering berubah |
| Akuntan / pembukuan | Konsistensi TRANSAKSI ↔ CASHFLOW (Setoran Owner) |
| Google (platform) | Batas kuota Apps Script, izin OAuth |
| Anthropic (penyedia AI) | Batas ukuran gambar & kuota API |

## Batas sistem

```
[HP/PWA] ─▶ Web App (Apps Script)
                 ├─▶ Google Sheets  : ANALISA KEUANGAN (TRANSAKSI, REAL, REKAP, AI_MEMORY)
                 ├─▶ Google Sheets  : CASHFLOW & BIAYA <bulan berjalan>
                 ├─▶ Google Drive   : folder penyimpanan bukti (inbox)
                 ├─▶ Claude API     : pembacaan gambar (vision, structured output)
                 └─▶ Frankfurter/ECB: kurs mata uang asing
```

## Keputusan yang dianggap paling volatil (Parnas 1972)

Tiap keputusan di bawah **disembunyikan di balik satu modul dengan antarmuka stabil**:

| Keputusan volatil | Modul penyembunyi |
|---|---|
| Daftar rekening/kartu → SUMBER DANA | `10_domain_rekening.gs` |
| Aturan baris & nilai NOMINAL/TANGGAL | `11_domain_transaksi.gs` |
| Daftar penerima tetap → POS BIAYA | `14_domain_pos.gs` |
| Rentang baris & baris ringkasan menu Budget | `15_domain_budget.gs` |
| Arti angka REAL (sisa) vs REKAP (budget) | `15_domain_budget.gs` — [ADR-0010](adr/ADR-0010-sumber-angka-budget-rekap-vs-real.md) |
| Rentang pantau & ambang peringatan saldo minus | `15_domain_budget.gs` |
| Kapan saldo dianggap di bawah CASH BUFFER (peringatan kuning) | `15_domain_budget.gs` |
| Kapan biaya disebut berlebihan / terlewat dianggarkan | `16_domain_review.gs` — [ADR-0011](adr/ADR-0011-review-biaya-angka-deterministik.md) |
| Syarat minimal sebelum kode dari internet boleh menimpa proyek | `17_domain_sinkron.gs` — [ADR-0012](adr/ADR-0012-sinkron-kode-tarik-dari-github.md) |
| Bukti & bobot rekomendasi KATEGORI BIAYA | `18_domain_kategori.gs` — [ADR-0014](adr/ADR-0014-rekomendasi-kategori-biaya-dari-history.md); daftar pilihan dari dropdown kolom K |
| Cara penggantian mengurangi NOMINAL & kapan ditolak | `19_domain_penggantian.gs` — [ADR-0015](adr/ADR-0015-penggantian-transaksi.md); data di kolom L–O sheet TRANSAKSI |
| Jenis pinjaman mana yang menambah tagihan, bulan & isi selnya | `19b_domain_pinjaman.gs` — [ADR-0016](adr/ADR-0016-pinjaman-menambah-tagihan.md); data di kolom P–Q sheet TRANSAKSI |
| Aturan baris Setoran Owner | `12_domain_cashflow.gs` |
| Status baca-otomatis bukti | `13_domain_inbox.gs` |
| Spreadsheet CASHFLOW mana yang ditulisi | `12_domain_cashflow.gs` (`pilihCashflow_`) — dari tanggal transaksi, [ADR-0013](adr/ADR-0013-cashflow-dipilih-dari-tanggal-transaksi.md); `CASHFLOW_URL` tinggal cadangan bulan berjalan |
| Struktur sheet & lokasi kolom | `40_adapter_sheets.gs` |
| Penyedia AI & format promptnya | `42_adapter_claude.gs` |
| Penyedia kurs | `43_adapter_kurs.gs` |

## Peta dokumen

- `01-quality-attributes.md` — QAS enam-bagian (spesifikasi arsitektur sebenarnya)
- `02-views/` — logical, deployment, process (Kruchten 4+1)
- `03-evaluation.md` — trade-off, sensitivity point, risiko, utang teknis (ATAM ringan)
- `adr/` — catatan keputusan arsitektur (format Nygard)
