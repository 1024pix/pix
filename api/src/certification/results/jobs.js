import { DetachOrganizationLearnersFromCertificationResultsEventHandler } from './application/jobs/detach-organization-learners-from-certification-results.event-handler.ts';
import { DetachUserFromCertificationResultsEventHandler } from './application/jobs/detach-user-from-certification-results.event-handler.ts';

export const certificationResultsJobControllers = [
  DetachOrganizationLearnersFromCertificationResultsEventHandler,
  DetachUserFromCertificationResultsEventHandler,
];
