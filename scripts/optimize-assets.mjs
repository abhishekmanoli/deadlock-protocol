#!/usr/bin/env node
/**
 * Local Asset Optimization Pipeline Helper (uses @gltf-transform/cli).
 *
 * Usage examples:
 *   node scripts/optimize-assets.mjs public/assets/environment/props/input.glb public/assets/environment/props/output.glb
 *   node scripts/optimize-assets.mjs input.glb output.glb --draco
 *   node scripts/optimize-assets.mjs input.glb output.glb --ktx2   (requires KTX-Software `toktx` installed locally)
 *   node scripts/optimize-assets.mjs input.glb output.glb --max-size=1024
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.length < 2) {
  console.log('Usage: node scripts/optimize-assets.mjs <input.glb> <output.glb> [--draco] [--ktx2] [--max-size=1024] [--lod]');
  process.exit(1);
}

const input = args[0];
const output = args[1];
const flags = new Set(args.slice(2));
const maxSizeArg = args.find((a) => a.startsWith('--max-size='));
const maxSize = maxSizeArg ? maxSizeArg.split('=')[1] : '1024';

if (!fs.existsSync(input)) {
  console.error(`Input file not found: ${input}`);
  process.exit(1);
}

const bin = path.resolve('node_modules/.bin/gltf-transform');
const run = (cmdArgs) => {
  console.log(`> gltf-transform ${cmdArgs.join(' ')}`);
  execFileSync(bin, cmdArgs, { stdio: 'inherit' });
};

const tmpA = `${output}.tmp-a.glb`;
const tmpB = `${output}.tmp-b.glb`;

try {
  // 1. Deduplicate, prune, weld & resize textures for 8 GB MacBook Air memory budget
  run(['resize', input, tmpA, '--width', maxSize, '--height', maxSize]);
  run(['dedup', tmpA, tmpB]);
  run(['prune', tmpB, tmpA]);

  if (flags.has('--lod')) {
    run(['simplify', tmpA, tmpB, '--ratio', '0.5', '--error', '0.01']);
    fs.renameSync(tmpB, tmpA);
  }

  // 2. Geometry compression (Meshopt default, or Draco when --draco is passed)
  if (flags.has('--draco')) {
    run(['draco', tmpA, tmpB]);
  } else {
    run(['meshopt', tmpA, tmpB]);
  }

  // 3. Optional KTX2 / Basis Universal texture compression (requires toktx on PATH)
  if (flags.has('--ktx2')) {
    run(['etc1s', tmpB, output, '--quality', '128']);
  } else {
    fs.renameSync(tmpB, output);
  }

  const inSize = (fs.statSync(input).size / 1024).toFixed(1);
  const outSize = (fs.statSync(output).size / 1024).toFixed(1);
  console.log(`Optimized: ${input} (${inSize} KB) -> ${output} (${outSize} KB)`);
} finally {
  if (fs.existsSync(tmpA)) fs.unlinkSync(tmpA);
  if (fs.existsSync(tmpB)) fs.unlinkSync(tmpB);
}
