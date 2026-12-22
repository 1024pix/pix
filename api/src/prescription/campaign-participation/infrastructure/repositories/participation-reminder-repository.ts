import {
  ORGANIZATION_LEARNER_PARTICIPATION_STATUSES,
  ORGANIZATION_LEARNER_PARTICIPATION_TYPES,
} from '../../../../quest/domain/constants.js';
import { ORGANIZATION_FEATURE } from '../../../../shared/constants.js';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CampaignParticipationStatuses, CampaignTypes } from '../../../shared/domain/constants.ts';
import type { UserToRemind } from '../../domain/read-models/UserToRemind.ts';

export const findUsersWithCampaignParticipationToRemind = async function (currentDate: Date): Promise<UserToRemind[]> {
  const knexConn = DomainTransaction.getConnection();

  return await knexConn('campaign-participations')
    .select<UserToRemind[]>('users.id', 'users.firstName', 'users.lastName', 'users.email', 'users.locale')
    .join('campaigns', 'campaigns.id', 'campaign-participations.campaignId')
    .join(
      'view-active-organization-learners',
      'view-active-organization-learners.id',
      'campaign-participations.organizationLearnerId',
    )
    .join('users', 'users.id', 'view-active-organization-learners.userId')
    .join(
      'organization-features',
      'organization-features.organizationId',
      'view-active-organization-learners.organizationId',
    )
    .join('features', 'features.id', 'organization-features.featureId')
    .where('campaign-participations.status', CampaignParticipationStatuses.STARTED)
    .whereNull('campaign-participations.deletedAt')
    .whereNot('campaigns.type', CampaignTypes.PROFILES_COLLECTION)
    .whereNull('campaigns.archivedAt')
    .whereBetween('campaign-participations.createdAt', [
      knexConn.raw(`?::date - INTERVAL '11 days'`, currentDate),
      knexConn.raw(`?::date - INTERVAL '5 days'`, currentDate),
    ])
    .whereNotNull('users.email')
    .where('view-active-organization-learners.isDisabled', false)
    .where('features.key', ORGANIZATION_FEATURE.PARTICIPATION_REMINDER.key);
};

export const findUsersWithCombinedCourseParticipationToRemind = async function (
  currentDate: Date,
): Promise<UserToRemind[]> {
  const knexConn = DomainTransaction.getConnection();

  return await knexConn('organization_learner_participations')
    .select<UserToRemind[]>('users.id', 'users.firstName', 'users.lastName', 'users.email', 'users.locale')
    .join(
      'view-active-organization-learners',
      'view-active-organization-learners.id',
      'organization_learner_participations.organizationLearnerId',
    )
    .join('users', 'users.id', 'view-active-organization-learners.userId')
    .join(
      'organization-features',
      'organization-features.organizationId',
      'view-active-organization-learners.organizationId',
    )
    .join('features', 'features.id', 'organization-features.featureId')
    .where('organization_learner_participations.type', ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE)
    .where('organization_learner_participations.status', ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED)
    .whereNull('organization_learner_participations.deletedAt')
    .whereBetween('organization_learner_participations.createdAt', [
      knexConn.raw(`?::date - INTERVAL '11 days'`, currentDate),
      knexConn.raw(`?::date - INTERVAL '5 days'`, currentDate),
    ])
    .whereNotNull('users.email')
    .where('view-active-organization-learners.isDisabled', false)
    .where('features.key', ORGANIZATION_FEATURE.PARTICIPATION_REMINDER.key);
};
