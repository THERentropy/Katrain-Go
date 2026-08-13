// Memory guard for heavy conversion steps.
//
// The machine crashed earlier when onnx2tf/TensorFlow + Gradle ran concurrently
// and exhausted the 16 GB RAM + small page file. Rule for every heavy step:
//   1. check free memory before starting; abort (or wait) if below threshold
//   2. run ONE heavy process at a time
//   3. write the artifact to disk so a later run can skip (breakpoint resume)
import os from 'node:os';

export function freeMemGb() {
  return os.freemem() / 1024 ** 3;
}

/** Total physical memory in GB. */
export function totalMemGb() {
  return os.totalmem() / 1024 ** 3;
}

/**
 * Throws unless at least `minGb` of physical memory is currently free.
 * @param {number} minGb default 5 GB
 * @returns {number} current free GB
 */
export function assertMemory(minGb = 5) {
  const free = freeMemGb();
  if (free < minGb) {
    throw new Error(
      `Insufficient free memory: ${free.toFixed(1)} GB free (need >= ${minGb} GB). ` +
        `Close other applications (browsers, editors, previous python/gradle processes) and retry.`
    );
  }
  return free;
}

/** Print the current memory situation (for logs). */
export function logMemory(label = '') {
  const free = freeMemGb();
  const total = totalMemGb();
  console.error(`[mem] ${label ? label + ': ' : ''}${free.toFixed(1)} GB free / ${total.toFixed(1)} GB total`);
  return free;
}

/**
 * Run `fn` only when memory allows. If the gate fails, print a hint and exit(2)
 * so callers can simply re-run the same command later (breakpoint resume).
 * @param {number} minGb
 * @param {() => Promise<void> | void} fn
 */
export async function guarded(minGb, fn) {
  logMemory('before');
  try {
    assertMemory(minGb);
  } catch (err) {
    console.error(err.message);
    process.exit(2);
  }
  await fn();
  logMemory('after');
}

/**
 * Convenience for CLI scripts: `--min-mem <GB>` override.
 * @param {number} defaultMinGb
 * @returns {number}
 */
export function minMemFromArgs(defaultMinGb = 5) {
  const idx = process.argv.indexOf('--min-mem');
  if (idx >= 0 && process.argv[idx + 1]) {
    const v = Number(process.argv[idx + 1]);
    if (Number.isFinite(v) && v > 0) return v;
  }
  return defaultMinGb;
}
