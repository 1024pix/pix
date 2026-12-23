import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CpfSending } from '../../domain/models/CpfSending.ts';

const TABLE_NAME = 'cpf_sendings';

export async function save(cpfSendings: CpfSending[]): Promise<void> {
  const knexConn = DomainTransaction.getConnection();
  await knexConn.batchInsert(TABLE_NAME, cpfSendings.map(toRow));
}

function toRow(cpfSending: CpfSending): object {
  if (cpfSending.status === CpfSending.Status.SENT) return cpfSending;
  // node-postgres turns JS arrays into PostgreSQL arrays, which jsonb columns refuse
  return { ...cpfSending, exclusionReasons: JSON.stringify(cpfSending.exclusionReasons) };
}
