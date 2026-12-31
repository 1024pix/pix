import { expect } from 'chai';
import sinon from 'sinon';

import { certificationCandidateController } from '../../../../../src/certification/session-management/application/certification-candidate-controller.js';
import { usecases } from '../../../../../src/certification/session-management/domain/usecases/index.js';
import { hFake } from '../../../../tooling/mocks/hapi.mock.js';

describe('Certification | Session Management | Unit | Application | Controller | Certification Candidate', function () {
  describe('#authorizeToStart', function () {
    beforeEach(function () {
      sinon.stub(usecases, 'authorizeCandidateToStart').resolves();
      sinon.stub(usecases, 'unauthorizeCandidateToStart').resolves();
    });

    it('should authorize the candidate and return a 204 status code', async function () {
      // given
      const request = {
        params: { certificationCandidateId: 99 },
        payload: { 'authorized-to-start': true },
      };

      // when
      const response = await certificationCandidateController.authorizeToStart(request, hFake);

      // then
      expect(response.statusCode).to.equal(204);
      sinon.assert.calledOnceWithExactly(usecases.authorizeCandidateToStart, { candidateId: 99 });
      sinon.assert.notCalled(usecases.unauthorizeCandidateToStart);
    });

    it('should unauthorize the candidate and return a 204 status code', async function () {
      // given
      const request = {
        params: { certificationCandidateId: 99 },
        payload: { 'authorized-to-start': false },
      };

      // when
      const response = await certificationCandidateController.authorizeToStart(request, hFake);

      // then
      expect(response.statusCode).to.equal(204);
      sinon.assert.calledOnceWithExactly(usecases.unauthorizeCandidateToStart, { candidateId: 99 });
      sinon.assert.notCalled(usecases.authorizeCandidateToStart);
    });
  });

  describe('#endAssessmentByInvigilator', function () {
    it('should call the endAssessmentByInvigilator use case', async function () {
      // given
      sinon.stub(usecases, 'endAssessmentByInvigilator');
      usecases.endAssessmentByInvigilator.resolves();

      // when
      await certificationCandidateController.endAssessmentByInvigilator({
        params: { certificationCandidateId: 2 },
      });

      // then
      sinon.assert.calledWithExactly(usecases.endAssessmentByInvigilator, { certificationCandidateId: 2 });
    });
  });
});
