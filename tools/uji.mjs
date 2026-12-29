// Menjalankan test domain (99_tests.gs) di Node, tanpa menyentuh Google. Keluar 1 bila ada yang gagal.
import { muatDomain } from './rilis.mjs';

const hasil = String(muatDomain().jalankanSemuaTest());
console.log(hasil);
if (!hasil.startsWith('LULUS')) process.exit(1);
