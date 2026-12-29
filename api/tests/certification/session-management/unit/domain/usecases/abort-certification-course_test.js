import { expect } from 'chai';
import sinon from 'sinon';

import { SessionAlreadyFinalizedError } from '../../../../../../src/certification/session-management/domain/errors.js';
import { abortCertificationCourse } from '../../../../../../src/certification/session-management/domain/usecases/abort-certification-course.js';
import { ABORT_REASONS } from '../../../../../../src/certification/shared/domain/constants.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | abort-certification-course', function () {
  let certificationCourseRepository;
  let sessionManagementRepository;
  let sessionRepository;

  beforeEach(function () {
    certificationCourseRepository = {
      get: sinon.stub(),
    };
    sessionManagementRepository = {
      isFinalized: sinon.stub(),
    };
    sessionRepository = {
      saveCertification: sinon.stub(),
    };
  });

  it('should abort the certification course and save it', async function () {
    // given
    const certificationCourse = domainBuilder.certification.sessionManagement.buildCertificationCourse({
      id: 123,
      sessionId: 456,
      abortReason: null,
    });
    certificationCourseRepository.get.withArgs({ id: 123 }).resolves(certificationCourse);
    sessionManagementRepository.isFinalized.withArgs({ id: 456 }).resolves(false);

    // when
    await abortCertificationCourse({
      certificationCourseId: 123,
      abortReason: ABORT_REASONS.TECHNICAL,
      certificationCourseRepository,
      sessionManagementRepository,
      sessionRepository,
    });

    // then
    expect(sessionRepository.saveCertification).to.have.been.calledOnceWithExactly({
      certificationCourse: domainBuilder.certification.sessionManagement.buildCertificationCourse({
        id: 123,
        sessionId: 456,
        abortReason: ABORT_REASONS.TECHNICAL,
      }),
    });
  });

  it('should throw a SessionAlreadyFinalizedError when the session is finalized', async function () {
    // given
    certificationCourseRepository.get
      .withArgs({ id: 123 })
      .resolves(domainBuilder.certification.sessionManagement.buildCertificationCourse({ id: 123, sessionId: 456 }));
    sessionManagementRepository.isFinalized.withArgs({ id: 456 }).resolves(true);

    // when
    const error = await catchErr(abortCertificationCourse)({
      certificationCourseId: 123,
      abortReason: ABORT_REASONS.TECHNICAL,
      certificationCourseRepository,
      sessionManagementRepository,
      sessionRepository,
    });

    // then
    expect(error).to.be.instanceOf(SessionAlreadyFinalizedError);
    expect(sessionRepository.saveCertification).not.to.have.been.called;
  });

  it('should throw a NotFoundError when the certification course does not exist', async function () {
    // given
    certificationCourseRepository.get.withArgs({ id: 123 }).resolves(null);

    // when
    const error = await catchErr(abortCertificationCourse)({
      certificationCourseId: 123,
      abortReason: ABORT_REASONS.TECHNICAL,
      certificationCourseRepository,
      sessionManagementRepository,
      sessionRepository,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(sessionRepository.saveCertification).not.to.have.been.called;
  });
});
