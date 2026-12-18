import jstat from 'jstat';

const { jStat } = jstat;

/**
 * @param {number[]} values
 * @returns {number|null}
 */
export function mean(values) {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Rounds a statistic for the output files.
 * @param {number|null|undefined} value
 * @param {number} [decimals]
 * @returns {number|null}
 */
export function round(value, decimals = 4) {
  return value === null || value === undefined ? null : Number(value.toFixed(decimals));
}

/**
 * Sample standard deviation (n − 1).
 * @param {number[]} values
 * @returns {number|null}
 */
export function standardDeviation(values) {
  if (values.length < 2) {
    return null;
  }
  const average = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1));
}

/**
 * Quantile with linear interpolation.
 * @param {number[]} values
 * @param {number} probability
 * @returns {number|null}
 */
export function quantile(values, probability) {
  if (values.length === 0) {
    return null;
  }
  const sortedValues = values.toSorted((first, second) => first - second);
  const position = (sortedValues.length - 1) * probability;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  return sortedValues[lowerIndex] + (sortedValues[upperIndex] - sortedValues[lowerIndex]) * (position - lowerIndex);
}

/**
 * Two-sided Student confidence interval of a mean.
 * @param {number[]} values
 * @param {number} confidence - e.g. 0.95
 * @returns {[number, number]|null}
 */
export function computeMeanConfidenceInterval(values, confidence) {
  if (values.length < 2) {
    return null;
  }
  const halfWidth =
    (jStat.studentt.inv(1 - (1 - confidence) / 2, values.length - 1) * standardDeviation(values)) /
    Math.sqrt(values.length);
  return [mean(values) - halfWidth, mean(values) + halfWidth];
}

/**
 * One-sided Clopper-Pearson lower bound of a proportion.
 * @param {number} successes
 * @param {number} total
 * @param {number} confidence
 * @returns {number}
 */
export function computeClopperPearsonLowerBound(successes, total, confidence) {
  return successes === 0 ? 0 : jStat.beta.inv(1 - confidence, successes, total - successes + 1);
}

/**
 * One-sided Clopper-Pearson upper bound of a proportion.
 * @param {number} successes
 * @param {number} total
 * @param {number} confidence
 * @returns {number}
 */
export function computeClopperPearsonUpperBound(successes, total, confidence) {
  return successes === total ? 1 : jStat.beta.inv(confidence, successes + 1, total - successes);
}

/**
 * Two-sided Clopper-Pearson confidence interval of a proportion.
 * @param {number} successes
 * @param {number} total
 * @param {number} confidence
 * @returns {[number, number]}
 */
export function computeClopperPearsonInterval(successes, total, confidence) {
  const alpha = 1 - confidence;
  return [
    successes === 0 ? 0 : jStat.beta.inv(alpha / 2, successes, total - successes + 1),
    successes === total ? 1 : jStat.beta.inv(1 - alpha / 2, successes + 1, total - successes),
  ];
}
