import { expect } from 'chai';
import sinon from 'sinon';

import { usecases } from '../../../../../../src/prescription/campaign-participation/domain/usecases/index.js';
import { CampaignParticipationStatuses } from '../../../../../../src/prescription/shared/domain/constants.ts';
import { OrganizationLearnerParticipationStatuses } from '../../../../../../src/quest/domain/models/combined-course-participations/entities/OrganizationLearnerParticipation.js';
import { ORGANIZATION_FEATURE } from '../../../../../../src/shared/constants.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Integration | Prescription | Campaign Participation | UseCase | find-users-with-participation-to-remind', function () {
  let featureId;
  let organizationId;
  let user;
  let organizationLearner;
  let campaign;

  beforeEach(async function () {
    featureId = databaseBuilder.factory.buildFeature(ORGANIZATION_FEATURE.PARTICIPATION_REMINDER).id;
    organizationId = databaseBuilder.factory.buildOrganization().id;
    databaseBuilder.factory.buildOrganizationFeature({ organizationId, featureId });
    user = databaseBuilder.factory.buildUser({
      firstName: 'Lili',
      lastName: 'Lala',
      email: 'lili@example.net',
      locale: 'fr-FR',
    });
    organizationLearner = databaseBuilder.factory.buildOrganizationLearner({
      organizationId,
      userId: user.id,
    });
    campaign = databaseBuilder.factory.buildCampaign({ organizationId });

    await databaseBuilder.commit();

    sinon.useFakeTimers({
      now: new Date('2026-01-15'),
      toFake: ['Date'],
    });
  });

  it('should return users with a started participation created between 5 and 11 days ago in an organization with the feature', async function () {
    // given
    databaseBuilder.factory.buildCampaignParticipation({
      campaignId: campaign.id,
      userId: user.id,
      organizationLearnerId: organizationLearner.id,
      status: CampaignParticipationStatuses.STARTED,
      createdAt: new Date('2026-01-08'),
    });

    databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
      combinedCourseId: 1,
      organizationLearnerId: organizationLearner.id,
      status: OrganizationLearnerParticipationStatuses.STARTED,
      createdAt: new Date('2026-01-08'),
    });

    const otherUser = databaseBuilder.factory.buildUser({
      firstName: 'Raphael',
      lastName: 'Capclair',
      email: 'raph@example.net',
      locale: 'fr-BE',
    });
    const otherOrganizationLearner = databaseBuilder.factory.buildOrganizationLearner({
      organizationId,
      userId: otherUser.id,
    });
    databaseBuilder.factory.buildOrganizationLearnerParticipation.ofTypeCombinedCourse({
      combinedCourseId: 2,
      organizationLearnerId: otherOrganizationLearner.id,
      status: OrganizationLearnerParticipationStatuses.STARTED,
      createdAt: new Date('2026-01-08'),
    });

    await databaseBuilder.commit();

    // when
    const usersToRemind = await usecases.findUsersWithParticipationToRemind();

    // then
    expect(usersToRemind).to.deep.members([
      { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email, locale: user.locale },
      {
        id: otherUser.id,
        firstName: otherUser.firstName,
        lastName: otherUser.lastName,
        email: otherUser.email,
        locale: otherUser.locale,
      },
    ]);
  });
});
