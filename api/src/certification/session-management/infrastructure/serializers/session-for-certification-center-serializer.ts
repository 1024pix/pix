import type { SessionForCertificationCenter } from '../../domain/read-models/SessionForCertificationCenter.ts';

export function serialize(session: SessionForCertificationCenter) {
  return {
    data: {
      type: 'session-for-certification-centers',
      id: String(session.id),
      attributes: {
        'certification-center-id': session.certificationCenterId,
        address: session.address,
        room: session.room,
        date: session.date,
        time: session.time,
        examiner: session.examiner,
        description: session.description,
        'access-code': session.accessCode,
        'invigilator-password': session.invigilatorPassword,
        version: session.version,
        status: session.status,
        'has-some-clea-acquired': session.hasSomeCleaAcquired,
      },
    },
  };
}
