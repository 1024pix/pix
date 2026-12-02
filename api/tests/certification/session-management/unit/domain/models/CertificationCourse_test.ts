import { expect } from 'chai';

import type {
  CertificationCourse,
  CertificationCourseProps,
} from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.ts';
import { ABORT_REASONS } from '../../../../../../src/certification/shared/domain/constants/abort-reasons.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (data?: Partial<CertificationCourseProps>) => CertificationCourse;
  };
};

describe('Certification | Session-management | Unit | Domain | Models | CertificationCourse', function () {
  it('should not hold an update date', function () {
    // when
    const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse();

    // then
    expect(certificationCourse).not.to.have.property('updatedAt');
  });

  describe('#abort', function () {
    it('should set the abort reason', function () {
      // given
      const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        abortReason: null,
      });

      // when
      certificationCourse.abort(ABORT_REASONS.TECHNICAL);

      // then
      expect(certificationCourse.abortReason).to.equal(ABORT_REASONS.TECHNICAL);
    });
  });

  describe('#rejectForFraud', function () {
    it('should reject the certification course for fraud', function () {
      // given
      const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        isRejectedForFraud: false,
      });

      // when
      certificationCourse.rejectForFraud();

      // then
      expect(certificationCourse.isRejectedForFraud).to.equal(true);
    });
  });

  describe('#unrejectForFraud', function () {
    it('should unreject the certification course for fraud', function () {
      // given
      const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        isRejectedForFraud: true,
      });

      // when
      certificationCourse.unrejectForFraud();

      // then
      expect(certificationCourse.isRejectedForFraud).to.equal(false);
    });
  });

  describe('#endDueToFinalization', function () {
    it('should end a started assessment due to finalization', function () {
      // given
      const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        assessmentState: Assessment.states.STARTED,
      });

      // when
      certificationCourse.endDueToFinalization();

      // then
      expect(certificationCourse.assessmentState).to.equal(Assessment.states.ENDED_DUE_TO_FINALIZATION);
    });

    it('should not change an assessment that is not started', function () {
      // given
      const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        assessmentState: Assessment.states.ENDED_BY_INVIGILATOR,
      });

      // when
      certificationCourse.endDueToFinalization();

      // then
      expect(certificationCourse.assessmentState).to.equal(Assessment.states.ENDED_BY_INVIGILATOR);
    });
  });
});
