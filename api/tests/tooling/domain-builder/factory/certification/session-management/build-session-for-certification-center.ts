import {
  SessionForCertificationCenter,
  type SessionForCertificationCenterProps,
} from '../../../../../../src/certification/session-management/domain/read-models/SessionForCertificationCenter.ts';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';

export function buildSessionForCertificationCenter({
  id = 123,
  certificationCenterId = 456,
  address = '3 rue des églantines',
  room = 'B315',
  date = '2020-01-15',
  time = '15:30:00',
  examiner = 'Ginette',
  description = 'La session se déroule dans le jardin',
  accessCode = 'FMKP39',
  invigilatorPassword = 'PIX123',
  version = 3,
  sessionStatus = new SessionStatus({ status: SESSION_STATUSES.CREATED }),
  hasSomeCleaAcquired = false,
}: Partial<SessionForCertificationCenterProps> = {}): SessionForCertificationCenter {
  return new SessionForCertificationCenter({
    id,
    certificationCenterId,
    address,
    room,
    date,
    time,
    examiner,
    description,
    accessCode,
    invigilatorPassword,
    version,
    sessionStatus,
    hasSomeCleaAcquired,
  });
}
