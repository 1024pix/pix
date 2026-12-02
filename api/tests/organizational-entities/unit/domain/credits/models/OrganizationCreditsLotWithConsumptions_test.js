import { expect } from 'chai';

import { OrganizationCreditsLotWithConsumptions } from '../../../../../../src/organizational-entities/domain/credits/models/OrganizationCreditsLotWithConsumptions.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Organizational Entities | Domain | Credits | Models | OrganizationCreditsLotWithConsumptions', function () {
  const consumption = domainBuilder.acquisition.buildCreditsLotConsumption({ id: 1, organizationLearnerId: 1 });
  const otherConsumption = domainBuilder.acquisition.buildCreditsLotConsumption({ id: 2, organizationLearnerId: 2 });

  it('computes consumed and available counts from consumptions', function () {
    // given
    const lot = new OrganizationCreditsLotWithConsumptions({
      id: 1,
      count: 10,
      activationDate: new Date('2026-01-01'),
      expirationDate: new Date('2999-12-31'),
      reference: 'REF',
      consumptions: [consumption, otherConsumption],
    });

    // then
    expect(lot.consumedCount).to.equal(2);
    expect(lot.availableCount).to.equal(8);
  });

  it('returns negative value for available count if consumptions are greater than credits lot count', function () {
    // given
    const lot = new OrganizationCreditsLotWithConsumptions({
      id: 1,
      count: 1,
      activationDate: new Date('2026-01-01'),
      expirationDate: new Date('2999-12-31'),
      reference: 'REF',
      consumptions: [consumption, otherConsumption],
    });

    // then
    expect(lot.consumedCount).to.equal(2);
    expect(lot.availableCount).to.equal(-1);
  });

  it('defaults consumptions to an empty list', function () {
    // given
    const lot = new OrganizationCreditsLotWithConsumptions({
      id: 1,
      count: 5,
      activationDate: new Date('2026-01-01'),
      expirationDate: new Date('2999-12-31'),
      reference: 'REF',
    });

    // then
    expect(lot.consumptions).to.deep.equal([]);
    expect(lot.availableCount).to.equal(5);
  });

  context('#status', function () {
    it('returns status computed by value-object CreditsLotValidityPeriod', function () {
      // given
      const lot = new OrganizationCreditsLotWithConsumptions({
        id: 1,
        count: 1,
        activationDate: new Date('2020-01-01'),
        expirationDate: new Date('2999-12-31'),
        reference: 'REF',
      });

      // then
      expect(lot.status).to.equal('ACTIVE');
    });
  });
});
