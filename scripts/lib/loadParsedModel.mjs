// Loads the app's own KataGo .bin parser (src/engine/katago/loadModelV8.ts) in Node.
// The parser is pure TS with no tf/DOM imports, so esbuild can bundle it standalone.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { bundleEsm } from './bundleEsm.mjs';

let parsedModelModule = null;

async function getParserModule() {
  if (!parsedModelModule) {
    parsedModelModule = await bundleEsm('src/engine/katago/loadModelV8.ts');
  }
  return parsedModelModule;
}

export function readModelBytes(path) {
  const raw = readFileSync(path);
  // .bin.gz or plain .bin
  if (path.endsWith('.gz')) {
    return new Uint8Array(gunzipSync(raw));
  }
  return new Uint8Array(raw);
}

export async function parseKataGoModelFile(path) {
  const mod = await getParserModule();
  const data = readModelBytes(path);
  return mod.parseKataGoModelV8(data);
}
