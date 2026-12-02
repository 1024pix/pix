import { expect } from 'chai';
import sinon from 'sinon';

import { abortCertificationCourse } from '../../../../../../src/certification/session-management/domain/usecases/abort-certification-course.js';
import { ABORT_REASONS } from '../../../../../../src/certification/shared/domain/constants/abort-reasons.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.js';

describe('Certification | Session-management | Unit | Domain | UseCases | abort-certification-course', function () {
  let certificationCourseRepository;
  let sessionRepository;
  let clock;
  const now = new Date('2026-12-02T10:00:00Z');

  beforeEach(function () {
    clock = sinon.useFakeTimers({ now, toFake: ['Date'] });
    certificationCourseRepository = {
      get: sinon.stub(),
    };
    sessionRepository = {
      saveCertification: sinon.stub(),
    };
  });

  afterEach(function () {
    clock.restore();
  });

  it('should abort the certification course and save it', async function () {
    // given
    const certificationCourse = domainBuilder.certification.sessionManagement.buildCertificationCourse({
      id: 123,
      abortReason: null,
      updatedAt: new Date('2020-01-01'),
    });
    certificationCourseRepository.get.withArgs({ id: 123 }).resolves(certificationCourse);

    // when
    await abortCertificationCourse({
      certificationCourseId: 123,
      abortReason: ABORT_REASONS.TECHNICAL,
      certificationCourseRepository,
      sessionRepository,
    });

    // then
    expect(sessionRepository.saveCertification).to.have.been.calledOnceWithExactly({
      certificationCourse: domainBuilder.certification.sessionManagement.buildCertificationCourse({
        id: 123,
        abortReason: ABORT_REASONS.TECHNICAL,
        updatedAt: now,
      }),
    });
  });

  it('should throw a NotFoundError when the certification course does not exist', async function () {
    // given
    certificationCourseRepository.get.withArgs({ id: 123 }).resolves(null);

    // when
    const error = await catchErr(abortCertificationCourse)({
      certificationCourseId: 123,
      abortReason: ABORT_REASONS.TECHNICAL,
      certificationCourseRepository,
      sessionRepository,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(sessionRepository.saveCertification).not.to.have.been.called;
  });
});
