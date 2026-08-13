import { describe, expect, it } from 'vitest';
import { cropSpatialOutput, padSpatialTo19 } from '../src/engine/katago/npuModel';

describe('padSpatialTo19', () => {
  it('returns the same array for 19x19', () => {
    const spatial = new Float32Array(2 * 19 * 19 * 22);
    expect(padSpatialTo19(spatial, 2, 19)).toBe(spatial);
  });

  it('pads a 9x9 batch to 19x19 keeping positions and zero-filling the rest', () => {
    const batch = 2;
    const size = 9;
    const src = new Float32Array(batch * size * size * 22);
    for (let i = 0; i < src.length; i++) src[i] = i + 1; // unique values

    const out = padSpatialTo19(src, batch, size);
    expect(out.length).toBe(batch * 19 * 19 * 22);

    for (let n = 0; n < batch; n++) {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          for (let c = 0; c < 22; c++) {
            const srcOff = n * size * size * 22 + (y * size + x) * 22 + c;
            const dstOff = n * 19 * 19 * 22 + (y * 19 + x) * 22 + c;
            expect(out[dstOff]).toBe(src[srcOff]);
          }
        }
      }
      // outside the original board must be zero
      expect(out[n * 19 * 19 * 22 + 9 * 19 * 22]).toBe(0); // row 9 col 0
      expect(out[n * 19 * 19 * 22 + 18 * 19 * 22 + 18 * 22]).toBe(0); // bottom-right
    }
  });

  it('pads a 13x13 batch', () => {
    const src = new Float32Array(1 * 13 * 13 * 22).fill(7);
    const out = padSpatialTo19(src, 1, 13);
    expect(out.length).toBe(19 * 19 * 22);
    expect(out[0]).toBe(7);
    expect(out[13 * 19 * 22]).toBe(0); // first padded row
  });
});

describe('cropSpatialOutput', () => {
  it('returns the same array for 19x19', () => {
    const data = new Float32Array(3 * 19 * 19 * 1);
    expect(cropSpatialOutput(data, 3, 19, 1)).toBe(data);
  });

  it('crops policy from 19x19 back to 9x9', () => {
    const channels = 1;
    const src = new Float32Array(1 * 19 * 19 * channels);
    for (let i = 0; i < src.length; i++) src[i] = i + 1;

    const out = cropSpatialOutput(src, 1, 9, channels);
    expect(out.length).toBe(9 * 9);
    for (let y = 0; y < 9; y++) {
      for (let x = 0; x < 9; x++) {
        expect(out[y * 9 + x]).toBe(src[y * 19 + x]);
      }
    }
  });

  it('crops multi-channel output', () => {
    const channels = 2;
    const src = new Float32Array(1 * 19 * 19 * channels).fill(3);
    const out = cropSpatialOutput(src, 1, 13, channels);
    expect(out.length).toBe(13 * 13 * channels);
    expect(out[0]).toBe(3);
  });
});
