import { expect } from 'chai';

import type {
  SessionForCertificationCenter,
  SessionForCertificationCenterProps,
} from '../../../../../../src/certification/session-management/domain/read-models/SessionForCertificationCenter.ts';
import * as sessionForCertificationCenterRepository from '../../../../../../src/certification/session-management/infrastructure/repositories/session-for-certification-center-repository.ts';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildSessionForCertificationCenter: (
      data?: Partial<SessionForCertificationCenterProps>,
    ) => SessionForCertificationCenter;
  };
};

describe('Certification | Session-management | Integration | Infrastructure | Repository | SessionForCertificationCenter', function () {
  describe('#get', function () {
    it('should return the session for certification center', async function () {
      // given
      const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
      const session = databaseBuilder.factory.buildSession({
        certificationCenterId,
        address: '3 rue des églantines',
        room: 'B315',
        date: '2020-01-15',
        time: '15:30:00',
        examiner: 'Ginette',
        description: 'La session se déroule dans le jardin',
        accessCode: 'FMKP39',
        invigilatorPassword: 'PIX123',
        version: 3,
      });
      databaseBuilder.factory.buildSession({ certificationCenterId });
      await databaseBuilder.commit();

      // when
      const result = await sessionForCertificationCenterRepository.get({ id: session.id });

      // then
      expect(result).to.deep.equal(
        certificationDomainBuilder.sessionManagement.buildSessionForCertificationCenter({
          id: session.id,
          certificationCenterId,
          address: '3 rue des églantines',
          room: 'B315',
          date: '2020-01-15',
          time: '15:30:00',
          examiner: 'Ginette',
          description: 'La session se déroule dans le jardin',
          accessCode: 'FMKP39',
          invigilatorPassword: 'PIX123',
          version: 3,
          sessionStatus: new SessionStatus({ status: SESSION_STATUSES.CREATED }),
          hasSomeCleaAcquired: false,
        }),
      );
    });

    it('should compute the status from the first started certification', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      databaseBuilder.factory.buildCertificationCourse({ sessionId, createdAt: new Date() });
      databaseBuilder.factory.buildCertificationCourse({ sessionId, createdAt: new Date('2022-01-01') });
      await databaseBuilder.commit();

      // when
      const result = await sessionForCertificationCenterRepository.get({ id: sessionId });

      // then
      expect(result?.status).to.equal(SESSION_STATUSES.TO_FINALIZE);
    });

    it('should compute the status from the assigned certification officer', async function () {
      // given
      const assignedCertificationOfficerId = databaseBuilder.factory.buildUser().id;
      const sessionId = databaseBuilder.factory.buildSession({
        finalizedAt: new Date('2022-01-02'),
        assignedCertificationOfficerId,
      }).id;
      await databaseBuilder.commit();

      // when
      const result = await sessionForCertificationCenterRepository.get({ id: sessionId });

      // then
      expect(result?.status).to.equal(SESSION_STATUSES.FINALIZED);
    });

    it('should compute the status from the publication', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession({
        finalizedAt: new Date('2022-01-02'),
        publishedAt: new Date('2022-01-03'),
      }).id;
      await databaseBuilder.commit();

      // when
      const result = await sessionForCertificationCenterRepository.get({ id: sessionId });

      // then
      expect(result?.status).to.equal(SESSION_STATUSES.PROCESSED);
    });

    context('when a candidate has acquired Cléa', function () {
      it('should flag Cléa as acquired when the session is published', async function () {
        // given
        const sessionId = databaseBuilder.factory.buildSession({ publishedAt: new Date('2022-01-03') }).id;
        buildCleaCertificationResult({ sessionId, hasAcquiredClea: false });
        buildCleaCertificationResult({ sessionId, hasAcquiredClea: true });
        await databaseBuilder.commit();

        // when
        const result = await sessionForCertificationCenterRepository.get({ id: sessionId });

        // then
        expect(result?.hasSomeCleaAcquired).to.equal(true);
      });

      it('should not flag Cléa as acquired when the session is not published', async function () {
        // given
        const sessionId = databaseBuilder.factory.buildSession({ publishedAt: null }).id;
        buildCleaCertificationResult({ sessionId, hasAcquiredClea: true });
        await databaseBuilder.commit();

        // when
        const result = await sessionForCertificationCenterRepository.get({ id: sessionId });

        // then
        expect(result?.hasSomeCleaAcquired).to.equal(false);
      });
    });

    it('should not flag Cléa as acquired when nobody in the published session acquired it', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession({ publishedAt: new Date('2022-01-03') }).id;
      const anotherSessionId = databaseBuilder.factory.buildSession({ publishedAt: new Date('2022-01-03') }).id;
      buildCleaCertificationResult({ sessionId, hasAcquiredClea: false });
      buildCleaCertificationResult({ sessionId: anotherSessionId, hasAcquiredClea: true });
      await databaseBuilder.commit();

      // when
      const result = await sessionForCertificationCenterRepository.get({ id: sessionId });

      // then
      expect(result?.hasSomeCleaAcquired).to.equal(false);
    });

    it('should return null when the session does not exist', async function () {
      // when
      const result = await sessionForCertificationCenterRepository.get({ id: 123456 });

      // then
      expect(result).to.equal(null);
    });
  });
});

function buildCleaCertificationResult({ sessionId, hasAcquiredClea }: { sessionId: number; hasAcquiredClea: boolean }) {
  const userId = databaseBuilder.factory.buildUser().id;
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId, userId }).id;
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    framework: 'CLEA',
    status: 'validated',
    hasAcquiredClea,
  }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId,
    sessionId,
    certificationCourseId,
  });
}
