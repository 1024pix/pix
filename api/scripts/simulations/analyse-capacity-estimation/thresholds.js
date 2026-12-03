/**
 * Thresholds of family 1, validated by the user (family 1 sheet, section 6; analysis plan, section 4).
 * Copied in the manifest of every analysis.
 */
export const THRESHOLDS = Object.freeze({
  // H1.1: confidence interval of the bias within [−bias, bias]
  bias: 0.25,
  // H1.2: lower bound of the share of |error| < precisionError at least precisionShare
  precisionError: 1,
  precisionShare: 0.8,
  // H1.3: confidence interval of the coverage of θ̂ ± coverageMultiplier × errorRate not entirely outside coverage
  // (an interval overlapping the bounds passes, rule decided on 2026-12-03)
  coverageMultiplier: 1.96,
  coverage: Object.freeze([0.9, 0.98]),
  // H1.4 (read on curves): spread of the mean biases between starting capacities
  departureSpread: 0.25,
  // H1.5 (informative): upper bound of the initial slope below slope, judged only when |θ − start| < slopeMaxStartDistance
  slope: 0.5,
  slopeMaxStartDistance: 5,
  // risk of 5 %
  confidence: 0.95,
});

// setting kept on a tie of the largest validity band (rule decided on 2026-12-03)
export const CURRENT_SETTING = Object.freeze({ initialCapacity: -3, variationPercent: 0.5 });
