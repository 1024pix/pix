import { DetachOrganizationLearnersFromCertificationResultsEventHandler } from './application/jobs/detach-organization-learners-from-certification-results.event-handler.ts';
import { DetachUsersFromCertificationResultsEventHandler } from './application/jobs/detach-users-from-certification-results.event-handler.ts';
import { SendCleaResultsToReferersEventHandler } from './application/jobs/send-clea-results-to-referers.event-handler.ts';
import { SendResultsToPrescribersEventHandler } from './application/jobs/send-results-to-prescribers.event-handler.ts';

export const certificationResultsJobControllers = [
  DetachOrganizationLearnersFromCertificationResultsEventHandler,
  DetachUsersFromCertificationResultsEventHandler,
  SendCleaResultsToReferersEventHandler,
  SendResultsToPrescribersEventHandler,
];
