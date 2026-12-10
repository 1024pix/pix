import { expect } from 'chai';

import { AnonymizeMembershipEventHandler } from '../../../../../src/team/application/membership/anonymize-membership.event-handler.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';

describe('Integration | Application | membership | AnonymizeMemberShipEventHandler', function () {
  describe('#handle', function () {
    it('anonymizes the user’s membership', async function () {
      // given
      const pixAgentWithAdminRoleId = databaseBuilder.factory.buildUser.withRole({ role: 'SUPER_ADMIN' }).id;

      const userId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildMembership({
        userId,
        lastAccessedAt: new Date(2024, 10, 5),
      });
      await databaseBuilder.commit();

      const handler = new AnonymizeMembershipEventHandler();
      const data = {
        userId,
        updatedByUserId: pixAgentWithAdminRoleId,
      };

      // when
      await handler.handle({ data });

      // then
      const anonymizedMembership = await knex('memberships').where({ userId }).first();

      expect(anonymizedMembership)
        .to.have.property('lastAccessedAt')
        .that.deep.equals(new Date('2024-11-01T00:00:00Z'));
      expect(anonymizedMembership).to.have.property('disabledAt').that.is.an.instanceOf(Date);
      expect(anonymizedMembership).to.have.property('updatedByUserId', pixAgentWithAdminRoleId);
    });

    it('handles several users', async function () {
      // given
      const pixAgentWithAdminRoleId = databaseBuilder.factory.buildUser.withRole({ role: 'SUPER_ADMIN' }).id;

      const userId1 = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildMembership({
        userId: userId1,
        lastAccessedAt: new Date('2024-11-05T15:47:25Z'),
      });

      const userId2 = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildMembership({
        userId: userId2,
        lastAccessedAt: new Date('2026-12-10T15:47:25Z'),
      });

      await databaseBuilder.commit();

      const handler = new AnonymizeMembershipEventHandler();
      const data = {
        userIds: [userId1, userId2],
        updatedByUserId: pixAgentWithAdminRoleId,
      };

      // when
      await handler.handle({ data });

      // then
      const anonymizedMemberships = await knex('memberships').whereIn('userId', [userId1, userId2]).orderBy('userId');

      expect(anonymizedMemberships).to.have.lengthOf(2);
      expect(anonymizedMemberships[0])
        .to.have.property('lastAccessedAt')
        .that.deep.equals(new Date('2024-11-01T00:00:00Z'));
      expect(anonymizedMemberships[0]).to.have.property('disabledAt').that.is.an.instanceOf(Date);
      expect(anonymizedMemberships[0]).to.have.property('updatedByUserId', pixAgentWithAdminRoleId);

      expect(anonymizedMemberships[1])
        .to.have.property('lastAccessedAt')
        .that.deep.equals(new Date('2026-12-01T00:00:00Z'));
      expect(anonymizedMemberships[1]).to.have.property('disabledAt').that.is.an.instanceOf(Date);
      expect(anonymizedMemberships[1]).to.have.property('updatedByUserId', pixAgentWithAdminRoleId);
    });
  });
});
