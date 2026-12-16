import { expect } from 'chai';
import sinon from 'sinon';

import { resultsSecurityPreHandlers } from '../../../../../src/certification/results/application/security-pre-handlers.js';
import { hFake } from '../../../../tooling/mocks/hapi.mock.js';

describe('Certification | Results | Unit | Application | Security pre-handlers', function () {
  describe('#checkUserOwnsCertificationCourse', function () {
    it('authorizes access when the certification course is linked to the user', async function () {
      // given
      const securityRepository = { isCertificationCourseLinkedToUser: sinon.stub() };
      securityRepository.isCertificationCourseLinkedToUser
        .withArgs({ certificationCourseId: 7, userId: 123 })
        .resolves(true);

      // when
      const response = await resultsSecurityPreHandlers.checkUserOwnsCertificationCourse(
        {
          auth: { credentials: { accessToken: 'valid.access.token', userId: 123 } },
          params: { certificationCourseId: 7 },
        },
        hFake,
        { securityRepository },
      );

      // then
      expect(response.source).to.be.true;
    });

    it('forbids access when the certification course is not linked to the user', async function () {
      // given
      const securityRepository = { isCertificationCourseLinkedToUser: sinon.stub() };
      securityRepository.isCertificationCourseLinkedToUser
        .withArgs({ certificationCourseId: 5678, userId: 1 })
        .resolves(false);

      // when
      const response = await resultsSecurityPreHandlers.checkUserOwnsCertificationCourse(
        {
          auth: { credentials: { accessToken: 'valid.access.token', userId: 1 } },
          params: { certificationCourseId: 5678 },
        },
        hFake,
        { securityRepository },
      );

      // then
      expect(response.statusCode).to.equal(403);
      expect(response.isTakeOver).to.be.true;
    });

    it('forbids access when the user is not authenticated', async function () {
      // given
      const securityRepository = { isCertificationCourseLinkedToUser: sinon.stub() };

      // when
      const response = await resultsSecurityPreHandlers.checkUserOwnsCertificationCourse(
        {
          auth: { credentials: null },
          params: { certificationCourseId: 5678 },
        },
        hFake,
        { securityRepository },
      );

      // then
      expect(response.statusCode).to.equal(403);
      expect(response.isTakeOver).to.be.true;
      expect(securityRepository.isCertificationCourseLinkedToUser).not.to.have.been.called;
    });
  });
});
