// Uji alur rilis terhadap tiruan Google (tanpa jaringan): node --test tools/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rilis, versiMundur, bersihRahasia, jenisToken } from './rilis.mjs';

const ENV = { GOOGLE_CLIENT_ID: 'c', GOOGLE_CLIENT_SECRET: 's', GOOGLE_REFRESH_TOKEN: 'r', SCRIPT_ID: 'SCRIPTX', GITHUB_SHA: 'abcdef123' };
const m = JSON.parse(fs.readFileSync(new URL('../sync-manifest.json', import.meta.url)));
const REPO = m.berkas.map((n) => ({ name: n.replace(/\.(gs|html|json)$/, ''),
  type: n.endsWith('.gs') ? 'SERVER_JS' : n.endsWith('.html') ? 'HTML' : 'JSON',
  source: fs.readFileSync(new URL('../' + n, import.meta.url), 'utf8') }));
const LAMA = REPO.map((f) => f.name === '00_config'
  ? { ...f, source: f.source.replace(m.versi, '2020.01.01-a') } : { ...f });
const web = (id, v) => ({ deploymentId: id, deploymentConfig: { versionNumber: v, description: 'lama' },
  entryPoints: [{ entryPointType: 'WEB_APP', webApp: { url: 'https://exec/' + id } }] });

function google({ versi = { 5: LAMA }, kepala = LAMA, deps, sehat = () => true, token } = {}) {
  const g = { versi: { ...versi }, kepala, tulis: [],
    deps: deps || [web('HIDUP', 5), { deploymentId: 'HEAD', deploymentConfig: {}, entryPoints: [] }] };
  g.fetch = async (url, o = {}) => {
    const j = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
    if (url.includes('oauth2')) return token || j({ access_token: 'TOKEN' });
    if (url.startsWith('https://exec/')) {
      return sehat(g.deps[0].deploymentConfig.versionNumber) ? j({ error: 'PIN' }) : new Response('<html>Error');
    }
    const p = url.split('/projects/SCRIPTX')[1], b = o.body && JSON.parse(o.body);
    if (o.method !== 'GET') g.tulis.push(o.method + ' ' + p);
    if (p.startsWith('/deployments?')) return j({ deployments: g.deps });
    if (p.startsWith('/content?')) return j({ files: g.versi[p.split('=')[1]] });
    if (p === '/content' && o.method === 'GET') return j({ files: g.kepala });
    if (p === '/content') { g.kepala = b.files; return j({}); }
    if (p === '/versions') { g.versi[6] = g.kepala; return j({ versionNumber: 6 }); }
    if (p.startsWith('/deployments/')) {
      g.deps.find((d) => p.endsWith(d.deploymentId)).deploymentConfig = b.deploymentConfig; return j({});
    }
    throw new Error('tak terduga: ' + url);
  };
  g.log = [];
  g.jalan = (env = ENV) => rilis({ env, fetch: g.fetch, log: (s) => g.log.push(s), tunda: async () => {} });
  return g;
}

test('rilis memperbarui deployment yang sama dan mempertahankan berkas pemilik', async () => {
  const milik = { name: 'catatan', type: 'SERVER_JS', source: '// milik pemilik' };
  const g = google({ kepala: [...LAMA, milik] });
  assert.equal(await g.jalan(), 'rilis');
  assert.deepEqual(g.tulis, ['PUT /content', 'POST /versions', 'PUT /deployments/HIDUP']);
  assert.equal(g.deps[0].deploymentConfig.versionNumber, 6);
  assert.ok(g.kepala.some((f) => f.name === 'catatan'));
  const terbuka = g.log.filter((s) => !s.startsWith('::add-mask::')).join('\n');
  assert.doesNotMatch(terbuka, /TOKEN|SCRIPTX|HIDUP|https:\/\/exec/);
});

test('sudah sama, walau Google menulis ulang format appsscript.json: tidak menulis apa pun', async () => {
  const sama = REPO.map((f) => {
    if (f.name !== 'appsscript') return f;
    return { ...f, source: JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(f.source)).reverse())) };
  });
  const g = google({ versi: { 5: sama }, kepala: sama });
  assert.equal(await g.jalan(), 'sama');
  assert.deepEqual(g.tulis, []);
});

test('sudah disinkron manual tapi belum di-deploy: hanya versi + deployment', async () => {
  const g = google({ kepala: REPO });
  await g.jalan();
  assert.deepEqual(g.tulis, ['POST /versions', 'PUT /deployments/HIDUP']);
});

test('web app rusak setelah rilis: kembali ke versi sebelumnya', async () => {
  const g = google({ sehat: (v) => v === 5 });
  await assert.rejects(g.jalan(), /dikembalikan ke versi 5/);
  assert.equal(g.deps[0].deploymentConfig.versionNumber, 5);
});

test('izin baru: kode terkirim, deploy ditahan, lalu lolos saat diulang', async () => {
  const kurang = LAMA.map((f) => {
    if (f.name !== 'appsscript') return f;
    const a = JSON.parse(f.source); a.oauthScopes.pop();
    return { ...f, source: JSON.stringify(a) };
  });
  const g = google({ versi: { 5: kurang }, kepala: kurang });
  await assert.rejects(g.jalan(), /izin Google baru/);
  assert.deepEqual(g.tulis, ['PUT /content']);
  assert.equal(await g.jalan(), 'rilis');
});

test('versi lebih tua ditolak sebelum menulis', async () => {
  const depan = REPO.map((f) => f.name === '00_config' ? { ...f, source: f.source.replace(m.versi, '2999.01.01-a') } : f);
  const g = google({ versi: { 5: depan }, kepala: depan });
  await assert.rejects(g.jalan(), /lebih tua/);
  assert.deepEqual(g.tulis, []);
  assert.ok(versiMundur('2026.12.28-a', '2026.12.28-b'));
  assert.ok(!versiMundur('2026.12.29-a', '2026.12.28-b'));
});

test('dua web app: berhenti kecuali DEPLOYMENT_ID diisi', async () => {
  const deps = () => [web('HIDUP', 5), web('LAIN', 5)];
  const g = google({ deps: deps() });
  await assert.rejects(g.jalan(), /Ada 2 deployment/);
  assert.deepEqual(g.tulis, []);
  const h = google({ deps: deps() });
  await h.jalan({ ...ENV, DEPLOYMENT_ID: 'HIDUP' });
  assert.equal(h.deps[1].deploymentConfig.versionNumber, 5);
});

test('rahasia kosong dan izin dicabut memberi pesan jelas', async () => {
  await assert.rejects(google().jalan({}), /GOOGLE_CLIENT_ID belum diisi/);
  const token = new Response('{"error":"invalid_grant"}', { status: 400 });
  await assert.rejects(google({ token }).jalan(), /runbook/);
});

test('SCRIPT_ID proyek lain: tidak menulis apa pun', async () => {
  const lain = [{ name: 'Code', type: 'SERVER_JS', source: 'function doGet() {}' }];
  const g = google({ versi: { 5: lain }, kepala: lain });
  await assert.rejects(g.jalan(), /bukan Keuangan Harian/);
  assert.deepEqual(g.tulis, []);
});

test('rahasia salah salin dibersihkan atau dikenali tanpa membocorkan nilainya', async () => {
  assert.equal(bersihRahasia(' "1\\/\\/0abc",\n'), '1//0abc');
  assert.match(jenisToken('ya29.x'), /Access token/);
  assert.match(jenisToken('4/0x'), /Authorization code/);
  assert.match(jenisToken('1//0abc'), /terlalu pendek/);
  assert.equal(jenisToken('1//0' + 'a'.repeat(90)), 'bentuknya wajar');
  const token = new Response('{"error":"invalid_grant","error_description":"Bad Request"}', { status: 400 });
  await assert.rejects(google({ token }).jalan({ ...ENV, GOOGLE_REFRESH_TOKEN: 'ya29.RAHASIA' }),
    (e) => /Bad Request.*Access token/.test(e.message) && !/RAHASIA/.test(e.message));
});
