import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CleaCertifiedCandidate } from '../../domain/read-models/CleaCertifiedCandidate.ts';

type Row = {
  firstName: string;
  lastName: string;
  resultRecipientEmail: string | null;
  birthdate: string;
  birthplace: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
  birthCountry: string | null;
  sex: string | null;
  startedAt: Date;
};

export async function findBySessionId({ sessionId }: { sessionId: number }): Promise<CleaCertifiedCandidate[]> {
  const knexConn = DomainTransaction.getConnection();
  const rows = await knexConn('certification_results')
    .select<Row[]>({
      firstName: 'certification_results.firstName',
      lastName: 'certification_results.lastName',
      resultRecipientEmail: 'certification-candidates.resultRecipientEmail',
      birthdate: 'certification_results.birthdate',
      birthplace: 'certification_results.birthplace',
      birthPostalCode: 'certification_results.birthPostalCode',
      birthINSEECode: 'certification_results.birthINSEECode',
      birthCountry: 'certification_results.birthCountry',
      sex: 'certification_results.sex',
      startedAt: 'certification_results.startedAt',
    })
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .leftJoin('certification-courses', 'certification-courses.id', 'user_certification_results.certificationCourseId')
    .leftJoin('certification-candidates', 'certification-candidates.id', 'certification-courses.candidateId')
    .where('user_certification_results.sessionId', sessionId)
    .where('certification_results.hasAcquiredClea', true)
    .orderBy('certification_results.lastName')
    .orderBy('certification_results.firstName');

  return rows.map((row) => new CleaCertifiedCandidate(row));
}
