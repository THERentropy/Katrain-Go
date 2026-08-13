import type { KataGoBackendPreference } from '../../types';

export type KataGoModelLoadStage = 'fetch' | 'parse' | 'warmup';

export const normalizeKataGoBackendPreference = (
  backend?: KataGoBackendPreference | null
): KataGoBackendPreference => {
  if (backend === 'wasm' || backend === 'cpu') return backend;
  if (backend === 'npu') return 'npu';
  return 'webgpu';
};

const KATAGO_MAX_BATCH_SIZE = 64;

/**
 * NNAPI currently invokes LiteRT once per sample, so larger batches add
 * bridge and allocation overhead without increasing throughput.
 */
export function getKataGoEffectiveBatchSize(args: {
  requestedBatchSize?: number | null;
  backend?: string | null;
  modelIsNpu?: boolean;
}): number {
  if (args.modelIsNpu || args.backend?.trim().toLowerCase() === 'npu') return 1;

  const defaultBatch = args.backend?.trim().toLowerCase() === 'webgpu' ? 16 : 4;
  const requested = args.requestedBatchSize ?? defaultBatch;
  if (!Number.isFinite(requested)) return defaultBatch;
  return Math.max(1, Math.min(Math.floor(requested), KATAGO_MAX_BATCH_SIZE));
}

export function getKataGoWarmupFallbackBackend(args: {
  requestedBackend: KataGoBackendPreference;
  activeBackend: string | null | undefined;
  stage: KataGoModelLoadStage;
}): KataGoBackendPreference | null {
  if (args.stage !== 'warmup') return null;

  const activeBackend = args.activeBackend?.trim().toLowerCase();
  // NPU (native LiteRT) failures fall back to the WebGPU chain.
  if (args.requestedBackend === 'npu') return 'webgpu';
  if (args.requestedBackend === 'webgpu' && activeBackend === 'webgpu') return 'wasm';
  if (args.requestedBackend !== 'cpu' && activeBackend === 'wasm') return 'cpu';
  return null;
}

export function shouldRetryKataGoModelLoadOnFallback(args: {
  requestedBackend: KataGoBackendPreference;
  activeBackend: string | null | undefined;
  stage: KataGoModelLoadStage;
}): boolean {
  return getKataGoWarmupFallbackBackend(args) !== null;
}

export function shouldCacheKataGoFallbackForRequest(args: {
  requestedBackend: KataGoBackendPreference;
  fallbackBackend: string | null | undefined;
}): boolean {
  const fallbackBackend = args.fallbackBackend?.trim().toLowerCase();
  return !!fallbackBackend && fallbackBackend !== args.requestedBackend;
}
