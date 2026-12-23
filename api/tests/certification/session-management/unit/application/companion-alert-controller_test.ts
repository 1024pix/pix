import type { Request, ResponseObject } from '@hapi/hapi';
import { expect } from 'chai';
import sinon from 'sinon';

import { companionAlertController } from '../../../../../src/certification/session-management/application/companion-alert-controller.js';
import { usecases } from '../../../../../src/certification/session-management/domain/usecases/index.js';
import type * as supervisingEventsRepository from '../../../../../src/certification/shared/infrastructure/repositories/supervising-events-repository.ts';
import { hFake } from '../../../../tooling/mocks/hapi.mock.js';

describe('Certification | Session Management | Unit | Application | Controller | Companion Alert', function () {
  describe('#clear', function () {
    it('should clear the alert, then notify the invigilators', async function () {
      // given
      const clearCompanionAlert = sinon.stub(usecases, 'clearCompanionAlert').resolves();
      const notifySessionChanged = sinon.stub();
      const request = { params: { sessionId: 123, userId: 456 } } as unknown as Request;

      // when
      const response = (await companionAlertController.clear(request, hFake, {
        supervisingEventsRepository: { notifySessionChanged } as unknown as typeof supervisingEventsRepository,
      })) as ResponseObject;

      // then
      expect(response.statusCode).to.equal(204);
      sinon.assert.calledOnceWithExactly(clearCompanionAlert, { sessionId: 123, userId: 456 });
      sinon.assert.calledOnceWithExactly(notifySessionChanged, { sessionId: 123 });
      sinon.assert.callOrder(clearCompanionAlert, notifySessionChanged);
    });
  });
});
