// KaTrain-style heatmap color bucket for a policy prior probability.
// Mirrors KaTrain's board_painters.draw_policy:
//   pol_order = int(5 + log10(max(p - 1e-9, 1e-9))), clamped to [0, 5].
// Truncation happens AFTER adding 5, so fractional logarithms (every real prior)
// land one color lower and the gradient actually spreads across the eval colors.

export const POLICY_HEAT_ORDER_MIN = 0;
export const POLICY_HEAT_ORDER_MAX = 5;

export function policyHeatOrder(p: number): number {
  if (!Number.isFinite(p)) return POLICY_HEAT_ORDER_MIN;
  const order = Math.trunc(5 + Math.log10(Math.max(1e-9, p - 1e-9)));
  return Math.max(POLICY_HEAT_ORDER_MIN, Math.min(POLICY_HEAT_ORDER_MAX, order));
}
