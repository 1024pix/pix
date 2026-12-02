import {
  OrganizationLearnerParticipationStatuses,
  OrganizationLearnerParticipationTypes,
} from '../../../../quest/domain/models/combined-course-participations/entities/OrganizationLearnerParticipation.js';
import { ORGANIZATION_FEATURE } from '../../../../shared/constants.js';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CampaignParticipationStatuses } from '../../../shared/domain/constants.ts';
import { UserToRemind } from '../../domain/read-models/UserToRemind.js';

const findCampaignParticipantsToRemind = async function ({ currentDate }) {
  const knexConn = DomainTransaction.getConnection();

  const participants = await knexConn('campaign-participations')
    .select('users.id', 'users.firstName', 'users.lastName', 'users.email')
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
    .whereBetween('campaign-participations.createdAt', [
      knexConn.raw(`?::date - INTERVAL '11 days'`, currentDate),
      knexConn.raw(`?::date - INTERVAL '5 days'`, currentDate),
    ])
    .whereNotNull('users.email')
    .where('view-active-organization-learners.isDisabled', false)
    .where('features.key', ORGANIZATION_FEATURE.PARTICIPATION_REMINDER.key);

  return participants.map((participant) => new UserToRemind(participant));
};

export { findCampaignParticipantsToRemind };
