import { expect } from 'chai';

import { AnonymizeCertificationCenterMembershipEventHandler } from '../../../../../src/team/application/certification-center-membership/anonymize-certification-center-membership.event-handler.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';

describe('Integration | Application | certificationCenterMembership | AnonymizeCertificationCenterMemberShipEventHandler', function () {
  describe('#handle', function () {
    it('anonymizes the certification center membership', async function () {
      // given
      const pixAgentWithAdminRoleId = databaseBuilder.factory.buildUser.withRole({ role: 'SUPER_ADMIN' }).id;
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;

      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCenterMembershipId = databaseBuilder.factory.buildCertificationCenterMembership({
        certificationCenterId,
        userId,
      }).id;
      await databaseBuilder.commit();

      const handler = new AnonymizeCertificationCenterMembershipEventHandler();
      const data = {
        userId,
        updatedByUserId: pixAgentWithAdminRoleId,
      };

      // when
      await handler.handle({ data });

      // then
      const updatedCertificationCenterMembership = await knex('certification-center-memberships')
        .select('disabledAt', 'updatedByUserId')
        .where({ id: certificationCenterMembershipId })
        .first();

      expect(updatedCertificationCenterMembership).to.have.property('updatedByUserId', pixAgentWithAdminRoleId);
      expect(updatedCertificationCenterMembership).to.have.property('disabledAt').that.is.an.instanceOf(Date);
    });

    it('handles several users', async function () {
      // given
      const pixAgentWithAdminRoleId = databaseBuilder.factory.buildUser.withRole({ role: 'SUPER_ADMIN' }).id;
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;

      const userId1 = databaseBuilder.factory.buildUser().id;
      const certificationCenterMembershipId1 = databaseBuilder.factory.buildCertificationCenterMembership({
        certificationCenterId,
        userId: userId1,
      }).id;

      const userId2 = databaseBuilder.factory.buildUser().id;
      const certificationCenterMembershipId2 = databaseBuilder.factory.buildCertificationCenterMembership({
        certificationCenterId,
        userId: userId2,
      }).id;

      await databaseBuilder.commit();

      const handler = new AnonymizeCertificationCenterMembershipEventHandler();
      const data = {
        userIds: [userId1, userId2],
        updatedByUserId: pixAgentWithAdminRoleId,
      };

      // when
      await handler.handle({ data });

      // then
      const updatedCertificationCenterMemberships = await knex('certification-center-memberships')
        .select('disabledAt', 'updatedByUserId')
        .whereIn('id', [certificationCenterMembershipId1, certificationCenterMembershipId2]);

      expect(updatedCertificationCenterMemberships).to.have.lengthOf(2);
      expect(updatedCertificationCenterMemberships[0]).to.have.property('updatedByUserId', pixAgentWithAdminRoleId);
      expect(updatedCertificationCenterMemberships[0]).to.have.property('disabledAt').that.is.an.instanceOf(Date);
      expect(updatedCertificationCenterMemberships[1]).to.have.property('updatedByUserId', pixAgentWithAdminRoleId);
      expect(updatedCertificationCenterMemberships[1]).to.have.property('disabledAt').that.is.an.instanceOf(Date);
    });
  });
});
