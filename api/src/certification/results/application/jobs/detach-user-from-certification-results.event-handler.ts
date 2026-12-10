import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../../shared/domain/events/AnonymizeUsersEvent.js';
import { usecases } from '../../domain/usecases/index.js';

export class DetachUserFromCertificationResultsEventHandler extends EventHandler {
  constructor() {
    super('anonymize-user.certification-results.event-queue', AnonymizeUsersEvent.eventName, {
      description: "À l'anonymisation d'un compte Pix, détache le compte utilisateur de ses résultats de certification",
      team: JobTeam.CERTIFICATION,
      isIdempotent: true,
    });
  }

  get legacyName() {
    return AnonymizeUsersEvent.legacyEventName;
  }

  async handle({ data }: { data: ConstructorParameters<typeof AnonymizeUsersEvent>[0] }) {
    const event = new AnonymizeUsersEvent(data);
    await usecases.detachUserFromCertificationResults({ userId: event.userId });
  }
}
