import { expect } from 'chai';
import sinon from 'sinon';

import { sessionController } from '../../../../../src/certification/enrolment/application/session-controller.js';
import { usecases } from '../../../../../src/certification/enrolment/domain/usecases/index.js';
import { normalize } from '../../../../../src/shared/infrastructure/utils/string-utils.js';
import { hFake } from '../../../../tooling/mocks/hapi.mock.js';

describe('Certification | Enrolment | Unit | Application | Controller | session-controller', function () {
  describe('#delete', function () {
    it('should delete the session', async function () {
      // given
      const sessionId = 1;
      const userId = 1;
      sinon.stub(usecases, 'deleteSession');
      const request = {
        params: { sessionId },
        auth: {
          credentials: {
            userId,
          },
        },
      };

      // when
      await sessionController.remove(request, hFake);

      // then
      expect(usecases.deleteSession).to.have.been.calledWithExactly({
        sessionId,
      });
    });
  });

  describe('#createCandidateParticipation', function () {
    it('should return candidate information', async function () {
      // given
      const sessionId = 123;
      const userId = 274939274;
      const firstName = 'Jeanne';
      const lastName = 'Serge';
      const birthdate = '2020-10-10';

      const request = {
        payload: {
          data: {
            attributes: {
              'first-name': firstName,
              'last-name': lastName,
              birthdate,
            },
          },
        },
        auth: { credentials: { userId } },
        params: { sessionId },
        headers: { origin: 'https://app.pix.fr' },
      };
      const candidate = {
        firstName,
        lastName,
        birthdate,
        sessionId,
        hasSeenCertificationInstructions: false,
      };

      sinon.stub(usecases, 'registerCandidateParticipation').resolves();
      usecases.registerCandidateParticipation
        .withArgs({
          userId,
          sessionId,
          firstName,
          lastName,
          birthdate,
          isFrenchDomainExtension: true,
          normalizeStringFnc: normalize,
        })
        .resolves(candidate);

      // when
      const response = await sessionController.createCandidateParticipation(request, hFake);

      // then
      expect(response.source).to.deep.equal({
        data: {
          attributes: {
            birthdate,
            'first-name': firstName,
            'has-seen-certification-instructions': false,
            'last-name': lastName,
            'session-id': sessionId,
          },
          type: 'certification-candidates',
        },
      });
    });
  });
});
