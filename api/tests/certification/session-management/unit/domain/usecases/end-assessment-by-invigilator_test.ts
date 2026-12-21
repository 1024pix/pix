import { expect } from 'chai';
import sinon from 'sinon';

import type {
  CertificationCourse,
  CertificationCourseProps,
} from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.ts';
import { endAssessmentByInvigilator } from '../../../../../../src/certification/session-management/domain/usecases/end-assessment-by-invigilator.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (data?: Partial<CertificationCourseProps>) => CertificationCourse;
  };
};

describe('Certification | Session-management | Unit | Domain | UseCases | end-assessment-by-invigilator', function () {
  it("should ask evaluation to end the candidate's certification course", async function () {
    // given
    const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({ id: 456 });
    const certificationCourseRepository = { findByCertificationCandidateId: sinon.stub() };
    certificationCourseRepository.findByCertificationCandidateId
      .withArgs({ certificationCandidateId: 123 })
      .resolves(certificationCourse);
    const certificationEvaluationRepository = { endAssessmentByInvigilator: sinon.stub().resolves() };

    // when
    await endAssessmentByInvigilator({
      certificationCandidateId: 123,
      certificationCourseRepository,
      certificationEvaluationRepository,
    });

    // then
    expect(certificationEvaluationRepository.endAssessmentByInvigilator).to.have.been.calledOnceWithExactly({
      certificationCourseId: 456,
    });
  });

  it('should throw a NotFoundError when the candidate has no certification course', async function () {
    // given
    const certificationCourseRepository = { findByCertificationCandidateId: sinon.stub() };
    certificationCourseRepository.findByCertificationCandidateId
      .withArgs({ certificationCandidateId: 123 })
      .resolves(null);
    const certificationEvaluationRepository = { endAssessmentByInvigilator: sinon.stub() };

    // when
    const error = await catchErr(endAssessmentByInvigilator)({
      certificationCandidateId: 123,
      certificationCourseRepository,
      certificationEvaluationRepository,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(certificationEvaluationRepository.endAssessmentByInvigilator).to.have.callCount(0);
  });
});
