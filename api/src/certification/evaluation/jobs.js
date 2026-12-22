import { CertificationCompletedJobController } from './application/jobs/certification-completed-job-controller.js';
import { ExportCertificationChallengeCapacitiesJobController } from './application/jobs/export-certification-challenge-capacities-job-controller.ts';
import { ScoreCertificationJobController } from './application/jobs/score-certification-job-controller.js';

export const certificationEvaluationJobControllers = [
  CertificationCompletedJobController,
  ExportCertificationChallengeCapacitiesJobController,
  ScoreCertificationJobController,
];
