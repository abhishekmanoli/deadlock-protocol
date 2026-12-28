#!/usr/bin/env node
/**
 * Downloads a small, curated, CC0-licensed starter asset pack from Poly Haven's public API.
 * Strictly validates HTTP status, content-type (never saves HTML error pages), and magic bytes.
 *
 * MacBook Air (8 GB RAM) friendly: downloads 1K resolution HDRIs, PBR textures, and prop models.
 */

import fs from 'node:fs';
import path from 'node:path';

const USER_AGENT = 'DEADLOCK-PROTOCOL-AssetSetup/1.0';
const BASE_API = 'https://api.polyhaven.com/files';

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('json')) throw new Error(`Expected JSON, got ${ct} from ${url}`);
  return res.json();
}

function checkMagicBytes(buf, ext) {
  if (buf.length < 32) return { ok: false, reason: `File too small (${buf.length} bytes)` };
  const headText = buf.subarray(0, 64).toString('utf8').toLowerCase();
  if (headText.includes('<!doctype') || headText.includes('<html')) {
    return { ok: false, reason: 'HTML error page detected' };
  }
  if (ext === '.hdr') {
    const ok = headText.startsWith('#?radiance') || headText.startsWith('#?rgbe');
    return { ok, reason: ok ? 'Valid RADIANCE HDR' : 'Missing #?RADIANCE header' };
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    const ok = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    return { ok, reason: ok ? 'Valid JPEG' : 'Invalid JPEG magic bytes' };
  }
  if (ext === '.png') {
    const ok = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    return { ok, reason: ok ? 'Valid PNG' : 'Invalid PNG magic bytes' };
  }
  if (ext === '.glb') {
    const ok = buf.subarray(0, 4).toString('ascii') === 'glTF';
    return { ok, reason: ok ? 'Valid GLB binary' : 'Invalid glTF magic bytes' };
  }
  if (ext === '.gltf') {
    try {
      const json = JSON.parse(buf.toString('utf8'));
      const ok = Boolean(json.asset && json.asset.version);
      return { ok, reason: ok ? 'Valid GLTF JSON' : 'Missing glTF asset.version' };
    } catch {
      return { ok: false, reason: 'Malformed JSON in GLTF' };
    }
  }
  return { ok: true, reason: 'Downloaded' };
}

async function downloadFile(url, destPath) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) throw new Error(`Refusing HTML response from ${url}`);

  const arr = await res.arrayBuffer();
  const buf = Buffer.from(arr);
  const ext = path.extname(destPath).toLowerCase();
  const check = checkMagicBytes(buf, ext);
  if (!check.ok) throw new Error(`Integrity check failed for ${destPath}: ${check.reason}`);

  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, buf);
  return { path: destPath, bytes: buf.length, url, check: check.reason };
}

async function downloadHdri(id, destDir) {
  const meta = await fetchJson(`${BASE_API}/${id}`);
  const entry = meta?.hdri?.['1k']?.hdr;
  if (!entry?.url) throw new Error(`No 1k HDR found for ${id}`);
  return downloadFile(entry.url, path.join(destDir, `${id}_1k.hdr`));
}

async function downloadTextureSet(id, destDir) {
  const meta = await fetchJson(`${BASE_API}/${id}`);
  const results = [];
  const maps = [
    { key: 'Diffuse', suffix: 'diff' },
    { key: 'nor_gl', suffix: 'nor_gl' },
    { key: 'Rough', suffix: 'rough' },
    { key: 'arm', suffix: 'arm' },
    { key: 'Metal', suffix: 'metal' },
  ];
  for (const m of maps) {
    const candidate = meta?.[m.key]?.['1k'];
    const fmt = candidate?.jpg || candidate?.png;
    if (!fmt?.url) continue;
    const ext = candidate?.jpg ? '.jpg' : '.png';
    const dest = path.join(destDir, `${id}_${m.suffix}_1k${ext}`);
    results.push(await downloadFile(fmt.url, dest));
  }
  if (results.length === 0) throw new Error(`No 1k PBR maps found for ${id}`);
  return results;
}

async function downloadModel(id, destDir) {
  const meta = await fetchJson(`${BASE_API}/${id}`);
  const gltfEntry = meta?.gltf?.['1k']?.gltf;
  if (!gltfEntry?.url) throw new Error(`No 1k GLTF found for ${id}`);

  const results = [];
  const modelDest = path.join(destDir, `${id}_1k.gltf`);
  results.push(await downloadFile(gltfEntry.url, modelDest));

  // Download referenced .bin & texture files preserving relative paths from include map
  if (gltfEntry.include && typeof gltfEntry.include === 'object') {
    for (const [relPath, incInfo] of Object.entries(gltfEntry.include)) {
      if (!incInfo?.url) continue;
      // Only include safe relative paths inside destDir
      const normalized = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
      const incDest = path.join(destDir, normalized);
      results.push(await downloadFile(incInfo.url, incDest));
    }
  }
  return results;
}

const report = [];

const tasks = [
  { label: 'HDRI: machine_shop_02', run: () => downloadHdri('machine_shop_02', 'public/assets/hdr') },
  { label: 'HDRI: peppermint_powerplant', run: () => downloadHdri('peppermint_powerplant', 'public/assets/hdr') },
  { label: 'Material: concrete_floor_worn_001', run: () => downloadTextureSet('concrete_floor_worn_001', 'public/assets/materials/concrete') },
  { label: 'Material: concrete_floor_damaged_01', run: () => downloadTextureSet('concrete_floor_damaged_01', 'public/assets/materials/floors') },
  { label: 'Material: metal_plate', run: () => downloadTextureSet('metal_plate', 'public/assets/materials/metal') },
  { label: 'Model: modular_airduct_rectangular_01', run: () => downloadModel('modular_airduct_rectangular_01', 'public/assets/environment/industrial/modular_airduct_rectangular_01') },
  { label: 'Model: portable_generator', run: () => downloadModel('portable_generator', 'public/assets/environment/props/portable_generator') },
];

for (const task of tasks) {
  try {
    const res = await task.run();
    const list = Array.isArray(res) ? res : [res];
    const totalKb = (list.reduce((s, r) => s + r.bytes, 0) / 1024).toFixed(1);
    console.log(`OK  ${task.label} (${list.length} file(s), ${totalKb} KB)`);
    report.push({ label: task.label, ok: true, files: list });
  } catch (err) {
    console.warn(`ERR ${task.label}: ${err.message}`);
    report.push({ label: task.label, ok: false, error: err.message });
  }
}

fs.writeFileSync('scripts/starter-assets-report.json', JSON.stringify(report, null, 2));
const failed = report.filter((r) => !r.ok).length;
if (failed > 0) {
  console.log(`\nCompleted with ${failed} failed asset(s). See scripts/starter-assets-report.json`);
} else {
  console.log('\nAll starter CC0 assets downloaded and verified cleanly!');
}
