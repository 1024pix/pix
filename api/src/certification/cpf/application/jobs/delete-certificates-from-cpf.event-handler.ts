import { EventHandler } from '../../../../shared/application/jobs/event-handler.js';
import { JobTeam } from '../../../../shared/application/jobs/job-controller.js';
import {
  CertificationResultsDeletedEvent,
  type CertificationResultsDeletedEventProps,
} from '../../../../shared/domain/events/CertificationResultsDeletedEvent.ts';
import { addCorrelationInfo } from '../../../../shared/infrastructure/execution-context-manager.js';
import { featureToggles } from '../../../../shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../shared/infrastructure/utils/logger.js';
import { usecases } from '../../domain/usecases/index.js';
import { serializeDeletionFlux } from '../../infrastructure/serializers/xml/deletion-flux-serializer.ts';
import { uploadFlux } from '../../infrastructure/storage/cpf-flux-storage.ts';

export class DeleteCertificatesFromCpfEventHandler extends EventHandler {
  constructor() {
    super('certification-results-deleted.cpf.event-queue', CertificationResultsDeletedEvent.eventName, {
      description:
        "À la suppression de résultats de certification (dépublication d'une session), produit le fichier XML de suppression des certifications déjà déclarées au SI-CPF et le dépose sur le serveur SFTP de la Caisse des dépôts.",
      team: JobTeam.CERTIFICATION,
      isIdempotent: false,
      idempotencyDebt:
        'Une nouvelle exécution après un succès dépose à nouveau le même fichier XML sur le serveur SFTP de la Caisse des dépôts.',
    });
  }

  async handle({ data, jobId }: { data: CertificationResultsDeletedEventProps; jobId: string }) {
    const { sessionId, deletedAt, deletedCertificationResults } = new CertificationResultsDeletedEvent(data).payload;
    addCorrelationInfo('sessionId', sessionId);

    const isSendingToCpfEnabled = (await featureToggles.get('sendCertificatesToCpf')) as boolean;
    if (!isSendingToCpfEnabled) {
      // The certification_results no longer exist: this log is the only way to find which deletions to catch up on
      logger.warn(
        { event: 'cpf-deletion-skipped', sessionId, deletedAt, deletedCertificationResults },
        'Deletion not sent to the CPF: the feature toggle sendCertificatesToCpf is disabled',
      );
      return;
    }

    const { previouslySentCount, notFoundIds, cpfBatchDeletion } = await usecases.deleteCertificatesFromCpf({
      deletedCertificationResults,
      idFlux: jobId,
    });

    let remotePath: string | null = null;
    if (cpfBatchDeletion.validatedResults.length > 0) {
      remotePath = await uploadFlux({
        idFlux: jobId,
        date: new Date(deletedAt),
        content: serializeDeletionFlux(cpfBatchDeletion),
      });
    }

    const summary = {
      event: 'cpf-deletion',
      sessionId,
      idFlux: jobId,
      deletedCount: deletedCertificationResults.length,
      previouslySentCount,
      declaredCount: cpfBatchDeletion.validatedResults.length,
      excludedResults: cpfBatchDeletion.excludedResults.map(({ idTechnique, exclusionReasons }) => ({
        certificationResultId: idTechnique,
        reasons: exclusionReasons,
      })),
      notFoundIds,
      remotePath,
    };
    if (summary.declaredCount < previouslySentCount) {
      logger.warn(summary, 'Some deleted certifications are still known to the CPF: their deletion could not be sent');
    } else if (previouslySentCount === 0) {
      logger.info(summary, 'No deletion to send to the CPF: no deleted certification had been sent');
    } else {
      logger.info(summary, 'Deletion of the certifications of the session sent to the CPF');
    }
  }
}
