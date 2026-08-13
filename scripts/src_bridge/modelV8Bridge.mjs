// Bundles src/engine/katago/modelV8.ts (which imports @tensorflow/tfjs) so the
// verification script can build the reference KataGoModelV8Tf in Node.
import { bundleEsm } from '../lib/bundleEsm.mjs';

let cache = null;

async function getModelModule() {
  if (!cache) {
    cache = await bundleEsm('src/engine/katago/modelV8.ts', ['@tensorflow/tfjs']);
  }
  return cache;
}

export async function createKataGoModelV8Tf(parsed) {
  const mod = await getModelModule();
  return new mod.KataGoModelV8Tf(parsed);
}
