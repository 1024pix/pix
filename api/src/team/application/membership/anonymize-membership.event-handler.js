import { EventHandler } from '../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { anonymizeGeneralizeDate } from '../../../shared/infrastructure/utils/date-utils.ts';
import * as membershipRepository from '../../infrastructure/repositories/membership.repository.js';

export class AnonymizeMembershipEventHandler extends EventHandler {
  constructor() {
    super('anonymize-user.membership.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, généralise la date de dernier accès de ses rattachements à des organisations et les désactive.",
      team: JobTeam.ACQUISITION,
      isIdempotent: true,
    });
  }

  get legacyName() {
    return AnonymizeUsersEvent.legacyEventName;
  }

  async handle({ data, dependencies = { membershipRepository } }) {
    // Anonymize last accessed at
    const event = new AnonymizeUsersEvent(data);
    const userMemberships = await dependencies.membershipRepository.findByUserId(event.userId);

    for (const membership of userMemberships) {
      const anonymizedMembershipLastAccessedAt = anonymizeGeneralizeDate(membership.lastAccessedAt);
      await dependencies.membershipRepository.updateLastAccessedAt({
        membershipId: membership.id,
        lastAccessedAt: anonymizedMembershipLastAccessedAt,
      });
    }

    // Disable Memberships
    await dependencies.membershipRepository.disableMembershipsByUserId({
      userId: event.userId,
      updatedByUserId: event.updatedByUserId,
    });
  }
}
