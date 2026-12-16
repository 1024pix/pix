import { CampaignParticipationStatuses } from '../../../src/prescription/shared/domain/constants.ts';
import { databaseBuffer } from '../database-buffer.ts';
import { buildCampaign } from './build-campaign.js';
import { buildOrganizationLearner } from './build-organization-learner.js';
import { buildUser } from './build-user.js';

const { SHARED } = CampaignParticipationStatuses;

/**
 * @param {object} [params]
 * @param {number} [params.id]
 * @param {number} [params.campaignId] - Builds a campaign when undefined
 * @param {Date} [params.createdAt]
 * @param {Date|null} [params.sharedAt] - Forced to null when status is not SHARED
 * @param {number|null} [params.userId] - Builds a user when undefined, null for a detached participation
 * @param {number|null} [params.organizationLearnerId] - Builds an organization learner when undefined
 * @param {string|null} [params.participantExternalId]
 * @param {number|null} [params.validatedSkillsCount]
 * @param {number|null} [params.masteryRate]
 * @param {number|null} [params.pixScore]
 * @param {string} [params.status] - One of CampaignParticipationStatuses
 * @param {boolean} [params.isImproved]
 * @param {Date|null} [params.deletedAt]
 * @param {number|null} [params.deletedBy] - Builds a user when deletedAt is set and deletedBy is not
 * @param {boolean|null} [params.isCertifiable]
 */
const buildCampaignParticipation = function ({
  id = databaseBuffer.getNextId(),
  campaignId,
  createdAt = new Date('2020-01-01'),
  sharedAt = new Date('2020-01-02'),
  userId,
  organizationLearnerId,
  participantExternalId,
  validatedSkillsCount,
  masteryRate,
  pixScore,
  status = SHARED,
  isImproved = false,
  deletedAt = null,
  deletedBy = null,
  isCertifiable = null,
} = {}) {
  userId = userId === undefined ? buildUser().id : userId;
  organizationLearnerId =
    organizationLearnerId === undefined ? buildOrganizationLearner({ userId }).id : organizationLearnerId;
  campaignId = campaignId === undefined ? buildCampaign().id : campaignId;
  participantExternalId = participantExternalId ?? `externalId-${id}`;
  const isShared = status === SHARED;
  sharedAt = isShared ? sharedAt : null;

  if (deletedAt && !deletedBy) deletedBy = buildUser().id;

  const values = {
    id,
    campaignId,
    userId,
    organizationLearnerId,
    createdAt,
    sharedAt,
    participantExternalId,
    validatedSkillsCount,
    masteryRate,
    pixScore,
    status,
    isImproved,
    deletedAt,
    deletedBy,
    isCertifiable,
  };
  databaseBuffer.pushInsertable({
    tableName: 'campaign-participations',
    values,
  });

  return {
    id,
    campaignId,
    userId,
    organizationLearnerId,
    createdAt,
    sharedAt,
    participantExternalId,
    validatedSkillsCount,
    masteryRate,
    pixScore,
    status,
    isImproved,
    deletedAt,
    deletedBy,
    isCertifiable,
  };
};

export { buildCampaignParticipation };
