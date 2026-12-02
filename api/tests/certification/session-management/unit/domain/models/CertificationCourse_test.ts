import { expect } from 'chai';
import sinon from 'sinon';

import { CertificationCourse } from '../../../../../../src/certification/session-management/domain/models/CertificationCourse.js';
import { ABORT_REASONS } from '../../../../../../src/certification/shared/domain/constants/abort-reasons.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCertificationCourse: (data?: Partial<CertificationCourse>) => CertificationCourse;
  };
};

describe('Certification | Session-management | Unit | Domain | Models | CertificationCourse', function () {
  describe('#abort', function () {
    let clock: sinon.SinonFakeTimers;
    const now = new Date('2026-12-02T10:00:00Z');

    beforeEach(function () {
      clock = sinon.useFakeTimers({ now, toFake: ['Date'] });
    });

    afterEach(function () {
      clock.restore();
    });

    it('should set the abort reason and the update date', function () {
      // given
      const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        abortReason: null,
        updatedAt: new Date('2020-01-01'),
      });

      // when
      certificationCourse.abort(ABORT_REASONS.TECHNICAL);

      // then
      expect(certificationCourse.abortReason).to.equal(ABORT_REASONS.TECHNICAL);
      expect(certificationCourse.updatedAt).to.deep.equal(now);
    });
  });

  describe('#rejectForFraud', function () {
    let clock: sinon.SinonFakeTimers;
    const now = new Date('2026-12-02T10:00:00Z');

    beforeEach(function () {
      clock = sinon.useFakeTimers({ now, toFake: ['Date'] });
    });

    afterEach(function () {
      clock.restore();
    });

    it('should reject the certification course for fraud and set the update date', function () {
      // given
      const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        isRejectedForFraud: false,
        updatedAt: new Date('2020-01-01'),
      });

      // when
      certificationCourse.rejectForFraud();

      // then
      expect(certificationCourse.isRejectedForFraud).to.equal(true);
      expect(certificationCourse.updatedAt).to.deep.equal(now);
    });
  });

  describe('#unrejectForFraud', function () {
    let clock: sinon.SinonFakeTimers;
    const now = new Date('2026-12-02T10:00:00Z');

    beforeEach(function () {
      clock = sinon.useFakeTimers({ now, toFake: ['Date'] });
    });

    afterEach(function () {
      clock.restore();
    });

    it('should unreject the certification course for fraud and set the update date', function () {
      // given
      const certificationCourse = certificationDomainBuilder.sessionManagement.buildCertificationCourse({
        isRejectedForFraud: true,
        updatedAt: new Date('2020-01-01'),
      });

      // when
      certificationCourse.unrejectForFraud();

      // then
      expect(certificationCourse.isRejectedForFraud).to.equal(false);
      expect(certificationCourse.updatedAt).to.deep.equal(now);
    });
  });
});
