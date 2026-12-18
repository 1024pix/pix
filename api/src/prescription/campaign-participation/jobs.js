import { ParticipationResultCalculationJobController } from './application/jobs/participation-result-calculation-job-controller.js';
import { ScheduleSendParticipationReminderJobController } from './application/jobs/schedule-send-participation-reminder-job-controller.ts';

export const campaignParticipationJobControllers = [
  ParticipationResultCalculationJobController,
  ScheduleSendParticipationReminderJobController,
];
