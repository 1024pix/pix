import type { UUID } from 'node:crypto';
import { randomUUID } from 'node:crypto';

import { databaseBuffer } from '../database-buffer.ts';

type CpfSendingRow = {
  certificationResultId: UUID;
  status: 'excluded' | 'sent' | 'accepted' | 'rejected';
  exclusionReasons: string[] | null;
  idFlux: string | null;
  sentAt: Date | null;
  processedAt: Date | null;
  rejectionReasons: string[] | null;
  createdAt: Date;
  updatedAt: Date;
};

export function buildCpfSending({
  certificationResultId = randomUUID(),
  status = 'sent',
  exclusionReasons = null,
  idFlux = '6e3c7378-1110-497a-0110-dc405f903ed9',
  sentAt = new Date('2026-01-04'),
  processedAt = null,
  rejectionReasons = null,
  createdAt = new Date('2026-01-04'),
  updatedAt = new Date('2026-01-04'),
}: Partial<CpfSendingRow> = {}): CpfSendingRow {
  const values = {
    certificationResultId,
    status,
    exclusionReasons,
    idFlux,
    sentAt,
    processedAt,
    rejectionReasons,
    createdAt,
    updatedAt,
  };
  databaseBuffer.pushInsertable({
    tableName: 'cpf_sendings',
    // node-postgres turns JS arrays into PostgreSQL arrays, which jsonb columns refuse
    values: {
      ...values,
      exclusionReasons: exclusionReasons && JSON.stringify(exclusionReasons),
      rejectionReasons: rejectionReasons && JSON.stringify(rejectionReasons),
    },
  });
  return values;
}
