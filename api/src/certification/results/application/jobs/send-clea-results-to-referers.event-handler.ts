import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import { SessionPublishedEvent } from '../../../../shared/domain/events/SessionPublishedEvent.ts';
import { addCorrelationInfo } from '../../../../shared/infrastructure/execution-context-manager.js';
import { usecases } from '../../domain/usecases/index.js';

export class SendCleaResultsToReferersEventHandler extends EventHandler {
  constructor() {
    super('session-published.clea.event-queue', SessionPublishedEvent.eventName, {
      description:
        "À la publication d'une session, envoie par email aux référents CléA des centres concernés les résultats des candidats à la certification CléA numérique.",
      team: JobTeam.CERTIFICATION,
      isIdempotent: false,
      idempotencyDebt: "Chaque exécution renvoie l'email de résultats à tous les référents CléA.",
    });
  }

  async handle({ data }: { data: ConstructorParameters<typeof SessionPublishedEvent>[0] }) {
    const event = new SessionPublishedEvent(data);
    const { sessionId } = event.payload;
    addCorrelationInfo('sessionId', sessionId);
    await usecases.sendCleaResultsToReferers({ sessionId });
  }
}
