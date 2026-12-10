import { EventHandler } from '../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../shared/application/jobs/job-controller.js';
import { AnonymizeUsersEvent } from '../../shared/domain/events/AnonymizeUsersEvent.js';
import * as userAcceptanceRepository from '../infrastructure/repositories/user-acceptance.repository.js';

export class RemoveLegalDocumentByUserEventHandler extends EventHandler {
  constructor() {
    super('anonymize-user.legal-documents.event-queue', AnonymizeUsersEvent.eventName, {
      description:
        "À l'anonymisation d'un utilisateur, supprime ses acceptations de documents légaux (CGU, politique de confidentialité).",
      team: JobTeam.ACCES,
      isIdempotent: true,
    });
  }

  get legacyName() {
    return AnonymizeUsersEvent.legacyEventName;
  }

  async handle({ data, dependencies = { userAcceptanceRepository } }) {
    const event = new AnonymizeUsersEvent(data);
    await dependencies.userAcceptanceRepository.removeAllByUserId(event.userId);
  }
}
