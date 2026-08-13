import { describe, expect, it } from 'vitest';
import {
  formatEngineBackendLabel,
  getEngineModelSource,
  getEngineStatusSummary,
} from '../src/utils/engineStatusSummary';

describe('engine status summary', () => {
  it('formats common backend names for humans', () => {
    expect(formatEngineBackendLabel('webgpu')).toBe('WebGPU');
    expect(formatEngineBackendLabel('wasm')).toBe('CPU (WASM)');
    expect(formatEngineBackendLabel('native-cpu')).toBe('Native CPU');
    expect(formatEngineBackendLabel(null)).toBe('未加载');
  });

  it('detects model source labels', () => {
    expect(getEngineModelSource('/models/kata-small.bin.gz')).toBe('内置');
    expect(getEngineModelSource('models/kata-small.bin.gz')).toBe('内置');
    expect(getEngineModelSource('/web-katrain/models/katago-small.bin.gz')).toBe('内置');
    expect(getEngineModelSource('/web-katrain/models/katago-small.bin.gz?t=1')).toBe('内置');
    expect(getEngineModelSource('https://example.com/model.bin.gz')).toBe('Remote');
    expect(getEngineModelSource('https://example.com/web-katrain/models/katago-small.bin.gz')).toBe('Remote');
    expect(getEngineModelSource('blob:https://app.local/model')).toBe('Uploaded');
    expect(getEngineModelSource('/Users/me/model.bin.gz')).toBe('Local');
    expect(getEngineModelSource('/Users/me/models/katago-small.bin.gz')).toBe('Local');
  });

  it('builds a compact ready label and diagnostic title', () => {
    const summary = getEngineStatusSummary({
      status: 'ready',
      requestedBackend: 'webgpu',
      activeBackend: 'webgpu',
      modelLabel: 'kata1-b18',
      modelUrl: '/models/kata1-b18.bin.gz',
    });

    expect(summary.compactLabel).toBe('Ready · WebGPU');
    expect(summary.title).toContain('State: Ready');
    expect(summary.title).toContain('Source: 内置');
    expect(summary.title).toContain('原因：浏览器 GPU 加速已启用。');
    expect(summary.reasonLabel).toBe('浏览器 GPU 加速已启用。');
    expect(summary.dotClass).toBe('bg-green-400');
    expect(summary.tone).toBe('default');
  });

  it('shows a loaded but idle backend as ready', () => {
    const summary = getEngineStatusSummary({
      status: 'idle',
      requestedBackend: 'webgpu',
      activeBackend: 'webgpu',
      modelLabel: 'kata1-b18',
      modelUrl: '/models/kata1-b18.bin.gz',
    });

    expect(summary.compactLabel).toBe('Ready · WebGPU');
    expect(summary.title).toContain('State: Ready');
    expect(summary.title).toContain('活动：空闲');
    expect(summary.dotClass).toBe('bg-green-400');
  });

  it('shows a configured model as ready before the active backend is reported', () => {
    const summary = getEngineStatusSummary({
      status: 'idle',
      requestedBackend: 'webgpu',
      modelLabel: 'kata1-b18',
      modelUrl: '/models/kata1-b18.bin.gz',
    });

    expect(summary.compactLabel).toBe('Ready · WebGPU');
    expect(summary.title).toContain('State: Ready');
    expect(summary.title).toContain('活动：空闲');
    expect(summary.dotClass).toBe('bg-green-400');
  });

  it('keeps an idle engine without a loaded backend or model distinct from ready', () => {
    const summary = getEngineStatusSummary({
      status: 'idle',
      requestedBackend: 'webgpu',
    });

    expect(summary.compactLabel).toBe('Idle · WebGPU');
    expect(summary.title).toContain('State: Idle');
    expect(summary.title).not.toContain('活动：空闲');
    expect(summary.reasonLabel).toBe('运行分析时引擎将启动。');
    expect(summary.dotClass).toBe('bg-slate-500');
  });

  it('keeps fallback and error states visible at the same time', () => {
    const summary = getEngineStatusSummary({
      status: 'error',
      error: 'WebGPU unavailable',
      requestedBackend: 'webgpu',
      activeBackend: 'wasm',
      modelLabel: '已上传权重',
      modelUrl: 'blob:https://app.local/model',
    });

    expect(summary.compactLabel).toBe('Error fallback · CPU (WASM)');
    expect(summary.isFallback).toBe(true);
    expect(summary.title).toContain('Requested: WebGPU');
    expect(summary.reasonLabel).toBe('WebGPU failed; CPU (WASM) is the active fallback.');
    expect(summary.title).toContain('Error: WebGPU unavailable');
    expect(summary.dotClass).toBe('bg-red-500');
    expect(summary.tone).toBe('error');
  });
});
