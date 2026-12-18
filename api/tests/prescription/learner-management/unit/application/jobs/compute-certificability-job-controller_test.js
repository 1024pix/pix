import { expect } from 'chai';
import sinon from 'sinon';

import { config } from '../../../../../../config/config.js';
import { ComputeCertificabilityJobController } from '../../../../../../src/prescription/learner-management/application/jobs/compute-certificability-job-controller.js';
import { usecases } from '../../../../../../src/prescription/learner-management/domain/usecases/index.js';
import { featureToggles } from '../../../../../../src/shared/infrastructure/feature-toggles/index.js';
import { logger } from '../../../../../../src/shared/infrastructure/utils/logger.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | Prescription | Application | Jobs | computeCertificabilityJobController', function () {
  it('should take its local concurrency from the configuration', function () {
    // given
    sinon.stub(config.pgBoss, 'computeCertificabilityJobLocalConcurrency').value(7);

    // when
    const controller = new ComputeCertificabilityJobController();

    // then
    expect(controller.localConcurrency).to.equal(7);
  });

  describe('#handle', function () {
    let computeStub;

    beforeEach(function () {
      computeStub = sinon.stub(usecases, 'computeOrganizationLearnersCertificability').resolves();
      sinon.stub(logger, 'error');
      sinon.stub(featureToggles, 'get').withArgs('computeCertificabilityBatchSize').resolves(2);
    });

    it('should call usecase by batches of the size given by the feature toggle', async function () {
      // when
      await new ComputeCertificabilityJobController().handle({ data: { organizationLearnerIds: [1, 2, 3] } });

      // then
      expect(computeStub.args).to.deep.equal([[{ organizationLearnerIds: [1, 2] }], [{ organizationLearnerIds: [3] }]]);
      expect(logger.error).not.to.have.been.called;
    });

    it('should retry learners one by one when their batch fails, and go on with the next ones', async function () {
      // given
      const error = new Error('learner 2 cannot be computed');
      computeStub.withArgs({ organizationLearnerIds: [1, 2] }).rejects(error);
      computeStub.withArgs({ organizationLearnerIds: [2] }).rejects(error);

      // when
      await new ComputeCertificabilityJobController().handle({ data: { organizationLearnerIds: [1, 2, 3, 4] } });

      // then
      expect(computeStub.args).to.deep.equal([
        [{ organizationLearnerIds: [1, 2] }],
        [{ organizationLearnerIds: [1] }],
        [{ organizationLearnerIds: [2] }],
        [{ organizationLearnerIds: [3, 4] }],
      ]);
      expect(logger.error).to.have.been.calledTwice;
      expect(logger.error.secondCall.args[0]).to.deep.equal({ err: error, organizationLearnerId: 2 });
    });

    [0, -1, 1.5, '100'].forEach(function (batchSize) {
      it(`should throw when the batch size is ${JSON.stringify(batchSize)}`, async function () {
        // given
        featureToggles.get.withArgs('computeCertificabilityBatchSize').resolves(batchSize);
        const controller = new ComputeCertificabilityJobController();

        // when
        const error = await catchErr(controller.handle, controller)({ data: { organizationLearnerIds: [1] } });

        // then
        expect(error.message).to.contain('computeCertificabilityBatchSize must be a positive integer');
        expect(computeStub).not.to.have.been.called;
      });
    });
  });
});
