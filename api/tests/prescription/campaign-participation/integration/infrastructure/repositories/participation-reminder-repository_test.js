import { expect } from 'chai';
import sinon from 'sinon';

import * as participationReminderRepository from '../../../../../../src/prescription/campaign-participation/infrastructure/repositories/participation-reminder-repository.ts';
import {
  CampaignParticipationStatuses,
  CampaignTypes,
} from '../../../../../../src/prescription/shared/domain/constants.ts';
import { ORGANIZATION_LEARNER_PARTICIPATION_STATUSES } from '../../../../../../src/quest/domain/constants.js';
import { ORGANIZATION_FEATURE } from '../../../../../../src/shared/constants.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Integration | Prescription | Campaign Participation | Infrastructure | Repository | ParticipationReminder', function () {
  describe('#findUsersWithCampaignParticipationToRemind', function () {
    let featureId;
    let organizationId;
    let user;
    let organizationLearner;
    let campaign;

    beforeEach(async function () {
      featureId = databaseBuilder.factory.buildFeature(ORGANIZATION_FEATURE.PARTICIPATION_REMINDER).id;
      organizationId = databaseBuilder.factory.buildOrganization().id;
      databaseBuilder.factory.buildOrganizationFeature({ organizationId, featureId });
      user = databaseBuilder.factory.buildUser({ firstName: 'Lili', lastName: 'Lala', email: 'lili@example.net' });
      organizationLearner = databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
        userId: user.id,
      });
      campaign = databaseBuilder.factory.buildCampaign({ organizationId });

      await databaseBuilder.commit();
    });

    it('should return participants with a started participation created between 5 and 11 days ago in an organization with the feature', async function () {
      // given
      const recentCampaign = databaseBuilder.factory.buildCampaign({ organizationId });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: recentCampaign.id,
        userId: user.id,
        organizationLearnerId: organizationLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-14'),
      });

      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId: user.id,
        organizationLearnerId: organizationLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.deep.equal([
        { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, locale: user.locale },
      ]);
    });

    it('should not return participants whose participation belongs to an organization without the feature, even if they are learners of another organization with the feature', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;

      const organizationWithFeatureId = databaseBuilder.factory.buildOrganization().id;
      databaseBuilder.factory.buildOrganizationFeature({ organizationId: organizationWithFeatureId, featureId });
      const withOrgaFeatureLearner = databaseBuilder.factory.buildOrganizationLearner({
        organizationId: organizationWithFeatureId,
        userId,
      });
      const withOrgaFeatureCampaignId = databaseBuilder.factory.buildCampaign({
        organizationId: organizationWithFeatureId,
      }).id;
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: withOrgaFeatureCampaignId,
        userId,
        organizationLearnerId: withOrgaFeatureLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-14'),
      });

      const organizationWithoutFeatureId = databaseBuilder.factory.buildOrganization().id;
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        organizationId: organizationWithoutFeatureId,
        userId,
      }).id;
      const campaignId = databaseBuilder.factory.buildCampaign({ organizationId: organizationWithoutFeatureId }).id;
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        userId,
        organizationLearnerId,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants of an organization without the feature', async function () {
      // given
      const otherOrganizationId = databaseBuilder.factory.buildOrganization().id;
      const otherCampaignId = databaseBuilder.factory.buildCampaign({ organizationId: otherOrganizationId }).id;
      const otherOrganizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        organizationId: otherOrganizationId,
      }).id;
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: otherCampaignId,
        userId: user.id,
        organizationLearnerId: otherOrganizationLearnerId,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it(`should not return participants with a SHARED participation`, async function () {
      // given
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId: user.id,
        organizationLearnerId: organizationLearner.id,
        status: CampaignParticipationStatuses.SHARED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a participation to a profiles collection campaign', async function () {
      // given
      const profilesCollectionCampaign = databaseBuilder.factory.buildCampaign({
        organizationId,
        type: CampaignTypes.PROFILES_COLLECTION,
      });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: profilesCollectionCampaign.id,
        userId: user.id,
        organizationLearnerId: organizationLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a participation to an archived campaign', async function () {
      // given
      const archivedCampaign = databaseBuilder.factory.buildCampaign({
        organizationId,
        archivedAt: new Date('2026-01-10'),
      });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: archivedCampaign.id,
        userId: user.id,
        organizationLearnerId: organizationLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a deleted participation', async function () {
      // given
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId: user.id,
        organizationLearnerId: organizationLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
        deletedAt: new Date(),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants whose organization learner is deleted', async function () {
      // given
      const deletedOrganizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
        deletedAt: new Date(),
      }).id;
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId: user.id,
        organizationLearnerId: deletedOrganizationLearnerId,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a participation created less than 5 days ago', async function () {
      // given
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId: user.id,
        organizationLearnerId: organizationLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-11'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a participation created more than 11 days ago', async function () {
      // given
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId: user.id,
        organizationLearnerId: organizationLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-03'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return users without email', async function () {
      // given
      const userWithoutEmail = databaseBuilder.factory.buildUser({ email: null });
      const learnerWithoutEmail = databaseBuilder.factory.buildOrganizationLearner({
        userId: userWithoutEmail.id,
        organizationId,
      });
      const otherCampaign = databaseBuilder.factory.buildCampaign({ organizationId });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: otherCampaign.id,
        userId: userWithoutEmail.id,
        organizationLearnerId: learnerWithoutEmail.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return disabled learners', async function () {
      // given
      const otherUser = databaseBuilder.factory.buildUser();
      const disabledLearner = databaseBuilder.factory.buildOrganizationLearner({
        userId: otherUser.id,
        organizationId,
        isDisabled: true,
      });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId: otherUser.id,
        organizationLearnerId: disabledLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCampaignParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });
  });

  describe('#findUsersWithCombinedCourseParticipationToRemind', function () {
    let featureId;
    let organizationId;
    let user;
    let organizationLearner;
    let combinedCourseId;

    beforeEach(async function () {
      featureId = databaseBuilder.factory.buildFeature(ORGANIZATION_FEATURE.PARTICIPATION_REMINDER).id;
      organizationId = databaseBuilder.factory.buildOrganization().id;
      databaseBuilder.factory.buildOrganizationFeature({ organizationId, featureId });
      user = databaseBuilder.factory.buildUser({ firstName: 'Lili', lastName: 'Lala', email: 'lili@example.net' });
      organizationLearner = databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
        userId: user.id,
      });
      combinedCourseId = 1;

      await databaseBuilder.commit();

      sinon.useFakeTimers({
        now: new Date('2023-01-15'),
        toFake: ['Date'],
      });
    });

    it('should return participants with a started participation created between 5 and 11 days ago in an organization with the feature', async function () {
      // given
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: organizationLearner.id,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-14'),
      });

      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: organizationLearner.id,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.deep.equal([
        { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, locale: user.locale },
      ]);
    });

    it('should not return participants whose participation belongs to an organization without the feature, even if they are learners of another organization with the feature', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;

      const organizationWithFeatureId = databaseBuilder.factory.buildOrganization().id;
      databaseBuilder.factory.buildOrganizationFeature({ organizationId: organizationWithFeatureId, featureId });
      const withOrgaFeatureLearner = databaseBuilder.factory.buildOrganizationLearner({
        organizationId: organizationWithFeatureId,
        userId,
      });
      const withOrgaFeatureCampaignId = databaseBuilder.factory.buildCampaign({
        organizationId: organizationWithFeatureId,
      }).id;
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: withOrgaFeatureCampaignId,
        userId,
        organizationLearnerId: withOrgaFeatureLearner.id,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-14'),
      });

      const organizationWithoutFeatureId = databaseBuilder.factory.buildOrganization().id;
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        organizationId: organizationWithoutFeatureId,
        userId,
      }).id;
      const campaignId = databaseBuilder.factory.buildCampaign({ organizationId: organizationWithoutFeatureId }).id;
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        userId,
        organizationLearnerId,
        status: CampaignParticipationStatuses.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants of an organization without the feature', async function () {
      // given
      const otherOrganizationId = databaseBuilder.factory.buildOrganization().id;
      const otherOrganizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        organizationId: otherOrganizationId,
      }).id;
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: otherOrganizationLearnerId,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a COMPLETED participation', async function () {
      // given
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: organizationLearner.id,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.COMPLETED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a deleted participation', async function () {
      // given
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: organizationLearner.id,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-08'),
        deletedAt: new Date(),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants whose organization learner is deleted', async function () {
      // given
      const deletedOrganizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        organizationId,
        deletedAt: new Date(),
      }).id;
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: deletedOrganizationLearnerId,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a participation created less than 5 days ago', async function () {
      // given
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: organizationLearner.id,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-11'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return participants with a participation created more than 11 days ago', async function () {
      // given
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: organizationLearner.id,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-03'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return users without email', async function () {
      // given
      const userWithoutEmail = databaseBuilder.factory.buildUser({ email: null });
      const learnerWithoutEmail = databaseBuilder.factory.buildOrganizationLearner({
        userId: userWithoutEmail.id,
        organizationId,
      });
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: learnerWithoutEmail.id,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });

    it('should not return disabled learners', async function () {
      // given
      const otherUser = databaseBuilder.factory.buildUser();
      const disabledLearner = databaseBuilder.factory.buildOrganizationLearner({
        userId: otherUser.id,
        organizationId,
        isDisabled: true,
      });
      databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
        combinedCourseId,
        organizationLearnerId: disabledLearner.id,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
        createdAt: new Date('2026-01-08'),
      });
      await databaseBuilder.commit();

      // when
      const participants = await participationReminderRepository.findUsersWithCombinedCourseParticipationToRemind(
        new Date('2026-01-15'),
      );

      // then
      expect(participants).to.be.empty;
    });
  });
});
