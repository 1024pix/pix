import { EventHandler } from '../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { JobConcurrency } from '../../../shared/infrastructure/jobs/default-config.js';
import { anonymizeGeneralizeDate } from '../../../shared/infrastructure/utils/date-utils.ts';
import { logger } from '../../../shared/infrastructure/utils/logger.js';
import * as membershipRepository from '../../infrastructure/repositories/membership.repository.js';

export class AnonymizeMembershipEventHandler extends EventHandler {
  constructor() {
    super('anonymize-users.membership.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, généralise la date de dernier accès de ses rattachements à des organisations et les désactive.",
      team: JobTeam.ACQUISITION,
      isIdempotent: true,
      localConcurrency: JobConcurrency.LOW,
    });
  }

  get legacyName() {
    return 'anonymize-user.membership.event-queue';
  }

  async handle({ data, dependencies = { membershipRepository } }) {
    const event = new AnonymizeUsersEvent(data);

    for (const userId of event.userIds) {
      try {
        const userMemberships = await dependencies.membershipRepository.findByUserId(userId);

        for (const membership of userMemberships) {
          const anonymizedMembershipLastAccessedAt = anonymizeGeneralizeDate(membership.lastAccessedAt);
          await dependencies.membershipRepository.updateLastAccessedAt({
            membershipId: membership.id,
            lastAccessedAt: anonymizedMembershipLastAccessedAt,
          });
        }

        await dependencies.membershipRepository.disableMembershipsByUserId({
          userId,
          updatedByUserId: event.updatedByUserId,
        });
      } catch (err) {
        logger.error({ event: 'anonymize-users', err, userId }, 'error while detaching user’s memberships');
      }
    }
  }
}
