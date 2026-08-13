// Bridge to the native Android LiteRT (TensorFlow Lite + NNAPI) plugin.
// Runs on the MAIN thread: Capacitor's JS bridge lives on `window`, so Web
// Workers must talk to this module via postMessage (see worker integration in
// src/engine/katago/npuModel.ts + the message plumbing added to client.ts).

export interface NpuModelConfig {
  /** Asset path inside the APK, e.g. "public/models/katago-small.tflite". */
  modelAsset: string;
  boardSize: number;
  policyChannels: number;
  numThreads?: number;
}

export interface NpuEvalResult {
  /** [N, 19, 19, policyChannels] NHWC float32. */
  policy: Float32Array;
  /** [N, policyChannels] float32. */
  policyPass: Float32Array;
  /** [N, 3] float32 (win/loss/noResult logits). */
  value: Float32Array;
  /** [N, 4] float32 (scoreMean, scoreStdevPreSoftplus, lead, varTimeLeftPreSoftplus). */
  scoreValue: Float32Array;
  /** [N, 19, 19, 1] NHWC float32. */
  ownership: Float32Array;
}

type NpuPlugin = {
  loadModel: (args: Record<string, unknown>) => Promise<{ loaded: boolean }>;
  evalBatch: (args: { spatial: string; global: string }) => Promise<{
    policy: string;
    policyPass: string;
    value: string;
    scoreValue: string;
    ownership: string;
  }>;
  isSupported: () => Promise<{ supported: boolean; delegate: string; model: string }>;
  unloadModel: () => Promise<{ unloaded: boolean }>;
};

export function getNpuPlugin(): NpuPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, NpuPlugin> } }).Capacitor;
  return cap?.Plugins?.KataGoNpu ?? null;
}

export function isNpuPluginAvailable(): boolean {
  return getNpuPlugin() !== null;
}

export async function npuLoadModel(config: NpuModelConfig): Promise<void> {
  const plugin = getNpuPlugin();
  if (!plugin) throw new Error('KataGoNpu plugin unavailable');
  const res = await plugin.loadModel({
    modelAsset: config.modelAsset,
    boardSize: config.boardSize,
    policyChannels: config.policyChannels,
    numThreads: config.numThreads ?? 4,
  });
  if (!res.loaded) throw new Error('KataGoNpu loadModel failed');
}

export async function npuUnloadModel(): Promise<void> {
  const plugin = getNpuPlugin();
  if (plugin) await plugin.unloadModel();
}

export async function npuIsSupported(): Promise<{ supported: boolean; delegate: string; model: string }> {
  const plugin = getNpuPlugin();
  if (!plugin) return { supported: false, delegate: 'none', model: '' };
  try {
    return await plugin.isSupported();
  } catch {
    return { supported: false, delegate: 'none', model: '' };
  }
}

/** Run the network forward pass for a batch of positions (each run individually on-device). */
export async function npuEvalBatch(spatial: Float32Array, global: Float32Array): Promise<NpuEvalResult> {
  const plugin = getNpuPlugin();
  if (!plugin) throw new Error('KataGoNpu plugin unavailable');
  const res = await plugin.evalBatch({
    spatial: float32ToBase64(spatial),
    global: float32ToBase64(global),
  });
  return {
    policy: base64ToFloat32(res.policy),
    policyPass: base64ToFloat32(res.policyPass),
    value: base64ToFloat32(res.value),
    scoreValue: base64ToFloat32(res.scoreValue),
    ownership: base64ToFloat32(res.ownership),
  };
}

// ---------- base64 helpers ----------

export function float32ToBase64(arr: Float32Array): string {
  const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export function base64ToFloat32(b64: string): Float32Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Float32Array(bytes.buffer);
}
