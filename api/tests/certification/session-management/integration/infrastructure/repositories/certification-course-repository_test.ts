import { expect } from 'chai';

import type {
  CertificationCourse,
  CertificationCourseProps,
} from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.ts';
import * as certificationCourseRepository from '../../../../../../src/certification/session-management/infrastructure/repositories/certification-course-repository.ts';
import {
  ABORT_REASONS,
  CERTIFICATION_ASSESSMENT_STATES,
} from '../../../../../../src/certification/shared/domain/constants.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (data?: Partial<CertificationCourseProps>) => CertificationCourse;
  };
};

describe('Certification | Session-management | Integration | Infrastructure | Repository | CertificationCourse', function () {
  describe('#get', function () {
    it('should return the certification course with its assessment', async function () {
      // given
      const candidate = databaseBuilder.factory.buildCertificationCandidate();
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        sessionId: candidate.sessionId,
        userId: candidate.userId,
        candidateId: candidate.id,
        version: AlgorithmEngineVersion.V3,
        abortReason: ABORT_REASONS.CANDIDATE,
        isRejectedForFraud: true,
      });
      const assessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourse.id,
        state: CERTIFICATION_ASSESSMENT_STATES.STARTED,
      });
      databaseBuilder.factory.buildCertificationCourse();
      await databaseBuilder.commit();

      // when
      const result = await certificationCourseRepository.get({ id: certificationCourse.id });

      // then
      expect(result).to.deep.equal(
        certificationDomainBuilder.sessionManagement.buildCertificationCourse({
          id: certificationCourse.id,
          sessionId: candidate.sessionId,
          candidateId: candidate.id,
          version: AlgorithmEngineVersion.V3,
          abortReason: ABORT_REASONS.CANDIDATE,
          isRejectedForFraud: true,
          assessmentId: assessment.id,
          assessmentState: CERTIFICATION_ASSESSMENT_STATES.STARTED,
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

  describe('#findByCertificationCandidateId', function () {
    it("should return the candidate's certification course with its assessment", async function () {
      // given
      const candidate = databaseBuilder.factory.buildCertificationCandidate();
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse({
        sessionId: candidate.sessionId,
        userId: candidate.userId,
        candidateId: candidate.id,
        version: AlgorithmEngineVersion.V3,
        abortReason: null,
        isRejectedForFraud: false,
      });
      const assessment = databaseBuilder.factory.buildAssessment({
        certificationCourseId: certificationCourse.id,
        state: CERTIFICATION_ASSESSMENT_STATES.STARTED,
      });
      const otherCandidate = databaseBuilder.factory.buildCertificationCandidate();
      databaseBuilder.factory.buildCertificationCourse({
        sessionId: otherCandidate.sessionId,
        userId: otherCandidate.userId,
        candidateId: otherCandidate.id,
      });
      await databaseBuilder.commit();

      // when
      const result = await certificationCourseRepository.findByCertificationCandidateId({
        certificationCandidateId: candidate.id,
      });

      // then
      expect(result).to.deep.equal(
        certificationDomainBuilder.sessionManagement.buildCertificationCourse({
          id: certificationCourse.id,
          sessionId: candidate.sessionId,
          candidateId: candidate.id,
          version: AlgorithmEngineVersion.V3,
          abortReason: null,
          isRejectedForFraud: false,
          assessmentId: assessment.id,
          assessmentState: CERTIFICATION_ASSESSMENT_STATES.STARTED,
        }),
      );
    });

    it('should return null when the candidate has no certification course', async function () {
      // given
      const candidate = databaseBuilder.factory.buildCertificationCandidate();
      await databaseBuilder.commit();

      // when
      const result = await certificationCourseRepository.findByCertificationCandidateId({
        certificationCandidateId: candidate.id,
      });

      // then
      expect(result).to.equal(null);
    });
  });
});
