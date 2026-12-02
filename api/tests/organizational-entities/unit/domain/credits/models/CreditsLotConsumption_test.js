import { expect } from 'chai';

import { CreditsLotConsumption } from '../../../../../../src/organizational-entities/domain/credits/models/CreditsLotConsumption.js';

describe('Unit | Organizational Entities | Domain | Model | CreditsLotConsumption', function () {
  describe('constructor', function () {
    it('should instanciate a CreditsLotConsumption from given attributes', function () {
      // given
      const inputAttributes = {
        id: 1,
        organizationLearnerId: 123,
        firstName: 'Bruce',
        lastName: 'Banner',
        deletedAt: null,
        consumedAt: new Date('2026-12-02'),
      };

      // when
      const result = new CreditsLotConsumption(inputAttributes);

      // then
      expect(result).to.be.an.instanceOf(CreditsLotConsumption);
      expect(result).to.deep.equal({
        id: 1,
        organizationLearnerId: 123,
        firstName: 'Bruce',
        lastName: 'Banner',
        consumedAt: new Date('2026-12-02'),
      });
    });

    it('should return firstName and lastName as empty strings when deletedAt is provided', function () {
      // given
      const inputAttributes = {
        id: 1,
        organizationLearnerId: 123,
        firstName: 'Bruce',
        lastName: 'Banner',
        deletedAt: new Date('2026-12-02'),
        consumedAt: new Date('2026-11-02'),
      };

      // when
      const result = new CreditsLotConsumption(inputAttributes);

      // then
      expect(result).to.deep.equal({
        id: 1,
        organizationLearnerId: 123,
        firstName: '',
        lastName: '',
        consumedAt: new Date('2026-11-02'),
      });
    });
  });
});
