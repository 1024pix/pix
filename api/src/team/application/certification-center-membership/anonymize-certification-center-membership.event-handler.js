import { EventHandler } from '../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../../shared/domain/events/AnonymizeUsersEvent.js';
import { JobConcurrency } from '../../../shared/infrastructure/jobs/default-config.js';
import { anonymizeGeneralizeDate } from '../../../shared/infrastructure/utils/date-utils.ts';
import { logger } from '../../../shared/infrastructure/utils/logger.js';
import { certificationCenterMembershipRepository } from '../../infrastructure/repositories/certification-center-membership.repository.js';

export class AnonymizeCertificationCenterMembershipEventHandler extends EventHandler {
  constructor() {
    super('anonymize-users.certification-center-membership.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, généralise la date de dernier accès de ses rattachements à des centres de certification et les désactive.",
      team: JobTeam.ACQUISITION,
      isIdempotent: true,
      localConcurrency: JobConcurrency.LOW,
    });
  }

  get legacyName() {
    return 'anonymize-user.certification-center-membership.event-queue';
  }

  async handle({ data, dependencies = { certificationCenterMembershipRepository } }) {
    const event = new AnonymizeUsersEvent(data);

    for (const userId of event.userIds) {
      try {
        const certificationCenterMemberships =
          await dependencies.certificationCenterMembershipRepository.findByUserId(userId);

        for (const membership of certificationCenterMemberships) {
          const anonymizedCertificationCenterMembershipLastAccessedAt = anonymizeGeneralizeDate(
            membership.lastAccessedAt,
          );
          await dependencies.certificationCenterMembershipRepository.updateLastAccessedAt({
            certificationCenterMembershipId: membership.id,
            lastAccessedAt: anonymizedCertificationCenterMembershipLastAccessedAt,
          });
        }

        await dependencies.certificationCenterMembershipRepository.disableMembershipsByUserId({
          userId,
          updatedByUserId: event.updatedByUserId,
        });
      } catch (err) {
        logger.error(
          { event: 'anonymize-users', err, userId },
          'error while detaching user’s certification center membership’s',
        );
      }
    }
  }
}
