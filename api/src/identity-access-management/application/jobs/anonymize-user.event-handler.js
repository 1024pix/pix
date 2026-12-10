import { EventHandler } from '../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { usecases } from '../../domain/usecases/index.js';

export class AnonymizeUserEventHandler extends EventHandler {
  constructor() {
    super('anonymize-user.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, anonymise son compte : données personnelles, méthodes d'authentification et données associées gérées par le contexte identité.",
      team: JobTeam.ACCES,
      isIdempotent: true,
    });
  }

  get legacyName() {
    return AnonymizeUsersEvent.legacyEventName;
  }

  async handle({ data, dependencies = { usecases } }) {
    const event = new AnonymizeUsersEvent(data);
    await dependencies.usecases.anonymizeUser({ userId: event.userId, updatedByUserId: event.updatedByUserId });
  }
}
