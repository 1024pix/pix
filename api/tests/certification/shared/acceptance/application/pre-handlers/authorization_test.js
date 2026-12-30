import { expect } from 'chai';
import sinon from 'sinon';

import { verifySessionAuthorization } from '../../../../../../src/certification/shared/application/pre-handlers/authorization.js';
import { NotFoundError } from '../../../../../../src/shared/application/errors/http-errors.js';
import { hFake } from '../../../../../tooling/mocks/hapi.mock.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | Pre-handler | Authorization', function () {
  const userId = 1;
  const sessionId = 2;
  let sessionRepository;
  let dependencies;

  beforeEach(function () {
    sessionRepository = { doesUserHaveCertificationCenterMembershipForSession: sinon.stub() };
    dependencies = { sessionRepository };
  });

  describe('#verifySessionAuthorization', function () {
    const request = {
      auth: { credentials: { accessToken: 'valid.access.token', userId } },
      params: {
        sessionId,
      },
    };

    context('when user has access to session', function () {
      it('should reply with true', async function () {
        // given
        sessionRepository.doesUserHaveCertificationCenterMembershipForSession
          .withArgs({ userId, sessionId })
          .resolves(true);

        // when
        const response = await verifySessionAuthorization(request, hFake, dependencies);

        // then
        expect(response).to.deep.equal(true);
      });
    });

    context('when user has no access to session', function () {
      it('should throw a NotFoundError', async function () {
        // given
        sessionRepository.doesUserHaveCertificationCenterMembershipForSession
          .withArgs({ userId, sessionId })
          .resolves(false);

        // when
        const error = await catchErr(verifySessionAuthorization)(request, hFake, dependencies);

        // then
        expect(error).to.be.instanceOf(NotFoundError);
        expect(error.message).to.equal("Session does not exist or it's access is restricted.");
      });
    });
  });
});
