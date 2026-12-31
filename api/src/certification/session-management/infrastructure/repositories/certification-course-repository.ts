import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CertificationCourse, type CertificationCourseProps } from '../../domain/models/CertificationCourse.ts';

type CertificationCourseRow = CertificationCourseProps;

export async function get({ id }: { id: number }): Promise<CertificationCourse | null> {
  const certificationCourseRow = await baseQuery()
    .where('certification-courses.id', id)
    .first<CertificationCourseRow | undefined>();

  return toDomain(certificationCourseRow);
}

export async function findByCertificationCandidateId({
  certificationCandidateId,
}: {
  certificationCandidateId: number;
}): Promise<CertificationCourse | null> {
  const certificationCourseRow = await baseQuery()
    .where('certification-courses.candidateId', certificationCandidateId)
    .first<CertificationCourseRow | undefined>();

  return toDomain(certificationCourseRow);
}

function baseQuery() {
  const knexConn = DomainTransaction.getConnection();

  return knexConn
    .select({
      id: 'certification-courses.id',
      sessionId: 'certification-courses.sessionId',
      candidateId: 'certification-courses.candidateId',
      version: 'certification-courses.version',
      abortReason: 'certification-courses.abortReason',
      isRejectedForFraud: 'certification-courses.isRejectedForFraud',
      assessmentId: 'assessments.id',
      assessmentState: 'assessments.state',
    })
    .from('certification-courses')
    .leftJoin('assessments', 'assessments.certificationCourseId', 'certification-courses.id');
}

function toDomain(certificationCourseRow: CertificationCourseRow | undefined): CertificationCourse | null {
  if (!certificationCourseRow) {
    return null;
  }

  return new CertificationCourse(certificationCourseRow);
}
