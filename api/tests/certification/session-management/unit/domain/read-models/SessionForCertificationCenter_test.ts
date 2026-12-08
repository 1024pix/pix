import { expect } from 'chai';

import { SessionForCertificationCenter } from '../../../../../../src/certification/session-management/domain/read-models/SessionForCertificationCenter.ts';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';

describe('Certification | Session-management | Unit | Domain | Read-Models | SessionForCertificationCenter', function () {
  describe('#constructor', function () {
    it('should build a session for certification center', function () {
      // when
      const session = new SessionForCertificationCenter({
        id: 123,
        certificationCenterId: 456,
        address: '3 rue des églantines',
        room: 'B315',
        date: '2020-01-15',
        time: '15:30:00',
        examiner: 'Ginette',
        description: 'La session se déroule dans le jardin',
        accessCode: 'FMKP39',
        invigilatorPassword: 'PIX123',
        version: 3,
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.FINALIZED }),
        hasSomeCleaAcquired: true,
      });

      // then
      expect(session).to.deep.equal({
        id: 123,
        certificationCenterId: 456,
        address: '3 rue des églantines',
        room: 'B315',
        date: '2020-01-15',
        time: '15:30:00',
        examiner: 'Ginette',
        description: 'La session se déroule dans le jardin',
        accessCode: 'FMKP39',
        invigilatorPassword: 'PIX123',
        version: 3,
        status: SESSION_STATUSES.FINALIZED,
        hasSomeCleaAcquired: true,
      });
    });

    [
      { realStatus: SESSION_STATUSES.CREATED, displayedStatus: SESSION_STATUSES.CREATED },
      { realStatus: SESSION_STATUSES.STARTED, displayedStatus: SESSION_STATUSES.CREATED },
      { realStatus: SESSION_STATUSES.TO_FINALIZE, displayedStatus: SESSION_STATUSES.TO_FINALIZE },
      { realStatus: SESSION_STATUSES.FINALIZED, displayedStatus: SESSION_STATUSES.FINALIZED },
      { realStatus: SESSION_STATUSES.IN_PROCESS, displayedStatus: SESSION_STATUSES.FINALIZED },
      { realStatus: SESSION_STATUSES.PROCESSED, displayedStatus: SESSION_STATUSES.PROCESSED },
    ].forEach(({ realStatus, displayedStatus }) => {
      it(`should display status ${displayedStatus} when session is really ${realStatus}`, function () {
        // when
        const session = new SessionForCertificationCenter({
          id: 123,
          certificationCenterId: 456,
          address: '3 rue des églantines',
          room: 'B315',
          date: '2020-01-15',
          time: '15:30:00',
          examiner: 'Ginette',
          description: null,
          accessCode: 'FMKP39',
          invigilatorPassword: 'PIX123',
          version: 3,
          sessionStatus: new SessionStatus({ status: realStatus }),
          hasSomeCleaAcquired: false,
        });

        // then
        expect(session.status).to.equal(displayedStatus);
      });
    });
  });
});
