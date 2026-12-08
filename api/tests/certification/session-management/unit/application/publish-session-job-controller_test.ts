import { expect } from 'chai';
import sinon from 'sinon';

import { PublishSessionJobController } from '../../../../../src/certification/session-management/application/publish-session-job-controller.js';
import { PublishSessionJob } from '../../../../../src/certification/session-management/domain/models/PublishSessionJob.js';
import { usecases } from '../../../../../src/certification/session-management/domain/usecases/index.js';
import {
  CORRELATION_METADATA,
  executeInContext,
  getInContext,
} from '../../../../../src/shared/infrastructure/execution-context-manager.js';

describe('Certification | Session Management | Unit | Application | PublishSessionJobController', function () {
  describe('#handle', function () {
    it('adds the sessionId as correlation info before publishing the session', async function () {
      // given
      let correlationMetadata: unknown;
      const publishSession = sinon.stub(usecases, 'publishSession').callsFake(() => {
        correlationMetadata = getInContext(CORRELATION_METADATA, null);
        return Promise.resolve();
      });
      const controller = new PublishSessionJobController();
      const data = new PublishSessionJob({ sessionId: 123 });

      // when
      await executeInContext({}, () => controller.handle({ data }));

      // then
      expect(publishSession).to.have.been.calledOnceWithExactly(data);
      expect(correlationMetadata).to.deep.equal({ sessionId: 123 });
    });
  });
});
