import { CreditsLotConsumption } from '../../../../../src/organizational-entities/domain/credits/models/CreditsLotConsumption.js';

const buildCreditsLotConsumption = function ({
  id = 1,
  organizationLearnerId = 123,
  firstName = 'Lucie',
  lastName = 'Fer',
  deletedAt = null,
  consumedAt = new Date('2026-02-01'),
} = {}) {
  return new CreditsLotConsumption({ id, organizationLearnerId, firstName, lastName, deletedAt, consumedAt });
};

export { buildCreditsLotConsumption };
