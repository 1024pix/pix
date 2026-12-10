/**
 * @param {[number, number]|null} interval
 * @param {[number, number]} bounds
 * @returns {boolean} true when the interval lies within the bounds
 */
export function isWithin(interval, [low, high]) {
  return interval !== null && interval[0] >= low && interval[1] <= high;
}

/**
 * H1.3 and H2.3 fail only when the interval lies entirely outside the bounds (rule decided on 2026-12-03).
 * @param {[number, number]|null} interval
 * @param {[number, number]} bounds
 * @returns {boolean}
 */
export function overlaps(interval, [low, high]) {
  return interval !== null && interval[1] >= low && interval[0] <= high;
}

/**
 * A bound exactly on the threshold decides the verdict: only an interval with the threshold strictly inside is undecided.
 * @param {[number, number]|null} interval
 * @param {number} value
 * @returns {boolean}
 */
export function straddles(interval, value) {
  return interval !== null && interval[0] < value && value < interval[1];
}
