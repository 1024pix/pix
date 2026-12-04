import { JobController, JobTeam } from '../../../shared/application/jobs/job-controller.js';
import { addCorrelationInfo } from '../../../shared/infrastructure/execution-context-manager.js';
import { PublishSessionJob } from '../domain/models/PublishSessionJob.js';
import { usecases } from '../domain/usecases/index.js';

export class PublishSessionJobController extends JobController {
  constructor() {
    super(PublishSessionJob.name, {
      description:
        "Publie une session de certification lors d'une publication en masse de sessions demandée depuis Pix Admin.",
      team: JobTeam.CERTIFICATION,
      isIdempotent: false,
      idempotencyDebt: 'Une seconde exécution échoue, car la session est déjà publiée.',
    });
  }

  async handle({ data, dependencies = { usecases } }) {
    addCorrelationInfo('sessionId', data.sessionId);
    await dependencies.usecases.publishSession(data);
  }
}
