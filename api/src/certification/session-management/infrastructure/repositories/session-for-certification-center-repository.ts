import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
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

  const acquiredCleaOnPublishedSession = knexConn('certification_results')
    .select(knexConn.raw('1'))
    .join('user_certification_results', 'user_certification_results.certificationResultId', 'certification_results.id')
    .where('user_certification_results.sessionId', knexConn.ref('sessions.id'))
    .whereNotNull('sessions.publishedAt')
    .where('certification_results.hasAcquiredClea', true);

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
