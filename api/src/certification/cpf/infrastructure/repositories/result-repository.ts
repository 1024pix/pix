import type { UUID } from 'node:crypto';

import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import type { Framework } from '../../../shared/domain/types.ts';
import { Result, type ResultStatus } from '../../domain/models/Result.ts';

const PENDING_STATUS = 'pending';

type ResultRow = {
  idTechnique: UUID;
  algorithmEngineVersion: number;
  status: ResultStatus;
  framework: Framework;
  startedAt: Date;
  deliveredAt: Date;
  pixScore: number | null;
  modaliteAcces: string | null;
  nomNaissance: string | null;
  prenom1: string | null;
  prenom2: string | null;
  prenom3: string | null;
  birthdate: string | null;
  birthINSEECode: string | null;
  birthPostalCode: string | null;
};

export async function findPublishedBySessionId(sessionId: number): Promise<Result[]> {
  const knexConn = DomainTransaction.getConnection();

  const resultRows = await knexConn('certification_results')
    .select<ResultRow[]>(
      'certification_results.id as idTechnique',
      'certification_results.algorithmEngineVersion',
      'certification_results.status',
      'certification_results.framework',
      'certification_results.startedAt',
      'certification_results.deliveredAt',
      'certification_results.pixScore',
      'certification_results.accessModality as modaliteAcces',
      'certification_results.lastName as nomNaissance',
      'certification_results.firstName as prenom1',
      'certification_results.middleName as prenom2',
      'certification_results.thirdName as prenom3',
      'certification_results.birthdate',
      'certification_results.birthINSEECode',
      'certification_results.birthPostalCode',
    )
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .where('user_certification_results.sessionId', sessionId)
    .whereNot('certification_results.status', PENDING_STATUS)
    .orderBy('certification_results.id');

  return resultRows.map((resultRow) => new Result(resultRow));
}
