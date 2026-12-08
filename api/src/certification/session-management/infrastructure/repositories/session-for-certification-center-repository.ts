import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { ComplementaryCertificationKeys } from '../../../shared/domain/models/ComplementaryCertificationKeys.js';
import { SessionStatus } from '../../../shared/domain/value-objects/SessionStatus.ts';
import { SessionForCertificationCenter } from '../../domain/read-models/SessionForCertificationCenter.ts';

type SessionForCertificationCenterRow = {
  id: number;
  certificationCenterId: number;
  address: string;
  room: string;
  date: string;
  time: string;
  examiner: string;
  description: string | null;
  accessCode: string;
  invigilatorPassword: string;
  version: number;
  finalizedAt: Date | null;
  publishedAt: Date | null;
  assignedCertificationOfficerId: number | null;
  firstCertificationStartedAt: Date | null;
  hasSomeCleaAcquired: boolean;
};

export async function get({ id }: { id: number }): Promise<SessionForCertificationCenter | null> {
  const knexConn = DomainTransaction.getConnection();

  const firstCertificationStartedAt = knexConn('certification-courses')
    .select('createdAt')
    .where('certification-courses.sessionId', knexConn.ref('sessions.id'))
    .orderBy('createdAt', 'asc')
    .limit(1);

  const acquiredCleaOnPublishedSession = knexConn('certification-courses')
    .select(knexConn.raw('1'))
    .innerJoin(
      'complementary-certification-courses',
      'complementary-certification-courses.certificationCourseId',
      'certification-courses.id',
    )
    .innerJoin(
      'complementary-certifications',
      'complementary-certifications.id',
      'complementary-certification-courses.complementaryCertificationId',
    )
    .innerJoin(
      'complementary-certification-course-results',
      'complementary-certification-course-results.complementaryCertificationCourseId',
      'complementary-certification-courses.id',
    )
    .where('certification-courses.sessionId', knexConn.ref('sessions.id'))
    .whereNotNull('sessions.publishedAt')
    .where('complementary-certification-course-results.acquired', true)
    .where('complementary-certifications.key', ComplementaryCertificationKeys.CLEA);

  const sessionRow = await knexConn
    .select({
      id: 'sessions.id',
      certificationCenterId: 'sessions.certificationCenterId',
      address: 'sessions.address',
      room: 'sessions.room',
      date: 'sessions.date',
      time: 'sessions.time',
      examiner: 'sessions.examiner',
      description: 'sessions.description',
      accessCode: 'sessions.accessCode',
      invigilatorPassword: 'sessions.invigilatorPassword',
      version: 'sessions.version',
      finalizedAt: 'sessions.finalizedAt',
      publishedAt: 'sessions.publishedAt',
      assignedCertificationOfficerId: 'sessions.assignedCertificationOfficerId',
      firstCertificationStartedAt,
      hasSomeCleaAcquired: knexConn.raw('EXISTS ?', [acquiredCleaOnPublishedSession]),
    })
    .from('sessions')
    .where('sessions.id', id)
    .first<SessionForCertificationCenterRow | undefined>();

  if (!sessionRow) {
    return null;
  }

  return new SessionForCertificationCenter({
    ...sessionRow,
    sessionStatus: SessionStatus.build(sessionRow),
  });
}
