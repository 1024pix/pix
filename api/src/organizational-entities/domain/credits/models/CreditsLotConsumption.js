export class CreditsLotConsumption {
  /**
   * @param {Object} params
   * @param {number} params.id
   * @param {number} params.organizationLearnerId
   * @param {string} params.firstName
   * @param {string} params.lastName
   * @param {Date|null} params.deletedAt
   * @param {Date} params.consumedAt
   */
  constructor({ id, organizationLearnerId, firstName, lastName, deletedAt, consumedAt }) {
    this.id = id;
    this.organizationLearnerId = organizationLearnerId;
    this.firstName = deletedAt ? '' : firstName;
    this.lastName = deletedAt ? '' : lastName;
    this.consumedAt = consumedAt;
  }
}
