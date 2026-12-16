import { expect } from 'chai';

import * as organizationLearnerAdapter from '../../../../../../src/certification/lsu/infrastructure/adapters/organization-learner-adapter.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Certification | LSU | Integration | Infrastructure | Adapter | organization-learner-adapter', function () {
  describe('#findByOrganizationUAI', function () {
    it('returns the learners with a user account of the organizations with the given UAI', async function () {
      // given
      const uai = '0123456A';
      const organizationId = databaseBuilder.factory.buildOrganization({ externalId: uai }).id;
      const otherOrganizationWithSameUaiId = databaseBuilder.factory.buildOrganization({ externalId: uai }).id;
      const otherUaiOrganizationId = databaseBuilder.factory.buildOrganization({ externalId: '9876543Z' }).id;
      const userId = databaseBuilder.factory.buildUser().id;
      const otherUserId = databaseBuilder.factory.buildUser().id;
      const otherUaiUserId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
        userId,
        firstName: 'Alice',
      });
      databaseBuilder.factory.buildOrganizationLearner({
        organizationId: otherOrganizationWithSameUaiId,
        userId: otherUserId,
        firstName: 'Bob',
      });
      databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
        userId: null,
        firstName: 'Carole',
      });
      databaseBuilder.factory.buildOrganizationLearner({
        organizationId: otherUaiOrganizationId,
        userId: otherUaiUserId,
        firstName: 'David',
      });
      await databaseBuilder.commit();

      // when
      const learners = await organizationLearnerAdapter.findByOrganizationUAI({ uai });

      // then
      expect(learners).to.deep.equal([
        domainBuilder.certification.lsu.buildLearner({ userId }),
        domainBuilder.certification.lsu.buildLearner({ userId: otherUserId }),
      ]);
    });

    it('returns an empty array when no organization has the given UAI', async function () {
      // when
      const learners = await organizationLearnerAdapter.findByOrganizationUAI({ uai: 'UNKNOWN' });

      // then
      expect(learners).to.deep.equal([]);
    });
  });
});
