import { CreditsLotValidityPeriod } from './CreditsLotValidityPeriod.js';

export class OrganizationCreditsLotWithConsumptions {
  /**
   * @param {Object} params
   * @param {number} params.id
   * @param {number} params.count
   * @param {Date} params.activationDate
   * @param {Date} params.expirationDate
   * @param {string} params.reference
   * @param {Array<{organizationLearnerId: number, firstName: string, lastName: string, consumedAt: Date}>} params.consumptions
   */
  #validityPeriod;

  constructor({ id, count, activationDate, expirationDate, reference, consumptions = [] }) {
    this.id = id;
    this.count = count;
    this.activationDate = activationDate;
    this.expirationDate = expirationDate;
    this.#validityPeriod = new CreditsLotValidityPeriod({ activationDate, expirationDate });
    this.reference = reference;
    this.consumptions = consumptions.map(({ organizationLearnerId, firstName, lastName, consumedAt }) => ({
      organizationLearnerId,
      firstName,
      lastName,
      consumedAt,
    }));
  }

  get consumedCount() {
    return this.consumptions.length;
  }

  get availableCount() {
    return this.count - this.consumedCount;
  }

  get status() {
    return this.#validityPeriod.statusAt(new Date());
  }
}
