import { expect } from 'chai';

import { usecases } from '../../../../../../src/prescription/campaign-participation/domain/usecases/index.js';
import { ComputeCertificabilityJobController } from '../../../../../../src/prescription/learner-management/application/jobs/compute-certificability-job-controller.js';
import { ORGANIZATION_FEATURE } from '../../../../../../src/shared/constants.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';

describe('Integration | UseCases | startCampaignParticipation', function () {
  it('start a new participation', async function () {
    const { id: campaignId } = databaseBuilder.factory.buildCampaign({ type: 'PROFILES_COLLECTION' });
    const { id: userId } = databaseBuilder.factory.buildUser();
    databaseBuilder.factory.learningContent.build({ skills: [] });
    await databaseBuilder.commit();
    const campaignParticipation = { campaignId };

    const { campaignParticipation: startedParticipation } = await DomainTransaction.execute(() => {
      return usecases.startCampaignParticipation({
        userId,
        campaignParticipation,
      });
    });

    expect(startedParticipation).to.deep.include({ userId, campaignId, status: 'STARTED' });
  });

  it('makes the learner non certifiable when the campaign is reset', async function () {
    // given
    const { id: featureId } = databaseBuilder.factory.buildFeature(
      ORGANIZATION_FEATURE.COMPUTE_ORGANIZATION_LEARNER_CERTIFICABILITY,
    );
    const { id: organizationId } = databaseBuilder.factory.buildOrganization();
    databaseBuilder.factory.buildOrganizationFeature({ featureId, organizationId });
    const { id: userId } = databaseBuilder.factory.buildUser();
    const learner = databaseBuilder.factory.buildOrganizationLearner({ userId, organizationId, isCertifiable: true });
    const { id: targetProfileId } = databaseBuilder.factory.buildTargetProfile({
      areKnowledgeElementsResettable: true,
    });
    const { id: campaignId } = databaseBuilder.factory.buildCampaign({
      type: 'ASSESSMENT',
      organizationId,
      targetProfileId,
      multipleSendings: true,
    });
    databaseBuilder.factory.learningContent.build({
      tubes: [{ id: 'tube1', competenceId: 'competence1', skillIds: ['skill1'] }],
      skills: [{ id: 'skill1', competenceId: 'competence1', tubeId: 'tube1', status: 'actif', level: 1 }],
    });
    databaseBuilder.factory.buildCampaignSkill({ campaignId, skillId: 'skill1' });
    databaseBuilder.factory.buildTargetProfileTube({ targetProfileId, tubeId: 'tube1' });
    databaseBuilder.factory.buildCampaignParticipation({
      campaignId,
      userId,
      organizationLearnerId: learner.id,
      status: 'SHARED',
    });
    databaseBuilder.factory.buildKnowledgeElement({
      userId,
      skillId: 'skill1',
      competenceId: 'competence1',
      createdAt: new Date('2023-01-01'),
    });
    await databaseBuilder.commit();

    // when
    await usecases.startCampaignParticipation({ userId, campaignParticipation: { campaignId, isReset: true } });

    // then
    await expect('ComputeCertificabilityJob').to.have.been.performed.withJobPayload({
      organizationLearnerIds: [learner.id],
    });

    // and when the scheduled job runs
    await new ComputeCertificabilityJobController().handle({ data: { organizationLearnerIds: [learner.id] } });

    // then
    const { isCertifiable } = await knex('organization-learners').where({ id: learner.id }).first();
    expect(isCertifiable).to.be.false;
  });
});
