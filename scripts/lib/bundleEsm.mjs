// Bundles a TS entry for Node and imports it from a temp file (data: URLs cannot
// resolve bare package specifiers like '@tensorflow/tfjs', so we write to disk).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const genDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'tmp', 'gen');
let seq = 0;

export async function bundleEsm(entry, externals = []) {
  const result = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: 'node',
    format: 'esm',
    external: externals,
    write: false,
    logLevel: 'silent',
  });
  mkdirSync(genDir, { recursive: true });
  const outFile = join(genDir, `bundle-${process.pid}-${seq++}.mjs`);
  writeFileSync(outFile, result.outputFiles[0].text);
  return import(pathToFileURL(outFile).href + `?t=${Date.now()}`);
}
