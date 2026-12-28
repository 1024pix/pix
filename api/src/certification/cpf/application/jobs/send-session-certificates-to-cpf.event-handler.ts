import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import {
  SessionPublishedEvent,
  type SessionPublishedEventProps,
} from '../../../../shared/domain/events/SessionPublishedEvent.ts';
import { addCorrelationInfo } from '../../../../shared/infrastructure/execution-context-manager.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { usecases } from '../../domain/usecases/index.js';
import { serializeCreationFlux } from '../../infrastructure/serializers/xml/creation-flux-serializer.ts';

export class SendSessionCertificatesToCpfEventHandler extends EventHandler {
  constructor() {
    super('session-published.cpf.event-queue', SessionPublishedEvent.eventName, {
      description:
        "À la publication d'une session, sélectionne les certifications à déclarer au SI-CPF et produit le fichier XML, sans l'envoyer pour l'instant.",
      team: JobTeam.CERTIFICATION,
      isIdempotent: true,
    });
  }

  async handle({ data, jobId }: { data: SessionPublishedEventProps; jobId: string }) {
    const isSendingToCpfEnabled = (await featureToggles.get('sendCertificatesToCpf')) as boolean;
    if (!isSendingToCpfEnabled) return;

    const event = new SessionPublishedEvent(data);
    const sessionId = event.payload.sessionId;
    addCorrelationInfo('sessionId', sessionId);
    const { publishedCount, outOfScopeCount, cpfBatchCreation } = await usecases.sendSessionCertificatesToCpf({
      sessionId,
      idFlux: jobId,
    });

    let xmlLineCount = 0;
    if (cpfBatchCreation.validatedResults.length > 0) {
      const xml = serializeCreationFlux(cpfBatchCreation);
      xmlLineCount = xml.split('\n').length;
    }

    logger.info(
      {
        event: 'cpf-sending',
        sessionId,
        idFlux: jobId,
        publishedCount,
        outOfScopeCount,
        declaredCount: cpfBatchCreation.validatedResults.length,
        excludedResults: cpfBatchCreation.excludedResults.map(({ idTechnique, exclusionReasons }) => ({
          certificationResultId: idTechnique,
          reasons: exclusionReasons,
        })),
        xmlLineCount,
      },
      'Certifications of the session selected for the CPF',
    );
  }
}
