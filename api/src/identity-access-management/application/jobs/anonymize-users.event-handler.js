import { EventHandler } from '../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { JobConcurrency } from '../../../shared/infrastructure/jobs/default-config.js';
import { logger } from '../../../shared/infrastructure/utils/logger.js';
import { usecases } from '../../domain/usecases/index.js';

export class AnonymizeUsersEventHandler extends EventHandler {
  constructor() {
    super('anonymize-users.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, anonymise son compte : données personnelles, méthodes d'authentification et données associées gérées par le contexte identité.",
      team: JobTeam.ACCES,
      isIdempotent: true,
      localConcurrency: JobConcurrency.LOW,
    });
  }

  get legacyName() {
    return 'anonymize-user.event-queue';
  }

  async handle({ data, dependencies = { usecases } }) {
    const event = new AnonymizeUsersEvent(data);
    for (const userId of event.userIds) {
      try {
        await dependencies.usecases.anonymizeUser({ userId, updatedByUserId: event.updatedByUserId });
      } catch (err) {
        logger.error({ event: 'anonymize-users', err, userId }, 'error while anonymizing user');
      }
    }
  }
}
