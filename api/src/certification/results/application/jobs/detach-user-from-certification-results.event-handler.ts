import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { AnonymizeUserEvent } from '../../../../shared/domain/events/AnonymizeUserEvent.js';
import { usecases } from '../../domain/usecases/index.js';

export class DetachUserFromCertificationResultsEventHandler extends EventHandler {
  constructor() {
    super('anonymize-user.certification-results.event-queue', AnonymizeUserEvent.eventName, {
      description: "À l'anonymisation d'un compte Pix, détache le compte utilisateur de ses résultats de certification",
      team: JobTeam.CERTIFICATION,
      isIdempotent: true,
    });
  }

  async handle({ data }: { data: { userId: number } }) {
    await usecases.detachUserFromCertificationResults({ userId: data.userId });
  }
}
