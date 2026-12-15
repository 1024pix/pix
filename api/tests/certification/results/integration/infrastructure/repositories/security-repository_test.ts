import { expect } from 'chai';

import * as securityRepository from '../../../../../../src/certification/results/infrastructure/repositories/security-repository.ts';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Certification | Results | Integration | Infrastructure | Repository | Security', function () {
  describe('#isCertificationCourseLinkedToUser', function () {
    it('returns true when the certification result of the course is linked to the user', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCourseId = buildCertificationWithResultLinkedTo({ userId });
      await databaseBuilder.commit();

      // when
      const isLinked = await securityRepository.isCertificationCourseLinkedToUser({ certificationCourseId, userId });

      // then
      expect(isLinked).to.equal(true);
    });

    it('returns false when the certification result of the course is linked to another user', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const otherUserId = databaseBuilder.factory.buildUser().id;
      const certificationCourseId = buildCertificationWithResultLinkedTo({ userId: otherUserId });
      await databaseBuilder.commit();

      // when
      const isLinked = await securityRepository.isCertificationCourseLinkedToUser({ certificationCourseId, userId });

      // then
      expect(isLinked).to.equal(false);
    });

    it('returns false when the certification result of the course is detached from its user', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCourseId = buildCertificationWithResultLinkedTo({ userId: null });
      await databaseBuilder.commit();

      // when
      const isLinked = await securityRepository.isCertificationCourseLinkedToUser({ certificationCourseId, userId });

      // then
      expect(isLinked).to.equal(false);
    });

    it('returns false when the course has no certification result', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const sessionId = databaseBuilder.factory.buildSession().id;
      const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ userId, sessionId }).id;
      await databaseBuilder.commit();

      // when
      const isLinked = await securityRepository.isCertificationCourseLinkedToUser({ certificationCourseId, userId });

      // then
      expect(isLinked).to.equal(false);
    });
  });
});

function buildCertificationWithResultLinkedTo({ userId }: { userId: number | null }): number {
  const sessionId = databaseBuilder.factory.buildSession().id;
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId }).id;
  const certificationResultId = databaseBuilder.factory.buildCertificationResult().id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId,
    sessionId,
    certificationCourseId,
  });
  return certificationCourseId;
}
