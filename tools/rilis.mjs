// Rilis dari GitHub Actions ke Apps Script (ADR-0017): kirim isi proyek -> buat versi ->
// arahkan deployment web app YANG SUDAH ADA ke versi itu, sehingga URL /exec tetap.
//
// Log Actions repo ini PUBLIK: jangan pernah mencetak ID, URL /exec, token, atau isi jawaban
// web app. Aturan pemeriksaan & penggabungan berkas memakai 17_domain_sinkron.gs, sama
// dengan tombol Sinkronkan.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function muatDomain() {
  const ctx = vm.createContext({ Logger: { log() {} } });
  for (const f of fs.readdirSync(AKAR).filter((n) => n.endsWith('.gs')).sort()) {
    vm.runInContext(fs.readFileSync(path.join(AKAR, f), 'utf8'), ctx, { filename: f });
  }
  return ctx;
}

const urut = (o) => (o && typeof o === 'object' && !Array.isArray(o)
  ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, urut(o[k])])) : o);
// Google menulis ulang format appsscript.json, jadi berkas itu dibandingkan isinya.
const rapi = (f) => (f.name === 'appsscript' ? JSON.stringify(urut(JSON.parse(f.source || '{}')))
  : String(f.source || '').replace(/\r\n/g, '\n').trimEnd());
const bersih = (files) => (files || []).map((f) => ({ name: f.name, type: f.type, source: f.source || '' }));
const versiDari = (domain, files) => domain.cariVersiApp_((files.find((f) => f.name === '00_config') || {}).source);

/** Berkas repo yang isinya berbeda dari `files` (spasi di ujung diabaikan). */
function beda(files, repo) {
  const peta = new Map(files.map((f) => [f.name, rapi(f)]));
  return repo.filter((f) => peta.get(f.name) !== rapi(f)).map((f) => f.name);
}

function scopeBaru(files, repo) {
  const scope = (d) => JSON.parse((d.find((f) => f.name === 'appsscript') || {}).source || '{}').oauthScopes || [];
  const lama = new Set(scope(files));
  return scope(repo).filter((s) => !lama.has(s));
}

/** Urutan nomor VERSI_APP: 2026.12.28-a < 2026.12.28-b < 2026.12.29-a. */
export function versiMundur(baru, lama) {
  const k = (v) => /^(\d{4}\.\d{2}\.\d{2})-([a-z]+)$/.exec(v || '');
  const b = k(baru), l = k(lama);
  if (!b || !l) return false;
  if (b[1] !== l[1]) return b[1] < l[1];
  if (b[2].length !== l[2].length) return b[2].length < l[2].length;
  return b[2] < l[2];
}

/** Rahasia yang disalin dari panel JSON ikut membawa kutip, `\\/`, atau spasi: dibuang. */
export const bersihRahasia = (v) => String(v || '').replace(/\\\//g, '/').replace(/[\s"',]/g, '');

/** Jenis isi GOOGLE_REFRESH_TOKEN, TANPA membocorkan nilainya (log publik). */
export function jenisToken(t) {
  if (t.startsWith('ya29.')) return 'isinya Access token, bukan Refresh token';
  if (/^4(\/|%2F)/i.test(t)) return 'isinya Authorization code, bukan Refresh token';
  if (/\.apps\.googleusercontent\.com$/.test(t)) return 'isinya Client ID, bukan Refresh token';
  if (t.startsWith('GOCSPX-')) return 'isinya Client secret, bukan Refresh token';
  if (/^1%2F/i.test(t)) return 'isinya masih berkode URL (%2F)';
  if (!t.startsWith('1//')) return 'awalannya bukan 1//';
  return t.length < 60 ? 'awalannya benar tetapi terlalu pendek, mungkin terpotong' : 'bentuknya wajar';
}

export async function rilis({ env, fetch, log, tunda = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  for (const n of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'SCRIPT_ID']) {
    if (!String(env[n] || '').trim()) throw new Error(`Rahasia ${n} belum diisi di environment "Produksi1".`);
  }
  const rahasia = (n) => bersihRahasia(env[n]);

  for (const n of ['GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'SCRIPT_ID']) log('::add-mask::' + rahasia(n));

  const domain = muatDomain();
  const manifest = JSON.parse(fs.readFileSync(path.join(AKAR, 'sync-manifest.json'), 'utf8'));
  const repo = Array.from(domain.berkasDikelola_(manifest.berkas), (b) => ({
    name: b.nama, type: b.tipe, source: fs.readFileSync(path.join(AKAR, b.path), 'utf8') }));
  const galat = domain.periksaBerkasSinkron_(repo, manifest.versi);
  if (galat.length) throw new Error('Isi repo tidak lolos pemeriksaan:\n- ' + galat.join('\n- '));

  const tr = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: rahasia('GOOGLE_CLIENT_ID'), client_secret: rahasia('GOOGLE_CLIENT_SECRET'),
      refresh_token: rahasia('GOOGLE_REFRESH_TOKEN'), grant_type: 'refresh_token' })
  });
  const tok = await tr.json().catch(() => ({}));
  if (!tr.ok || !tok.access_token) {
    throw new Error(`Google menolak izin (${tok.error || 'HTTP ' + tr.status}: ${tok.error_description || '-'}). ` +
      `GOOGLE_REFRESH_TOKEN: ${jenisToken(rahasia('GOOGLE_REFRESH_TOKEN'))}. ` +
      `GOOGLE_CLIENT_ID: ${/^\d+-\w+\.apps\.googleusercontent\.com$/.test(rahasia('GOOGLE_CLIENT_ID')) ? 'bentuknya wajar' : 'bentuknya tidak wajar'}. ` +
      'Lihat runbook §1b.');
  }
  log('::add-mask::' + tok.access_token);

  const api = async (metode, sisa, badan) => {
    const r = await fetch(`https://script.googleapis.com/v1/projects/${rahasia('SCRIPT_ID')}${sisa}`, {
      method: metode,
      headers: { Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json' },
      body: badan ? JSON.stringify(badan) : undefined
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${metode} ${sisa.split(/[?/]/)[1]} gagal (HTTP ${r.status}): ${(j.error && j.error.message) || '-'}`);
    return j;
  };

  // Deployment yang dipakai: yang disebut DEPLOYMENT_ID, atau satu-satunya web app berversi.
  const daftar = [];
  let hal = '';
  do {
    const j = await api('GET', '/deployments?pageSize=50' + (hal ? '&pageToken=' + encodeURIComponent(hal) : ''));
    daftar.push(...(j.deployments || []));
    hal = j.nextPageToken || '';
  } while (hal);
  for (const d of daftar) log('::add-mask::' + d.deploymentId);
  const urlDari = (d) => ((d.entryPoints || []).find((e) => e.entryPointType === 'WEB_APP') || { webApp: {} }).webApp?.url;
  const berversi = daftar.filter((d) => d.deploymentConfig?.versionNumber && urlDari(d));
  const kandidat = rahasia('DEPLOYMENT_ID') ? berversi.filter((d) => d.deploymentId === rahasia('DEPLOYMENT_ID')) : berversi;
  if (kandidat.length !== 1) {
    throw new Error(`Ada ${kandidat.length} deployment web app yang cocok, seharusnya tepat 1. ` +
      'Isi rahasia DEPLOYMENT_ID dengan ID deployment yang dipakai di HP.');
  }
  const dep = kandidat[0];
  const versiLama = dep.deploymentConfig.versionNumber;
  const url = urlDari(dep);

  const aktif = bersih((await api('GET', '/content?versionNumber=' + versiLama)).files);
  const appAktif = versiDari(domain, aktif);
  if (!appAktif) throw new Error('SCRIPT_ID menunjuk proyek yang bukan Keuangan Harian (VERSI_APP tidak ada). Tidak ada yang diubah.');
  log(`Aktif sekarang: ${appAktif} (versi Apps Script ${versiLama}). Repo: ${manifest.versi}.`);
  if (!beda(aktif, repo).length) { log('Deployment sudah sama dengan repo, tidak ada yang diubah.'); return 'sama'; }
  if (versiMundur(manifest.versi, appAktif)) {
    throw new Error('Versi repo lebih tua dari yang aktif, rilis dihentikan. Untuk memulihkan kode lama, ' +
      'revert di Git lalu naikkan VERSI_APP.');
  }

  // Web app sehat = menjawab JSON pada ?api=summary (tanpa PIN jawabannya galat PIN, itu pun JSON).
  const sehat = async () => {
    for (let i = 0; i < 4; i++) {
      if (i) await tunda(5000 * i);
      try {
        const r = await fetch(url + '?api=summary', { redirect: 'follow' });
        const j = JSON.parse(await r.text());
        if (r.ok && j && typeof j === 'object') return true;
      } catch { /* halaman galat Google berbentuk HTML: dicoba lagi */ }
    }
    return false;
  };
  const sehatSebelum = await sehat();

  const kepala = bersih((await api('GET', '/content')).files);
  const berubah = beda(kepala, repo);
  // Izin baru harus disetujui pemilik di editor. Jalankan ulang setelah disetujui: isi proyek
  // sudah sama dengan repo, sehingga penjagaan ini tidak menahan lagi.
  const baru = scopeBaru(aktif, repo);
  if (berubah.length) {
    await api('PUT', '/content', { files: bersih(domain.gabungKonten_(kepala, repo).files) });
    log('Isi proyek diperbarui: ' + berubah.join(', '));
    if (baru.length) {
      throw new Error('Kode terkirim tetapi BELUM di-deploy karena ada izin Google baru: ' + baru.join(', ') +
        '. Pemilik perlu menjalankan satu fungsi di editor Apps Script dan menekan Allow, lalu ulangi job ini.');
    }
  }

  const v = await api('POST', '/versions', { description: `${manifest.versi} (GitHub ${String(env.GITHUB_SHA || '').slice(0, 7)})` });
  const arahkan = (nomor, ket) => api('PUT', '/deployments/' + dep.deploymentId, { deploymentConfig: {
    scriptId: rahasia('SCRIPT_ID'), versionNumber: nomor, manifestFileName: 'appsscript', description: ket } });
  await arahkan(v.versionNumber, manifest.versi);

  if (!(await sehat())) {
    if (!sehatSebelum) {
      throw new Error(`Versi ${v.versionNumber} terpasang, tetapi web app tidak menjawab, sama seperti sebelum rilis. Periksa manual.`);
    }
    await arahkan(versiLama, dep.deploymentConfig.description || appAktif);
    throw new Error(`Web app tidak menjawab setelah rilis. Deployment dikembalikan ke versi ${versiLama} (${appAktif}).`);
  }
  log(`SELESAI: ${manifest.versi} aktif (versi Apps Script ${v.versionNumber}), URL tetap, web app menjawab.`);
  return 'rilis';
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  rilis({ env: process.env, fetch, log: console.log }).catch((e) => {
    console.error('GAGAL: ' + e.message);
    process.exit(1);
  });
}
