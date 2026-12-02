import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CertificationCourse } from '../../domain/models/CertificationCourse.js';

type CertificationCourseRow = {
  id: number;
  sessionId: number;
  version: number;
  updatedAt: Date;
  abortReason: string | null;
  isRejectedForFraud: boolean;
  assessmentId: number;
  assessmentState: string;
};

export async function get({ id }: { id: number }): Promise<CertificationCourse | null> {
  const knexConn = DomainTransaction.getConnection();

  const certificationCourseRow = await knexConn
    .select({
      id: 'certification-courses.id',
      sessionId: 'certification-courses.sessionId',
      version: 'certification-courses.version',
      updatedAt: 'certification-courses.updatedAt',
      abortReason: 'certification-courses.abortReason',
      isRejectedForFraud: 'certification-courses.isRejectedForFraud',
      assessmentId: 'assessments.id',
      assessmentState: 'assessments.state',
    })
    .from('certification-courses')
    .leftJoin('assessments', 'assessments.certificationCourseId', 'certification-courses.id')
    .where('certification-courses.id', id)
    .first<CertificationCourseRow | undefined>();

  if (!certificationCourseRow) {
    return null;
  }

  return new CertificationCourse(certificationCourseRow);
}
