import { expect } from 'chai';
import sinon from 'sinon';

import * as usecase from '../../../../../../src/certification/session-management/application/usecases/checkUserIsMemberOfCertificationCenterSession.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Application | Use Case | CheckUserIsMemberOfCertificationCenterSession', function () {
  const userId = 7;
  const certificationCourseId = 1;
  const sessionId = 2;
  let certificationCourseRepositoryStub;
  let sessionRepositoryStub;

  beforeEach(function () {
    certificationCourseRepositoryStub = {
      get: sinon.stub(),
    };
    sessionRepositoryStub = {
      doesUserHaveCertificationCenterMembershipForSession: sinon.stub(),
    };
  });

  context('When user is member of certification center session', function () {
    it('should return true', async function () {
      // given
      certificationCourseRepositoryStub.get.withArgs({ id: certificationCourseId }).resolves(
        domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          sessionId,
        }),
      );
      sessionRepositoryStub.doesUserHaveCertificationCenterMembershipForSession
        .withArgs({ userId, sessionId })
        .resolves(true);

      // when
      const response = await usecase.execute({
        userId,
        certificationCourseId,
        dependencies: {
          certificationCourseRepository: certificationCourseRepositoryStub,
          sessionRepository: sessionRepositoryStub,
        },
      });

      // then
      expect(response).to.equal(true);
    });
  });

  context('When the certification course does not exist', function () {
    it('should return false', async function () {
      // given
      certificationCourseRepositoryStub.get.withArgs({ id: certificationCourseId }).resolves(null);

      // when
      const response = await usecase.execute({
        userId,
        certificationCourseId,
        dependencies: {
          certificationCourseRepository: certificationCourseRepositoryStub,
          sessionRepository: sessionRepositoryStub,
        },
      });

      // then
      expect(response).to.equal(false);
      expect(sessionRepositoryStub.doesUserHaveCertificationCenterMembershipForSession).not.to.have.been.called;
    });
  });
});
