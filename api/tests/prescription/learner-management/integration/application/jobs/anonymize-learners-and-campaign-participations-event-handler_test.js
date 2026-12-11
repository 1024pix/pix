import { expect } from 'chai';

import { AnonymizeLearnersAndCampaignParticipationsEventHandler } from '../../../../../../src/prescription/learner-management/application/jobs/anonymize-learners-and-campaign-participations-event-handler.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

describe('Integration | Prescription | Learner Management | Application | Jobs | anonymize-learners-and-campaign-participations-event-handler', function () {
  describe('#handle', function () {
    it('anonymizes the organization learners and campaign participations of the user', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ userId }).id;
      const campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
        userId,
        organizationLearnerId,
      }).id;
      await databaseBuilder.commit();

      const handler = new AnonymizeLearnersAndCampaignParticipationsEventHandler();

      // when
      await handler.handle({ data: { userId } });

      // then
      const learners = await knex.select('userId').from('organization-learners').where({ id: organizationLearnerId });
      expect(learners).to.deep.equal([{ userId: null }]);

      const campaignParticipations = await knex
        .select('userId')
        .from('campaign-participations')
        .where({ id: campaignParticipationId });
      expect(campaignParticipations).to.deep.equal([{ userId: null }]);
    });

    it('handles several users', async function () {
      const userId1 = databaseBuilder.factory.buildUser().id;
      const organizationLearnerId1 = databaseBuilder.factory.buildOrganizationLearner({ userId: userId1 }).id;
      const campaignParticipationId1 = databaseBuilder.factory.buildCampaignParticipation({
        userId: userId1,
        organizationLearnerId: organizationLearnerId1,
      }).id;

      const userId2 = databaseBuilder.factory.buildUser().id;
      const organizationLearnerId2 = databaseBuilder.factory.buildOrganizationLearner({ userId: userId2 }).id;
      const campaignParticipationId2 = databaseBuilder.factory.buildCampaignParticipation({
        userId: userId2,
        organizationLearnerId: organizationLearnerId2,
      }).id;

      await databaseBuilder.commit();

      const handler = new AnonymizeLearnersAndCampaignParticipationsEventHandler();

      // when
      await handler.handle({ data: { userIds: [userId1, userId2] } });

      // then
      const learners = await knex
        .select('userId')
        .from('organization-learners')
        .whereIn('id', [organizationLearnerId1, organizationLearnerId2]);
      expect(learners).to.deep.equal([{ userId: null }, { userId: null }]);

      const campaignParticipations = await knex
        .select('userId')
        .from('campaign-participations')
        .whereIn('id', [campaignParticipationId1, campaignParticipationId2]);
      expect(campaignParticipations).to.deep.equal([{ userId: null }, { userId: null }]);
    });
  });
});
