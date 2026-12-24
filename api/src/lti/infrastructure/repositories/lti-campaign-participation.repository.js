import { DomainTransaction } from '../../../shared/domain/DomainTransaction.js';
import { CampaignParticipationResult } from '../../domain/models/CampaignParticipationResult.js';
import { LtiCampaignParticipation } from '../../domain/models/LtiCampaignParticipation.js';

/**
 * @typedef {typeof import('../../../prescription/campaign-participation/application/api/campaign-participations-api.js')} CampaignParticipationApi
 */

const TABLE_NAME = 'lti_campaign_participations';

export const ltiCampaignParticipationRepository = {
  /**
   * Returns the result of a shared participation: the mastery rate for an assessment campaign,
   * the pix score for a profiles collection campaign, and the reached level by competence.
   *
   * @param {Object} params
   * @param {import('../../domain/models/LtiCampaign.js').LtiCampaign} params.campaign
   * @param {number} params.campaignParticipationId
   * @param {number} params.userId id of the participant
   * @param {string} [params.locale]
   * @param {CampaignParticipationApi} params.campaignParticipationsApi
   * @returns {Promise<CampaignParticipationResult>}
   */
  async getCampaignParticipationResult({
    campaign,
    campaignParticipationId,
    userId,
    locale,
    campaignParticipationsApi,
  }) {
    const result = campaign.isProfilesCollection
      ? await campaignParticipationsApi.getProfilesCollectionParticipationResult({
          userId,
          campaignId: campaign.id,
          locale,
        })
      : await campaignParticipationsApi.getAssessmentCampaignParticipationResult({ campaignParticipationId, locale });

    return new CampaignParticipationResult({
      campaignParticipationId: result.id,
      masteryRate: result.masteryRate,
      pixScore: result.pixScore,
      competences: result.levelsPerCompetence.map((competence) => ({
        id: competence.id,
        index: competence.index,
        name: competence.name,
        maxLevel: competence.maxLevel,
        reachedLevel: competence.meanLevel,
      })),
    });
  },

  /**
   * @param {LtiCampaignParticipation} args
   * @returns {Promise<void>}
   */
  async save({ clientId, platformUserSub, campaignParticipationId, assignmentAndGradeService, resourceLink }) {
    const knexConn = DomainTransaction.getConnection();

    await knexConn
      .insert({ clientId, platformUserSub, campaignParticipationId, assignmentAndGradeService, resourceLink })
      .into(TABLE_NAME)
      .onConflict('campaignParticipationId')
      .ignore();
  },

  /**
   *
   * @param {Object} params
   * @param {number} params.campaignParticipationId
   * @returns {Promise<LtiCampaignParticipation> | null}
   */
  async getByCampaignParticipationId({ campaignParticipationId }) {
    const knexConn = DomainTransaction.getConnection();
    const result = await knexConn(TABLE_NAME).where({ campaignParticipationId }).first();
    if (!result) {
      return null;
    }
    return new LtiCampaignParticipation(result);
  },
};
