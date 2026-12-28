import type { UUID } from 'node:crypto';

import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import type { DeletedCertificationResult } from '../../../../shared/domain/events/CertificationResultsDeletedEvent.ts';
import { DeletedResult } from '../../domain/models/DeletedResult.ts';

type CertificationCourseRow = Omit<ConstructorParameters<typeof DeletedResult>[0], 'idTechnique'> & {
  certificationCourseId: number;
};

/**
 * The certification_results are already deleted: the holders are read from the data they were built from,
 * see certification-result-source-data-repository.ts
 */
export async function find(deletedCertificationResults: DeletedCertificationResult[]): Promise<DeletedResult[]> {
  const idTechniqueByCertificationCourseId = new Map<number, UUID>();
  for (const { certificationCourseId, certificationResultId } of deletedCertificationResults) {
    if (certificationCourseId !== null) {
      idTechniqueByCertificationCourseId.set(certificationCourseId, certificationResultId);
    }
  }

  const knexConn = DomainTransaction.getConnection();
  const rows = await knexConn('certification-courses')
    .select<CertificationCourseRow[]>(
      'certification-courses.id as certificationCourseId',
      'certification-courses.createdAt as startedAt',
      'certification-courses.lastName as nomNaissance',
      'certification-courses.firstName as prenom1',
      'organization-learners.middleName as prenom2',
      'organization-learners.thirdName as prenom3',
      'certification-courses.birthdate',
      'certification-courses.birthINSEECode',
      'certification-courses.birthPostalCode',
    )
    .leftJoin('certification-candidates', 'certification-candidates.id', 'certification-courses.candidateId')
    .leftJoin('organization-learners', function () {
      this.on('organization-learners.id', 'certification-candidates.organizationLearnerId').andOnNull(
        'organization-learners.deletedAt',
      );
    })
    .whereIn('certification-courses.id', [...idTechniqueByCertificationCourseId.keys()])
    .orderBy('certification-courses.id');

  return rows.map(
    ({ certificationCourseId, ...row }) =>
      new DeletedResult({
        ...row,
        idTechnique: idTechniqueByCertificationCourseId.get(certificationCourseId) as UUID,
      }),
  );
}
