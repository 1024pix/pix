import { EventHandler } from '../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../shared/domain/events/AnonymizeUsersEvent.js';
import { JobConcurrency } from '../../shared/infrastructure/jobs/default-config.js';
import { logger } from '../../shared/infrastructure/utils/logger.js';
import * as userAcceptanceRepository from '../infrastructure/repositories/user-acceptance.repository.js';

export class RemoveLegalDocumentByUsersEventHandler extends EventHandler {
  constructor() {
    super('anonymize-users.legal-documents.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, supprime ses acceptations de documents légaux (CGU, politique de confidentialité).",
      team: JobTeam.ACCES,
      isIdempotent: true,
      localConcurrency: JobConcurrency.LOW,
    });
  }

  get legacyName() {
    return 'anonymize-user.legal-documents.event-queue';
  }

  async handle({ data, dependencies = { userAcceptanceRepository } }) {
    const event = new AnonymizeUsersEvent(data);
    for (const userId of event.userIds) {
      try {
        await dependencies.userAcceptanceRepository.removeAllByUserId(userId);
      } catch (err) {
        logger.error({ event: 'anonymize-users', err, userId }, 'error while removing user’s legal documents');
      }
    }
  }
}
