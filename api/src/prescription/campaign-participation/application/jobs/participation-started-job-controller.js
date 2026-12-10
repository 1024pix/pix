import { JobController, JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { JobConcurrency } from '../../../../shared/infrastructure/jobs/default-config.js';
import { ParticipationStartedJob } from '../../domain/models/ParticipationStartedJob.js';
import { usecases } from '../../domain/usecases/index.js';

export class ParticipationStartedJobController extends JobController {
  constructor() {
    super(ParticipationStartedJob.name, {
      description:
        "Notifie France Travail (Pôle emploi) du démarrage d'une participation à une campagne, si l'organisation est France Travail.",
      team: JobTeam.PRESCRIPTION,
      isIdempotent: false,
      idempotencyDebt: 'Chaque exécution enregistre un nouvel envoi à France Travail pour la même participation.',
      localConcurrency: JobConcurrency.HIGH,
    });
  }

  async handle({ data }) {
    const { campaignParticipationId } = data;

    await usecases.sendStartedParticipationResultsToPoleEmploi({ campaignParticipationId });
  }
}
