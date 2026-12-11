import { expect } from 'chai';
import sinon from 'sinon';

import { usecases } from '../../../../../../src/prescription/campaign-participation/domain/usecases/index.js';
import { CampaignParticipationStatuses } from '../../../../../../src/prescription/shared/domain/constants.ts';
import { ORGANIZATION_LEARNER_PARTICIPATION_STATUSES } from '../../../../../../src/quest/domain/constants.js';
import { ORGANIZATION_FEATURE } from '../../../../../../src/shared/constants.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Integration | Prescription | Campaign Participation | UseCase | send-participation-reminder-emails', function () {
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
      status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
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
      status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      createdAt: new Date('2026-01-08'),
    });

    await databaseBuilder.commit();
  });

  it('should return as much jobs as users', async function () {
    // when
    await usecases.sendParticipationReminderEmails();

    // then
    await expect('SendEmailJob').to.have.been.performed.withJobsCount(2);
  });

  context(
    'for users with a started participation created between 5 and 11 days ago in an organization with the feature',
    function () {
      it('should send participation reminder emails', async function () {
        // when
        await usecases.sendParticipationReminderEmails();

        // then
        await expect('SendEmailJob').to.have.been.performed.withJobPayloads([
          {
            template: 'test-participation-reminder-template-id',
            from: 'ne-pas-repondre+relance@pix.fr',
            fromName: 'PIX - Ne pas répondre',
            to: 'lili@example.net',
            subject: 'Prêt(e) à reprendre votre parcours ?',
            variables: {
              title: 'Vous avez un parcours à terminer !',
              hello: `Bonjour Lili`,
              content_1:
                'Vous avez récemment commencé un parcours sur la plateforme Pix. Ne vous arrêtez pas en si bon chemin !',
              content_2:
                'Reprenez ce parcours là où vous l’aviez arrêté et continuez à développer vos compétences numériques.',
              content_3: 'Cliquez ci-dessous pour accéder à vos parcours en cours :',
              description: 'Continuez à développer vos compétences numériques sur Pix.',
              action: 'Reprendre mon parcours',
              actionUrl: 'https://app.test.pix.fr/mes-parcours',
            },
          },
          {
            template: 'test-participation-reminder-template-id',
            from: 'ne-pas-repondre+relance@pix.fr',
            fromName: 'PIX - Ne pas répondre',
            to: 'raph@example.net',
            subject: 'Prêt(e) à reprendre votre parcours ?',
            variables: {
              title: 'Vous avez un parcours à terminer !',
              hello: `Bonjour Raphael`,
              content_1:
                'Vous avez récemment commencé un parcours sur la plateforme Pix. Ne vous arrêtez pas en si bon chemin !',
              content_2:
                'Reprenez ce parcours là où vous l’aviez arrêté et continuez à développer vos compétences numériques.',
              content_3: 'Cliquez ci-dessous pour accéder à vos parcours en cours :',
              description: 'Continuez à développer vos compétences numériques sur Pix.',
              action: 'Reprendre mon parcours',
              actionUrl: 'https://app.test.pix.org/mes-parcours?locale=fr-BE',
            },
          },
        ]);
      });
    },
  );
});
