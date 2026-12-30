import { expect } from 'chai';
import sinon from 'sinon';

import type {
  CertificationCourse,
  CertificationCourseProps,
} from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.ts';
import { abortCertificationCourse } from '../../../../../../src/certification/session-management/domain/usecases/abort-certification-course.ts';
import { ABORT_REASONS } from '../../../../../../src/certification/shared/domain/constants.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (data?: Partial<CertificationCourseProps>) => CertificationCourse;
  };
};

describe('Certification | Session-management | Unit | Domain | UseCases | abort-certification-course', function () {
  let dependencies: {
    certificationCourseRepository: { get: sinon.SinonStub };
    sessionRepository: { saveCertification: sinon.SinonStub };
  };

  beforeEach(function () {
    dependencies = {
      certificationCourseRepository: { get: sinon.stub() },
      sessionRepository: { saveCertification: sinon.stub() },
    };
  });

  it('should abort the certification course and save it', async function () {
    // given
    const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
      id: 123,
      abortReason: null,
    });
    dependencies.certificationCourseRepository.get.withArgs({ id: 123 }).resolves(certificationCourse);

    // when
    await abortCertificationCourse({
      certificationCourseId: 123,
      abortReason: ABORT_REASONS.TECHNICAL,
      ...dependencies,
    });

    // then
    expect(dependencies.sessionRepository.saveCertification).to.have.been.calledOnceWithExactly({
      certificationCourse: certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        id: 123,
        abortReason: ABORT_REASONS.TECHNICAL,
      }),
    });
  });

  it('should throw a NotFoundError when the certification course does not exist', async function () {
    // given
    dependencies.certificationCourseRepository.get.withArgs({ id: 123 }).resolves(null);

    // when
    const error = await catchErr(abortCertificationCourse)({
      certificationCourseId: 123,
      abortReason: ABORT_REASONS.TECHNICAL,
      ...dependencies,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(dependencies.sessionRepository.saveCertification).to.have.callCount(0);
  });
});
