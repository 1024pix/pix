import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../../shared/domain/events/AnonymizeUsersEvent.js';
import { usecases } from '../../domain/usecases/index.js';

export class AnonymizeLearnersAndCampaignParticipationsEventHandler extends EventHandler {
  constructor() {
    super('anonymize-user.learners-and-campaign-participations.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, anonymise ses prescrits (organization learners) et ses participations aux campagnes.",
      team: JobTeam.PRESCRIPTION,
      isIdempotent: true,
    });
  }

  get legacyName() {
    return AnonymizeUsersEvent.legacyEventName;
  }

  async handle({ data, dependencies = { usecases } }) {
    const event = new AnonymizeUsersEvent(data);
    await dependencies.usecases.anonymizeUser({ userId: event.userId });
  }
}
