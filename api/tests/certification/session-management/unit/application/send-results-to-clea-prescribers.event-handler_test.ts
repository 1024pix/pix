import { expect } from 'chai';
import sinon from 'sinon';

import { SendResultsToCleaPrescribersEventHandler } from '../../../../../src/certification/session-management/application/send-results-to-clea-prescribers.event-handler.js';
import { usecases } from '../../../../../src/certification/session-management/domain/usecases/index.js';
import {
  CORRELATION_METADATA,
  executeInContext,
  getInContext,
} from '../../../../../src/shared/infrastructure/execution-context-manager.js';

describe('Certification | Session Management | Unit | Application | SendResultsToCleaPrescribersEventHandler', function () {
  describe('#handle', function () {
    it('adds the sessionId as correlation info before sending the results', async function () {
      // given
      let correlationMetadata: unknown;
      const sendCleaSessionResultsToReferers = sinon
        .stub(usecases, 'sendCleaSessionResultsToReferers')
        .callsFake(() => {
          correlationMetadata = getInContext(CORRELATION_METADATA, null);
          return Promise.resolve();
        });
      const handler = new SendResultsToCleaPrescribersEventHandler();
      const data = { sessionId: 123, publishedAt: new Date('2026-01-01') };

      // when
      await executeInContext({}, () => handler.handle({ data }));

      // then
      expect(sendCleaSessionResultsToReferers).to.have.been.calledOnceWithExactly({ sessionId: 123 });
      expect(correlationMetadata).to.deep.equal({ sessionId: 123 });
    });
  });
});
