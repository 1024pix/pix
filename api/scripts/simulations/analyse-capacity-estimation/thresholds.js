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
  // H1.4 (informative): spread of the mean errors between starting capacities, on paired passations;
  // signalled when above departureSpread for a θ of the validity band
  departureSpread: 0.25,
  // H1.5 (informative): upper bound of the initial slope below slope, judged only when |θ − start| < slopeMaxStartDistance
  slope: 0.5,
  slopeMaxStartDistance: 5,
  // risk of 5 %
  confidence: 0.95,
});

/**
 * Thresholds of family 2, validated by the user on 2026-11-30 (family 2 sheet, section 8; analysis plan, section 3).
 */
// date of the last change of the family 2 rules, written in its `resultats.json` (profile judged on the validity
// range of family 1 since 2026-12-11)
export const FAMILY_2_RULES_VERSION = '2026-12-11';

export const FAMILY_2_THRESHOLDS = Object.freeze({
  // H2.1: every imposed position served by the profile (a finding, no statistical test)
  servedShare: 1,
  // H2.2 (non-inferiority): upper bound of the confidence interval of the mean paired cost below the margin
  nonInferiorityMargin: 0.1,
  // H2.3: as H1.3 of family 1
  coverageMultiplier: THRESHOLDS.coverageMultiplier,
  coverage: THRESHOLDS.coverage,
  // descriptive: share of |error| < precisionError, compared with family 1
  precisionError: THRESHOLDS.precisionError,
  confidence: THRESHOLDS.confidence,
});

/**
 * Thresholds of family 3, validated by the user on 2026-12-01 (family 3 sheet, section 7; analysis plan, section 4).
 */
export const EARLY_STOP_THRESHOLDS = Object.freeze({
  // H3.1: one-sided upper bound of the false stop rate at θ_seuil + δ at most falseStopRate
  falseStopRate: 0.01,
  // H3.2: one-sided lower bound of the stop rate at θ_seuil − δ at least usefulStopRate
  usefulStopRate: 0.8,
  confidence: 0.95,
});

// setting kept on a tie of the largest validity band (rule decided on 2026-12-03)
export const CURRENT_SETTING = Object.freeze({ initialCapacity: -3, variationPercent: 0.5 });

// date of the last change of the analysis rules (verdicts, decisions, indicators), written in `resultats.json`:
// a page re-rendered from results of an earlier date warns that its verdicts follow the rules of that date
export const RULES_VERSION = '2026-12-09';
