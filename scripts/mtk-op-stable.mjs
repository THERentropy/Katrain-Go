// scripts/mtk-op-stable.mjs
// 测稳态 eval 耗时：loadModel 后连续 evalBatch N 次
import { connectCdp } from './lib/cdp.mjs';

const PORT = Number(process.argv[2] || 9222);
const asset = process.argv[3] || 'public/models/kata1-b18c384nbt-s9996604416-d4316597426.tflite';
const N = Number(process.argv[4] || 6);
const useNnApi = process.argv[5] !== 'cpu';
const BATCH = Number(process.argv[6] || 1);

const { evl } = await connectCdp(PORT, '127.0.0.1');
const PLUGIN = 'window.Capacitor.Plugins.KataGoNpu';

const b64 = (arr) => {
  const b = new Uint8Array(arr.buffer);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const spatial = new Float32Array(BATCH * 19 * 19 * 22);
const global = new Float32Array(BATCH * 19);
for (let i = 0; i < spatial.length; i++) spatial[i] = (Math.random() * 2 - 1) * 0.5;
for (let i = 0; i < global.length; i++) global[i] = (Math.random() * 2 - 1) * 0.25;
const SP = JSON.stringify(b64(spatial));
const GL = JSON.stringify(b64(global));

await evl(`${PLUGIN}.loadModel({ modelAsset: ${JSON.stringify(asset)}, policyChannels: 2, numThreads: 4, useNnApi: ${useNnApi} })`);
const sup = await evl(`${PLUGIN}.isSupported()`);
console.log('delegate:', sup.delegate, '| useNnApi:', useNnApi, '| batch:', BATCH);

for (let i = 0; i < N; i++) {
  const t0 = Date.now();
  await evl(`${PLUGIN}.evalBatch({ spatial: ${SP}, global: ${GL} })`);
  console.log(`eval#${i + 1}: ${Date.now() - t0}ms (${(BATCH / Math.max(1, Date.now() - t0) * 1000).toFixed(1)} nps)`);
}
process.exit(0);
