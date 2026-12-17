import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../../shared/domain/events/AnonymizeUsersEvent.js';
import { JobConcurrency } from '../../../../shared/infrastructure/jobs/default-config.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { usecases } from '../../domain/usecases/index.js';

export class AnonymizeLearnersAndCampaignParticipationsEventHandler extends EventHandler {
  constructor() {
    super('anonymize-users.learners-and-campaign-participations.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, anonymise ses prescrits (organization learners) et ses participations aux campagnes.",
      team: JobTeam.PRESCRIPTION,
      isIdempotent: true,
      localConcurrency: JobConcurrency.LOW,
    });
  }

  get legacyName() {
    return 'anonymize-user.learners-and-campaign-participations.event-queue';
  }

  async handle({ data, dependencies = { usecases } }) {
    const event = new AnonymizeUsersEvent(data);
    for (const userId of event.userIds) {
      try {
        await dependencies.usecases.anonymizeUser({ userId });
      } catch (err) {
        logger.error(
          { event: 'anonymize-users', err, userId },
          'error while detaching user’s learners and participations',
        );
      }
    }
  }
}
