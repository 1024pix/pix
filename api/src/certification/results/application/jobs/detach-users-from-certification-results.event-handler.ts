import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../../shared/domain/events/AnonymizeUsersEvent.js';
import { JobConcurrency } from '../../../../shared/infrastructure/jobs/default-config.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { usecases } from '../../domain/usecases/index.js';

export class DetachUsersFromCertificationResultsEventHandler extends EventHandler {
  constructor() {
    super('anonymize-users.certification-results.event-queue', AnonymizeUsersEvent.eventName, {
      description: "À l'anonymisation d'un compte Pix, détache le compte utilisateur de ses résultats de certification",
      team: JobTeam.CERTIFICATION,
      isIdempotent: true,
      localConcurrency: JobConcurrency.LOW,
    });
  }

  get legacyName() {
    return 'anonymize-user.certification-results.event-queue';
  }

  async handle({ data }: { data: ConstructorParameters<typeof AnonymizeUsersEvent>[0] }) {
    const event = new AnonymizeUsersEvent(data);
    for (const userId of event.userIds) {
      try {
        await usecases.detachUserFromCertificationResults({ userId });
      } catch (err) {
        logger.error({ event: 'anonymize-users', err, userId }, 'error while detaching user’s certification results');
      }
    }
  }
}
