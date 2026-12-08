import { expect } from 'chai';

import type {
  SessionForCertificationCenter,
  SessionForCertificationCenterProps,
} from '../../../../../../src/certification/session-management/domain/read-models/SessionForCertificationCenter.ts';
import { serialize } from '../../../../../../src/certification/session-management/infrastructure/serializers/session-for-certification-center-serializer.ts';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildSessionForCertificationCenter: (
      data?: Partial<SessionForCertificationCenterProps>,
    ) => SessionForCertificationCenter;
  };
};

describe('Certification | Session-management | Unit | Infrastructure | Serializer | SessionForCertificationCenter', function () {
  describe('#serialize', function () {
    it('should convert a session for certification center into JSON API data', function () {
      // given
      const session = certificationDomainBuilder.sessionManagement.buildSessionForCertificationCenter({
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
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.PROCESSED }),
        hasSomeCleaAcquired: true,
      });

      // when
      const json = serialize(session);

      // then
      expect(json).to.deep.equal({
        data: {
          type: 'session-for-certification-centers',
          id: '123',
          attributes: {
            'certification-center-id': 456,
            address: '3 rue des églantines',
            room: 'B315',
            date: '2020-01-15',
            time: '15:30:00',
            examiner: 'Ginette',
            description: 'La session se déroule dans le jardin',
            'access-code': 'FMKP39',
            'invigilator-password': 'PIX123',
            version: 3,
            status: SESSION_STATUSES.PROCESSED,
            'has-some-clea-acquired': true,
          },
        },
      });
    });
  });
});
