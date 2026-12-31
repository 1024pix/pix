import { expect } from 'chai';
import sinon from 'sinon';

import { sessionLiveAlertController } from '../../../../../src/certification/session-management/application/session-live-alert-controller.js';
import { usecases } from '../../../../../src/certification/session-management/domain/usecases/index.js';
import { ChallengeAlreadyAnsweredError } from '../../../../../src/shared/domain/errors.js';
import { hFake } from '../../../../tooling/mocks/hapi.mock.js';
import { catchErr } from '../../../../tooling/test-utils/error.ts';

describe('Certification | Session Management | Unit | Application | Controller | Session Live Alert', function () {
  let supervisingEventsRepository;

  beforeEach(function () {
    supervisingEventsRepository = { notifySessionChanged: sinon.stub() };
  });

  describe('#dismissLiveAlert', function () {
    it('should call dismissLiveAlert', async function () {
      const sessionId = 123;
      const userId = 456;
      const request = buildRequest(sessionId);
      request.deserializedPayload = { userId };

      sinon.stub(usecases, 'dismissLiveAlert');
      usecases.dismissLiveAlert
        .withArgs({
          sessionId,
          userId,
        })
        .resolves();

      const response = await sessionLiveAlertController.dismissLiveAlert(request, hFake, {
        supervisingEventsRepository,
      });

      expect(response.statusCode).to.equal(204);
      sinon.assert.calledOnceWithExactly(supervisingEventsRepository.notifySessionChanged, { sessionId });
    });
  });

  describe('#validateLiveAlert', function () {
    const request = { params: { sessionId: 123, candidateId: 456 }, payload: { subcategory: 'EMBED_NOT_WORKING' } };

    it('should validate the alert and notify the invigilators', async function () {
      // given
      sinon.stub(usecases, 'validateLiveAlert').resolves();

      // when
      const response = await sessionLiveAlertController.validateLiveAlert(request, hFake, {
        supervisingEventsRepository,
      });

      // then
      expect(response.statusCode).to.equal(204);
      sinon.assert.calledOnceWithExactly(usecases.validateLiveAlert, {
        sessionId: 123,
        userId: 456,
        subcategory: 'EMBED_NOT_WORKING',
      });
      sinon.assert.calledOnceWithExactly(supervisingEventsRepository.notifySessionChanged, { sessionId: 123 });
    });

    it('should also notify the invigilators when the candidate has already answered', async function () {
      // given
      sinon.stub(usecases, 'validateLiveAlert').rejects(new ChallengeAlreadyAnsweredError());

      // when
      const error = await catchErr(sessionLiveAlertController.validateLiveAlert)(request, hFake, {
        supervisingEventsRepository,
      });

      // then
      expect(error).to.be.instanceOf(ChallengeAlreadyAnsweredError);
      sinon.assert.calledOnceWithExactly(supervisingEventsRepository.notifySessionChanged, { sessionId: 123 });
    });
  });
});

function buildRequest(sessionId, userId, firstName, lastName, birthdate) {
  return {
    params: { sessionId },
    auth: {
      credentials: {
        userId,
      },
    },
    payload: {
      data: {
        attributes: {
          'first-name': firstName,
          'last-name': lastName,
          birthdate: birthdate,
        },
        type: 'certification-candidates',
      },
    },
  };
}
