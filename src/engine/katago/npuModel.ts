// NpuKataGoModel: native LiteRT inference bridge from the Web Worker.
//
// Web Workers cannot reach `window.Capacitor`, so this model talks to the main
// thread via postMessage ('npu:*' messages); client.ts intercepts those and
// calls npuBridge (which invokes the native KataGoNpu plugin).
//
// The .tflite model is fixed 19x19; smaller boards (9/13) are padded to 19 on
// the way in and cropped on the way out (policy/ownership).
//
// It mirrors the KataGoModelV8Tf surface the search code uses
// (modelName/modelVersion/policyOutChannels/postProcessParams/dispose), plus
// an async array-based forward used by the caller.

import type { KataGoPostProcessParams } from './evalV8';

export const NPU_FIXED_SIZE = 19;

export type NpuWorkerRequest =
  | { type: 'npu:load_model'; requestId: number; modelAsset: string; boardSize: number; policyChannels: number }
  | { type: 'npu:eval_batch'; requestId: number; spatial: Float32Array; global: Float32Array }
  | { type: 'npu:unload_model'; requestId: number };

export type NpuWorkerResponse =
  | { type: 'npu:load_model_result'; requestId: number; ok: boolean; error?: string }
  | {
      type: 'npu:eval_batch_result';
      requestId: number;
      ok: boolean;
      error?: string;
      policy?: Float32Array;
      policyPass?: Float32Array;
      value?: Float32Array;
      scoreValue?: Float32Array;
      ownership?: Float32Array;
    }
  | { type: 'npu:unload_model_result'; requestId: number; ok: boolean };

export interface NpuModelMeta {
  modelName: string;
  modelVersion: number;
  policyOutChannels: number;
  postProcessParams: KataGoPostProcessParams;
}

export interface RawForwardResult {
  policy: Float32Array;
  policyPass: Float32Array;
  value: Float32Array;
  scoreValue: Float32Array;
  ownership: Float32Array | null;
}

type Pending = { resolve: (res: NpuWorkerResponse) => void; reject: (err: Error) => void };
const pending = new Map<number, Pending>();

/** Called from the worker's self.onmessage to resolve a pending NPU request. */
export function dispatchNpuWorkerResponse(msg: NpuWorkerResponse): void {
  const p = pending.get(msg.requestId);
  if (!p) return;
  pending.delete(msg.requestId);
  p.resolve(msg);
}

function requestNpu(req: NpuWorkerRequest, transfer?: Transferable[]): Promise<NpuWorkerResponse> {
  return new Promise<NpuWorkerResponse>((resolve, reject) => {
    pending.set(req.requestId, { resolve, reject });
    try {
      self.postMessage(req, transfer ?? []);
    } catch (err) {
      pending.delete(req.requestId);
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

export function padSpatialTo19(spatial: Float32Array, batch: number, size: number): Float32Array {
  if (size === NPU_FIXED_SIZE) return spatial;
  const out = new Float32Array(batch * NPU_FIXED_SIZE * NPU_FIXED_SIZE * 22);
  const srcStride = size * size * 22;
  const dstStride = NPU_FIXED_SIZE * NPU_FIXED_SIZE * 22;
  for (let n = 0; n < batch; n++) {
    const srcBase = n * srcStride;
    const dstBase = n * dstStride;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const srcOff = srcBase + (y * size + x) * 22;
        const dstOff = dstBase + (y * NPU_FIXED_SIZE + x) * 22;
        for (let c = 0; c < 22; c++) out[dstOff + c] = spatial[srcOff + c];
      }
    }
  }
  return out;
}

export function cropSpatialOutput(data: Float32Array, batch: number, size: number, channels: number): Float32Array {
  if (size === NPU_FIXED_SIZE) return data;
  const out = new Float32Array(batch * size * size * channels);
  const srcStride = NPU_FIXED_SIZE * NPU_FIXED_SIZE * channels;
  const dstStride = size * size * channels;
  for (let n = 0; n < batch; n++) {
    const srcBase = n * srcStride;
    const dstBase = n * dstStride;
    for (let y = 0; y < size; y++) {
      const srcRow = srcBase + y * NPU_FIXED_SIZE * channels;
      const dstRow = dstBase + y * size * channels;
      for (let x = 0; x < size; x++) {
        for (let c = 0; c < channels; c++) out[dstRow + x * channels + c] = data[srcRow + x * channels + c];
      }
    }
  }
  return out;
}

export class NpuKataGoModel {
  readonly modelName: string;
  readonly modelVersion: number;
  readonly policyOutChannels: number;
  readonly postProcessParams: KataGoPostProcessParams;
  private nextRequestId = 1;
  private loaded = false;
  /** Wall time (ms) of the last evalBatch call; avgEvalMs is the rolling
   *  average normalized per sample (batch-invariant). */
  lastEvalMs = 0;
  avgEvalMs = 0;
  /** Immediate per-sample wall time of the last call (ms). */
  lastPerSampleMs = 0;

  constructor(meta: NpuModelMeta) {
    this.modelName = meta.modelName;
    this.modelVersion = meta.modelVersion;
    this.policyOutChannels = meta.policyOutChannels;
    this.postProcessParams = meta.postProcessParams;
  }

  get backend(): string {
    return 'npu';
  }

  /** Loads the bundled .tflite asset into the native LiteRT/NNAPI runtime. */
  async loadModel(modelAsset: string): Promise<void> {
    const requestId = this.nextRequestId++;
    const res = await requestNpu({
      type: 'npu:load_model',
      requestId,
      modelAsset,
      boardSize: NPU_FIXED_SIZE,
      policyChannels: this.policyOutChannels,
    });
    if (res.type !== 'npu:load_model_result' || !res.ok) {
      throw new Error(res.type === 'npu:load_model_result' ? (res.error ?? 'NPU load failed') : 'Unexpected NPU response');
    }
    this.loaded = true;
  }

  async unloadModel(): Promise<void> {
    if (!this.loaded) return;
    const requestId = this.nextRequestId++;
    await requestNpu({ type: 'npu:unload_model', requestId });
    this.loaded = false;
  }

  /**
   * Native forward pass over a batch of positions.
   * spatial: [N, boardSize, boardSize, 22] NHWC float32
   * global:  [N, 19] float32
   * Returns raw logits as Float32Arrays (postprocessing stays in JS, evalV8.ts).
   */
  async forwardArrays(
    spatial: Float32Array,
    global: Float32Array,
    boardSize: number,
    includeOwnership: boolean
  ): Promise<RawForwardResult> {
    if (!this.loaded) throw new Error('NPU model not loaded');
    const t0 = performance.now();
    const batch = global.length / 19;
    const paddedSpatial = padSpatialTo19(spatial, batch, boardSize);
    // Keep the MCTS scratch buffers owned by the worker. Transferring either
    // caller-owned input would detach it and force a full scratch rebuild on
    // the next batch.
    const spatialNpu = paddedSpatial === spatial ? new Float32Array(spatial) : paddedSpatial;
    const globalNpu = new Float32Array(global);
    const requestId = this.nextRequestId++;
    const res = await requestNpu(
      { type: 'npu:eval_batch', requestId, spatial: spatialNpu, global: globalNpu },
      spatialNpu === spatial ? [globalNpu.buffer] : [spatialNpu.buffer, globalNpu.buffer]
    );
    if (res.type !== 'npu:eval_batch_result' || !res.ok) {
      throw new Error(res.type === 'npu:eval_batch_result' ? (res.error ?? 'NPU eval failed') : 'Unexpected NPU response');
    }
    // Rolling average of wall time per evalBatch call (ms). Consumers use it to
    // warn when the NPU path is slower than WebGPU (e.g. NNAPI CPU fallback).
    // avgEvalMs is normalized per-sample (batch-invariant) for cross-device
    // comparison; lastEvalMs keeps the raw call wall time.
    this.lastEvalMs = performance.now() - t0;
    const perSample = this.lastEvalMs / Math.max(1, batch);
    this.lastPerSampleMs = perSample;
    this.avgEvalMs = this.avgEvalMs === 0 ? perSample : this.avgEvalMs * 0.8 + perSample * 0.2;
    return {
      policy: cropSpatialOutput(res.policy!, batch, boardSize, this.policyOutChannels),
      policyPass: res.policyPass!,
      value: res.value!,
      scoreValue: res.scoreValue!,
      ownership: includeOwnership ? cropSpatialOutput(res.ownership!, batch, boardSize, 1) : null,
    };
  }

  dispose(): void {
    // Best-effort unload on the main thread; never awaited (worker teardown).
    const requestId = this.nextRequestId++;
    try {
      self.postMessage({ type: 'npu:unload_model', requestId });
    } catch {
      /* ignore */
    }
    this.loaded = false;
  }
}
