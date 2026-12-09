import {
  ORGANIZATION_LEARNER_PARTICIPATION_STATUSES,
  ORGANIZATION_LEARNER_PARTICIPATION_TYPES,
} from '../../../../../src/quest/domain/constants.js';
import { OrganizationLearnerParticipation } from '../../../../../src/quest/domain/models/combined-course-participations/entities/OrganizationLearnerParticipation.ts';

function buildOrganizationLearnerParticipation({
  id = 1,
  organizationLearnerId = 1,
  createdAt = new Date(),
  updatedAt = new Date(),
  completedAt = null,
  deletedAt = null,
  deletedBy = null,
  status = ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.NOT_STARTED,
  type = ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
  referenceId = referenceId,
} = {}) {
  return new OrganizationLearnerParticipation({
    id,
    organizationLearnerId,
    createdAt,
    updatedAt,
    completedAt,
    deletedAt,
    deletedBy,
    status,
    type,
    referenceId,
  });
}

export { buildOrganizationLearnerParticipation };
