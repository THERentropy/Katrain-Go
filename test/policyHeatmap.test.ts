import { describe, expect, it } from 'vitest';
import {
  policyHeatOrder,
  POLICY_HEAT_ORDER_MAX,
  POLICY_HEAT_ORDER_MIN,
} from '../src/utils/policyHeatmap';

describe('policy heatmap color order', () => {
  it('maps priors to KaTrain-style color buckets across the full range', () => {
    const cases: Array<[number, number]> = [
      [0.98, 4],
      [0.55, 4],
      [0.25, 4],
      [0.1, 3],
      [0.099, 3],
      [0.02, 3],
      [0.01, 2],
      [0.005, 2],
      [0.001, 1],
      [0.0004, 1],
      [0.00002, 0],
      [1e-6, 0],
      [0, 0],
    ];
    for (const [p, expected] of cases) {
      expect(policyHeatOrder(p), `p=${p}`).toBe(expected);
    }
  });

  it('clamps every finite prior into the legal color range', () => {
    for (const p of [0, 1e-12, 1e-6, 0.5, 1, 1e9]) {
      const order = policyHeatOrder(p);
      expect(order).toBeGreaterThanOrEqual(POLICY_HEAT_ORDER_MIN);
      expect(order).toBeLessThanOrEqual(POLICY_HEAT_ORDER_MAX);
    }
  });

  it('treats non-finite values as the lowest bucket', () => {
    expect(policyHeatOrder(Number.NaN)).toBe(POLICY_HEAT_ORDER_MIN);
    expect(policyHeatOrder(Number.POSITIVE_INFINITY)).toBe(POLICY_HEAT_ORDER_MIN);
    expect(policyHeatOrder(Number.NEGATIVE_INFINITY)).toBe(POLICY_HEAT_ORDER_MIN);
  });

  it('spreads typical top-move priors across multiple colors (no single-color heatmap)', () => {
    // A position whose candidates range from ~60% down to ~0.01% must not
    // collapse into one bucket.
    const orders = new Set([0.6, 0.15, 0.03, 0.004, 0.0002].map(policyHeatOrder));
    expect(orders.size).toBeGreaterThanOrEqual(4);
  });
});
