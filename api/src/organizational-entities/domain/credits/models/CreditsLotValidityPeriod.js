import dayjs from 'dayjs';

import { DomainError } from '../../../../shared/domain/errors.js';

export class CreditsLotValidityPeriod {
  /**
   * @param {Object} params
   * @param {Date} params.activationDate
   * @param {Date} params.expirationDate
   */
  static STATUSES = Object.freeze({
    ACTIVE: 'ACTIVE',
    PENDING: 'PENDING',
    EXPIRED: 'EXPIRED',
  });

  #activationDate;
  #expirationDate;

  constructor({ activationDate, expirationDate }) {
    if (dayjs(activationDate).isAfter(expirationDate)) {
      throw new DomainError('Activation date must be before expiration date');
    }
    this.#activationDate = activationDate;
    this.#expirationDate = expirationDate;
  }

  statusAt(now) {
    const { ACTIVE, PENDING, EXPIRED } = CreditsLotValidityPeriod.STATUSES;
    if (dayjs(this.#expirationDate).isBefore(now)) return EXPIRED;
    if (dayjs(this.#activationDate).isAfter(now)) return PENDING;
    return ACTIVE;
  }
}
