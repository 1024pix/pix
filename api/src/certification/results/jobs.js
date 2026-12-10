import { DetachOrganizationLearnersFromCertificationResultsEventHandler } from './application/jobs/detach-organization-learners-from-certification-results.event-handler.ts';
import { DetachUsersFromCertificationResultsEventHandler } from './application/jobs/detach-users-from-certification-results.event-handler.ts';

export const certificationResultsJobControllers = [
  DetachOrganizationLearnersFromCertificationResultsEventHandler,
  DetachUsersFromCertificationResultsEventHandler,
];
