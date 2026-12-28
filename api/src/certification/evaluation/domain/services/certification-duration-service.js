import { MAXIMAL_CERTIFICATION_DURATION_IN_MS } from '../../../shared/domain/constants.js';

/**
 * @param {Date} startDate
 * @returns {boolean}
 */
export function isDurationExceeded(startDate) {
  return Date.now() - startDate.getTime() > MAXIMAL_CERTIFICATION_DURATION_IN_MS;
}
