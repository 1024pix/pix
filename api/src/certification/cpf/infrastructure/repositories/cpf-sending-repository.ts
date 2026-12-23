import type { UUID } from 'node:crypto';

import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';

const TABLE_NAME = 'cpf_sendings';
const SENDING_STATUSES = { SENT: 'sent', EXCLUDED: 'excluded' } as const;

type SentCertifications = { certificationResultIds: UUID[]; idFlux: string; sentAt: Date };
type ExcludedCertification = { certificationResultId: UUID; exclusionReasons: string[] };

export async function saveSent({ certificationResultIds, idFlux, sentAt }: SentCertifications): Promise<void> {
  if (certificationResultIds.length === 0) return;
  const knexConn = DomainTransaction.getConnection();

  const rows = certificationResultIds.map((certificationResultId) => ({
    certificationResultId,
    status: SENDING_STATUSES.SENT,
    idFlux,
    sentAt,
    exclusionReasons: null,
    processedAt: null,
    rejectionReasons: null,
    updatedAt: knexConn.fn.now(),
  }));
  await knexConn(TABLE_NAME).insert(rows).onConflict('certificationResultId').merge();
}

export async function saveExcluded(excludedCertifications: ExcludedCertification[]): Promise<void> {
  if (excludedCertifications.length === 0) return;
  const knexConn = DomainTransaction.getConnection();

  const rows = excludedCertifications.map(({ certificationResultId, exclusionReasons }) => ({
    certificationResultId,
    status: SENDING_STATUSES.EXCLUDED,
    exclusionReasons: JSON.stringify(exclusionReasons),
    updatedAt: knexConn.fn.now(),
  }));
  // The other columns are left untouched on conflict: they keep the trace of a previous sending
  await knexConn(TABLE_NAME).insert(rows).onConflict('certificationResultId').merge();
}
