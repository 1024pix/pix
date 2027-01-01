import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { KnowledgeElement } from '../../../../shared/domain/models/KnowledgeElement.js';
import { logger, SCOPES } from '../../../../shared/infrastructure/utils/logger.js';
import { LtiCampaignParticipationEvent } from '../events/LtiCampaignParticipationEvent.ts';

export const startCampaignParticipation = async ({
  campaignParticipation,
  userId,
  ltiCampaignParticipationToken,
  campaignRepository,
  assessmentRepository,
  knowledgeElementRepository,
  campaignParticipantRepository,
  campaignParticipationRepository,
  competenceEvaluationRepository,
  eventJobPublisherService,
  creditsApi,
  learnersApi,
}) => {
  const campaignParticipant = await campaignParticipantRepository.get({
    userId,
    campaignId: campaignParticipation.campaignId,
  });

  campaignParticipant.start({
    participantExternalId: campaignParticipation.participantExternalId,
    isReset: campaignParticipation.isReset,
  });

  let hasResetKnowledgeElements = false;

  const createdCampaignParticipation = await DomainTransaction.execute(async () => {
    const campaignParticipationId = await campaignParticipantRepository.save({ campaignParticipant });

    const createdCampaignParticipation = await campaignParticipationRepository.get(campaignParticipationId);

    const areKnowledgeElementsResettable = await campaignRepository.areKnowledgeElementsResettable({
      id: campaignParticipation.campaignId,
    });

    if (areKnowledgeElementsResettable && campaignParticipation.isReset) {
      hasResetKnowledgeElements = await _resetCampaignParticipation({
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

  if (hasResetKnowledgeElements) {
    await learnersApi.scheduleCertificabilityComputation({ userId });
  }

  if (ltiCampaignParticipationToken) {
    await startLtiCampaignParticipation({
      ltiCampaignParticipationToken,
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
  const hasResetKnowledgeElements = resetKes.length > 0;

  const competenceEvaluations = await competenceEvaluationRepository.findByUserId(userId);
  if (!competenceEvaluations) {
    return hasResetKnowledgeElements;
  }

  const assessmentIds = competenceEvaluations
    .filter((competenceEvaluation) => competenceIds.includes(competenceEvaluation.competenceId))
    .map(({ assessmentId }) => assessmentId);
  await assessmentRepository.setAssessmentsAsStarted({ assessmentIds });

  return hasResetKnowledgeElements;
}

/**
 * @param {object} args
 * @param {import('../models/LtiCampaignParticipationToken.ts').LtiCampaignParticipationToken} args.ltiCampaignParticipationToken
 * @param {import('../models/CampaignParticipation.js').CampaignParticipation} args.campaignParticipation
 * @param {import('../../../../shared/infrastructure/jobs/event-job-publisher-service.js')} args.eventJobPublisherService
 */
async function startLtiCampaignParticipation({
  ltiCampaignParticipationToken,
  campaignParticipation,
  eventJobPublisherService,
}) {
  if (ltiCampaignParticipationToken.campaignId !== campaignParticipation.campaignId) {
    logger.warn(
      {
        event: SCOPES.LTI,
        campaignParticipationId: campaignParticipation.id,
        campaignId: ltiCampaignParticipationToken.campaignId,
      },
      'campaign ID in LTI participation token does not match campaign participation',
    );
    return;
  }

  await eventJobPublisherService.publishEvent(
    new LtiCampaignParticipationEvent({
      ...ltiCampaignParticipationToken,
      campaignParticipationId: campaignParticipation.id,
    }),
  );
}
