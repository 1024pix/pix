import { expect } from 'chai';

import { CertificationCourse } from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.js';
import * as certificationCourseRepository from '../../../../../../src/certification/session-management/infrastructure/repositories/certification-course-repository.ts';
import { ABORT_REASONS } from '../../../../../../src/certification/shared/domain/constants/abort-reasons.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (data?: Partial<CertificationCourse>) => CertificationCourse;
  };
};

describe('Certification | Session-management | Integration | Infrastructure | Repository | CertificationCourse', function () {
  describe('#get', function () {
    it('should return the certification course with its assessment', async function () {
      // given
      const updatedAt = new Date('2026-01-01');
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        version: AlgorithmEngineVersion.V3,
        abortReason: ABORT_REASONS.CANDIDATE,
        isRejectedForFraud: true,
        updatedAt,
      });
      const assessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourse.id,
        state: Assessment.states.STARTED,
      });
      databaseBuilder.factory.buildCertificationCourse();
      await databaseBuilder.commit();

      // when
      const result = await certificationCourseRepository.get({ id: certificationCourse.id });

      // then
      expect(result).to.deep.equal(
        certificationDomainBuilder.sessionManagement.buildCertificationCourse({
          id: certificationCourse.id,
          sessionId: certificationCourse.sessionId,
          version: AlgorithmEngineVersion.V3,
          updatedAt,
          abortReason: ABORT_REASONS.CANDIDATE,
          isRejectedForFraud: true,
          assessmentId: assessment.id,
          assessmentState: Assessment.states.STARTED,
        }),
      );
    });

    it('should return null when the certification course does not exist', async function () {
      // when
      const result = await certificationCourseRepository.get({ id: 123456 });

      // then
      expect(result).to.equal(null);
    });
  });
});
