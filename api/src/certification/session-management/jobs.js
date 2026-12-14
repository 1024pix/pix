import { PublishSessionJobController } from './application/publish-session-job-controller.js';
import { SendResultsToCleaPrescribersEventHandler } from './application/send-results-to-clea-prescribers.event-handler.js';
import { SendResultsToPrescribersEventHandler } from './application/send-results-to-prescribers.event-handler.js';

export const certificationSessionManagementJobControllers = [
  PublishSessionJobController,
  SendResultsToCleaPrescribersEventHandler,
  SendResultsToPrescribersEventHandler,
];
