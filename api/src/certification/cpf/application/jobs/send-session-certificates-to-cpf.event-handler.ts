import path from 'node:path';

import { config } from '../../../../../config/config.js';
import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import {
  SessionPublishedEvent,
  type SessionPublishedEventProps,
} from '../../../../shared/domain/events/SessionPublishedEvent.ts';
import { addCorrelationInfo } from '../../../../shared/infrastructure/execution-context-manager.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { sftpClient } from '../../../../shared/infrastructure/utils/sftp/sftp-client.ts';
import { usecases } from '../../domain/usecases/index.js';
import { serializeCreationFlux } from '../../infrastructure/serializers/xml/creation-flux-serializer.ts';

export class SendSessionCertificatesToCpfEventHandler extends EventHandler {
  constructor() {
    super('session-published.cpf.event-queue', SessionPublishedEvent.eventName, {
      description:
        "À la publication d'une session, sélectionne les certifications à déclarer au SI-CPF, produit le fichier XML, le dépose sur le serveur SFTP de la Caisse des dépôts et garde la trace des envois.",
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

    let remotePath: string | null = null;
    if (cpfBatchCreation.validatedResults.length > 0) {
      const { remoteDirectory, ...connection } = config.cpf.sftp;
      const timestamp = toCompactUtcTimestamp(new Date(event.payload.publishedAt));
      remotePath = path.posix.join(remoteDirectory, `EXTPC5GIPPICS_${jobId}_${timestamp}.xml`);
      await sftpClient.uploadFile({ connection, content: serializeCreationFlux(cpfBatchCreation), remotePath });
    }
    await usecases.recordCpfSendings({ cpfBatchCreation, sentAt: new Date() });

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
  }
}

// 2026-11-15T09:00:00.000Z → 20261115090000
function toCompactUtcTimestamp(date: Date): string {
  return date.toISOString().slice(0, 19).replace(/\D/g, '');
}
