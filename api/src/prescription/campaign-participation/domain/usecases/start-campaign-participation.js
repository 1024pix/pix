import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { KnowledgeElement } from '../../../../shared/domain/models/KnowledgeElement.js';
import { LtiCampaignParticipationEvent } from '../events/LtiCampaignParticipationEvent.ts';
import { ParticipationStartedJob } from '../models/ParticipationStartedJob.js';

export const startCampaignParticipation = async ({
  campaignParticipation,
  userId,
  ltiCampaignParticipation,
  campaignRepository,
  assessmentRepository,
  knowledgeElementRepository,
  campaignParticipantRepository,
  campaignParticipationRepository,
  competenceEvaluationRepository,
  participationStartedJobRepository,
  eventJobPublisherService,
  creditsApi,
}) => {
  const campaignParticipant = await campaignParticipantRepository.get({
    userId,
    campaignId: campaignParticipation.campaignId,
  });

  campaignParticipant.start({
    participantExternalId: campaignParticipation.participantExternalId,
    isReset: campaignParticipation.isReset,
  });

  const createdCampaignParticipation = await DomainTransaction.execute(async () => {
    const campaignParticipationId = await campaignParticipantRepository.save({ campaignParticipant });

    const createdCampaignParticipation = await campaignParticipationRepository.get(campaignParticipationId);

    const areKnowledgeElementsResettable = await campaignRepository.areKnowledgeElementsResettable({
      id: campaignParticipation.campaignId,
    });

    if (areKnowledgeElementsResettable && campaignParticipation.isReset) {
      await _resetCampaignParticipation({
        campaignParticipation,
        userId,
        assessmentRepository,
        campaignRepository,
        competenceEvaluationRepository,
        knowledgeElementRepository,
      });
    }

    await creditsApi.consumeCredit({
      organizationLearnerId: createdCampaignParticipation.organizationLearnerId,
      organizationId: campaignParticipant.campaignToStartParticipation.organizationId,
    });

    return createdCampaignParticipation;
  });

  await participationStartedJobRepository.performAsync(
    new ParticipationStartedJob({ campaignParticipationId: createdCampaignParticipation.id }),
  );

  if (ltiCampaignParticipation) {
    startLtiCampaignParticipation({
      ltiCampaignParticipation,
      campaignParticipation: createdCampaignParticipation,
      eventJobPublisherService,
    });
  }

  return {
    campaignParticipation: createdCampaignParticipation,
  };
};

async function _resetCampaignParticipation({
  campaignParticipation,
  userId,
  assessmentRepository,
  campaignRepository,
  competenceEvaluationRepository,
  knowledgeElementRepository,
}) {
  const skills = await campaignRepository.findAllSkills({
    campaignId: campaignParticipation.campaignId,
  });
  const skillIds = skills.map(({ id }) => id);
  const competenceIds = skills.map(({ competenceId }) => competenceId);

  const knowledgeElements = await knowledgeElementRepository.findUniqByUserId({ userId });

  const resetKes = knowledgeElements.filter((ke) => skillIds.includes(ke.skillId)).map(KnowledgeElement.reset);

  await knowledgeElementRepository.batchSave({ knowledgeElements: resetKes });
  const competenceEvaluations = await competenceEvaluationRepository.findByUserId(userId);
  if (!competenceEvaluations) {
    return;
  }

  const assessmentIds = competenceEvaluations
    .filter((competenceEvaluation) => competenceIds.includes(competenceEvaluation.competenceId))
    .map(({ assessmentId }) => assessmentId);
  await assessmentRepository.setAssessmentsAsStarted({ assessmentIds });
}

/**
 * @param {object} args
 * @param {import('../../../../lti/domain/models/LtiCampaignParticipation.js').LtiCampaignParticipation} args.ltiCampaignParticipation
 * @param {import('../models/CampaignParticipation.js').CampaignParticipation} args.campaignParticipation
 * @param {import('../../../../shared/infrastructure/jobs/event-job-publisher-service.js')} args.eventJobPublisherService
 */
async function startLtiCampaignParticipation({
  ltiCampaignParticipation,
  campaignParticipation,
  eventJobPublisherService,
}) {
  if (ltiCampaignParticipation !== campaignParticipation.campaignId) {
    // FIXME log
    return;
  }

  await eventJobPublisherService.publishEvent(
    new LtiCampaignParticipationEvent({
      ltiCampaignParticipation: {
        ...ltiCampaignParticipation,
        campaignParticipationId: campaignParticipation.id,
      },
    }),
  );
}
