import { expect } from 'chai';

import type {
  CertificationCourse,
  CertificationCourseProps,
} from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.ts';
import {
  ABORT_REASONS,
  CERTIFICATION_ASSESSMENT_STATES,
} from '../../../../../../src/certification/shared/domain/constants.js';
import { EntityValidationError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErrSync } from '../../../../../tooling/test-utils/error.ts';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (
      data?: Partial<CertificationCourseProps> | Record<string, unknown>,
    ) => CertificationCourse;
  };
};
const { buildCertificationCourse } = certificationDomainBuilder.sessionManagement;

// EntityValidationError is written in JS: invalidAttributes is inferred as `any`
function invalidAttributeNames(error: EntityValidationError): string[] {
  return (error.invalidAttributes as { attribute: string }[]).map(({ attribute }) => attribute);
}

describe('Certification | Session-management | Unit | Domain | Models | CertificationCourse', function () {
  it('should not hold an update date', function () {
    // when
    const certificationCourse = buildCertificationCourse();

    // then
    expect(certificationCourse).not.to.have.property('updatedAt');
  });

  describe('#constructor', function () {
    it('should not validate the certification course', function () {
      // when / then
      expect(() => buildCertificationCourse({ version: 42, abortReason: 'invalid' })).not.to.throw();
    });
  });

  describe('#abort', function () {
    it('should set the abort reason', function () {
      // given
      const certificationCourse = buildCertificationCourse({ abortReason: null });

      // when
      certificationCourse.abort(ABORT_REASONS.TECHNICAL);

      // then
      expect(certificationCourse.abortReason).to.equal(ABORT_REASONS.TECHNICAL);
    });

    it('should throw if the abort reason is unknown', function () {
      // given
      const certificationCourse = buildCertificationCourse({ abortReason: null });

      // when
      const error = catchErrSync(() => certificationCourse.abort('some random stuff'))() as EntityValidationError;

      // then
      expect(error).to.be.instanceOf(EntityValidationError);
      expect(invalidAttributeNames(error)).to.deep.equal(['abortReason']);
    });
  });

  describe('#rejectForFraud', function () {
    it('should reject the certification course for fraud', function () {
      // given
      const certificationCourse = buildCertificationCourse({ isRejectedForFraud: false });

      // when
      certificationCourse.rejectForFraud();

      // then
      expect(certificationCourse.isRejectedForFraud).to.equal(true);
    });
  });

  describe('#unrejectForFraud', function () {
    it('should unreject the certification course for fraud', function () {
      // given
      const certificationCourse = buildCertificationCourse({ isRejectedForFraud: true });

      // when
      certificationCourse.unrejectForFraud();

      // then
      expect(certificationCourse.isRejectedForFraud).to.equal(false);
    });
  });

  describe('#finalize', function () {
    it('should remove the abort reason of a completed certification course', function () {
      // given
      const certificationCourse = buildCertificationCourse({
        abortReason: ABORT_REASONS.TECHNICAL,
        assessmentState: CERTIFICATION_ASSESSMENT_STATES.COMPLETED,
      });

      // when
      certificationCourse.finalize({ certificationReport: { abortReason: ABORT_REASONS.TECHNICAL } });

      // then
      expect(certificationCourse.abortReason).to.equal(null);
      expect(certificationCourse.assessmentState).to.equal(CERTIFICATION_ASSESSMENT_STATES.COMPLETED);
    });

    it('should set the abort reason of the report and end a started certification course', function () {
      // given
      const certificationCourse = buildCertificationCourse({
        abortReason: null,
        assessmentState: CERTIFICATION_ASSESSMENT_STATES.STARTED,
      });

      // when
      certificationCourse.finalize({ certificationReport: { abortReason: ABORT_REASONS.CANDIDATE } });

      // then
      expect(certificationCourse.abortReason).to.equal(ABORT_REASONS.CANDIDATE);
      expect(certificationCourse.assessmentState).to.equal(CERTIFICATION_ASSESSMENT_STATES.ENDED_DUE_TO_FINALIZATION);
    });

    [
      CERTIFICATION_ASSESSMENT_STATES.ENDED_BY_INVIGILATOR,
      CERTIFICATION_ASSESSMENT_STATES.ENDED_DUE_TO_DURATION_EXCEEDED,
    ].forEach((assessmentState) => {
      it(`should set the abort reason of the report and keep the ${assessmentState} state`, function () {
        // given
        const certificationCourse = buildCertificationCourse({ abortReason: null, assessmentState });

        // when
        certificationCourse.finalize({ certificationReport: { abortReason: ABORT_REASONS.TECHNICAL } });

        // then
        expect(certificationCourse.abortReason).to.equal(ABORT_REASONS.TECHNICAL);
        expect(certificationCourse.assessmentState).to.equal(assessmentState);
      });
    });

    it('should end a started certification course without report and keep its abort reason', function () {
      // given
      const certificationCourse = buildCertificationCourse({
        abortReason: ABORT_REASONS.CANDIDATE,
        assessmentState: CERTIFICATION_ASSESSMENT_STATES.STARTED,
      });

      // when
      certificationCourse.finalize({});

      // then
      expect(certificationCourse.abortReason).to.equal(ABORT_REASONS.CANDIDATE);
      expect(certificationCourse.assessmentState).to.equal(CERTIFICATION_ASSESSMENT_STATES.ENDED_DUE_TO_FINALIZATION);
    });
  });

  describe('validation of the whole certification course', function () {
    [
      { attribute: 'version', invalidData: { version: 42 } },
      { attribute: 'abortReason', invalidData: { abortReason: 'invalid' } },
      { attribute: 'assessmentState', invalidData: { assessmentState: 'aborted' } },
      { attribute: 'assessmentId', invalidData: { assessmentId: null } },
    ].forEach(({ attribute, invalidData }) => {
      it(`should throw when ${attribute} is invalid, whatever the method`, function () {
        // given
        const certificationCourse = buildCertificationCourse(invalidData);

        // when
        const error = catchErrSync(() => certificationCourse.rejectForFraud())() as EntityValidationError;

        // then
        expect(error).to.be.instanceOf(EntityValidationError);
        expect(invalidAttributeNames(error)).to.deep.equal([attribute]);
      });
    });
  });
});
