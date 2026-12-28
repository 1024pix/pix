import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import {
  SessionPublishedEvent,
  type SessionPublishedEventProps,
} from '../../../../shared/domain/events/SessionPublishedEvent.ts';
import { addCorrelationInfo } from '../../../../shared/infrastructure/execution-context-manager.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import type { CpfBatch } from '../../domain/models/CpfBatch.ts';
import { CpfSending } from '../../domain/models/CpfSending.ts';
import type { Result } from '../../domain/models/Result.ts';
import { usecases } from '../../domain/usecases/index.js';
import * as cpfSendingRepository from '../../infrastructure/repositories/cpf-sending-repository.ts';
import { serializeCreationFlux } from '../../infrastructure/serializers/xml/creation-flux-serializer.ts';
import { uploadFlux } from '../../infrastructure/storage/cpf-flux-storage.ts';

export class SendSessionCertificatesToCpfEventHandler extends EventHandler {
  constructor() {
    super('session-published.cpf.event-queue', SessionPublishedEvent.eventName, {
      description:
        "À la publication d'une session, sélectionne les certifications à déclarer au SI-CPF, produit le fichier XML, le dépose sur le serveur SFTP de la Caisse des dépôts et garde la trace des envois.",
      team: JobTeam.CERTIFICATION,
      isIdempotent: false,
      idempotencyDebt:
        "Une nouvelle exécution après un succès dépose à nouveau le fichier XML sur le serveur SFTP, puis échoue à l'enregistrement des envois, déjà présents dans `cpf_sendings`.",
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

    let remotePath: string | null = null;
    if (cpfBatchCreation.validatedResults.length > 0) {
      remotePath = await uploadFlux({
        idFlux: jobId,
        date: new Date(event.payload.publishedAt),
        content: serializeCreationFlux(cpfBatchCreation),
      });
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
        remotePath,
      },
      'Certifications of the session sent to the CPF',
    );

    await cpfSendingRepository.save(toCpfSendings(cpfBatchCreation, new Date()));
  }
}

function toCpfSendings({ idFlux, validatedResults, excludedResults }: CpfBatch<Result>, sentAt: Date): CpfSending[] {
  return [
    ...validatedResults.map(({ idTechnique }) => ({
      certificationResultId: idTechnique,
      status: CpfSending.Status.SENT,
      idFlux,
      sentAt,
    })),
    ...excludedResults.map(({ idTechnique, exclusionReasons }) => ({
      certificationResultId: idTechnique,
      status: CpfSending.Status.EXCLUDED,
      exclusionReasons,
    })),
  ];
}
