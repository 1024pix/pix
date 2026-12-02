import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CandidateIdentity } from '../../domain/models/CandidateIdentity.ts';

type CandidateIdentityRow = {
  certificationCourseId: number;
  firstName: string | null;
  lastName: string | null;
  birthdate: string | null;
  sex: string | null;
  birthplace: string | null;
  birthCountry: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
};

export async function get({
  certificationCourseId,
}: {
  certificationCourseId: number;
}): Promise<CandidateIdentity | null> {
  const knexConn = DomainTransaction.getConnection();

  const candidateIdentityRow = await knexConn
    .select({
      certificationCourseId: 'id',
      firstName: 'firstName',
      lastName: 'lastName',
      birthdate: 'birthdate',
      sex: 'sex',
      birthplace: 'birthplace',
      birthCountry: 'birthCountry',
      birthPostalCode: 'birthPostalCode',
      birthINSEECode: 'birthINSEECode',
    })
    .from('certification-courses')
    .where({ id: certificationCourseId })
    .first<CandidateIdentityRow | undefined>();

  if (!candidateIdentityRow) {
    return null;
  }

  return new CandidateIdentity(candidateIdentityRow);
}

export async function save({ candidateIdentity }: { candidateIdentity: CandidateIdentity }): Promise<void> {
  const knexConn = DomainTransaction.getConnection();

  await knexConn('certification-courses')
    .update({
      firstName: candidateIdentity.firstName,
      lastName: candidateIdentity.lastName,
      birthdate: candidateIdentity.birthdate,
      sex: candidateIdentity.sex,
      birthplace: candidateIdentity.birthplace,
      birthCountry: candidateIdentity.birthCountry,
      birthPostalCode: candidateIdentity.birthPostalCode,
      birthINSEECode: candidateIdentity.birthINSEECode,
      updatedAt: knexConn.fn.now(),
    })
    .where({ id: candidateIdentity.certificationCourseId });
}
