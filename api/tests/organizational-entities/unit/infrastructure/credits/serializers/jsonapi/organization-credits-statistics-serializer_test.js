import { expect } from 'chai';

import { ActiveCredits } from '../../../../../../../src/organizational-entities/domain/credits/models/ActiveCredits.js';
import { organizationCreditsStatisticsSerializer } from '../../../../../../../src/organizational-entities/infrastructure/credits/serializers/jsonapi/organization-credits-statistics-serializer.js';
import { domainBuilder } from '../../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Serializer | Credits | organization-credits-statistics-serializer', function () {
  describe('#serialize', function () {
    it('converts the active credits of an organization to JSON:API', function () {
      // given
      const activeCredits = new ActiveCredits([domainBuilder.buildCreditsLotBalance({ count: 10, consumedCount: 1 })]);

      // when
      const json = organizationCreditsStatisticsSerializer.serialize({ organizationId: 12, activeCredits });

      // then
      expect(json).to.deep.equal({
        data: {
          id: '12',
          type: 'organization-credits-statistics',
          attributes: { total: 10, consumed: 1, available: 9 },
        },
      });
    });
  });
});
