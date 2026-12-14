import { expect } from 'chai';
import sinon from 'sinon';

import { updateEduV3ExternalJuryResult } from '../../../../../../src/certification/session-management/domain/usecases/update-edu-v3-external-jury-result.js';
import { PIX_PLUS_EDU_EXTERNAL_LEVELS } from '../../../../../../src/certification/shared/domain/constants/mesh-configuration.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';

describe('Certification | Session-management | Unit | Domain | UseCases | update-edu-v3-external-jury-result', function () {
  it('updates the jury certification and its certification result in a transaction', async function () {
    // given
    sinon.stub(DomainTransaction, 'execute').callsFake((callback) => callback());
    const juryCertification = { updateEduV3ExternalJuryResult: sinon.stub() };
    const juryCertificationRepository = {
      get: sinon.stub(),
      update: sinon.stub().resolves(),
    };
    juryCertificationRepository.get.withArgs({ certificationCourseId: 123 }).resolves(juryCertification);
    const certificationResultAdapter = { updateEduV3ExternalJuryResult: sinon.stub().resolves() };

    // when
    const result = await updateEduV3ExternalJuryResult({
      certificationCourseId: 123,
      eduV3ExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
      juryCertificationRepository,
      certificationResultAdapter,
    });

    // then
    expect(juryCertification.updateEduV3ExternalJuryResult).to.have.been.calledOnceWithExactly(
      PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
    );
    expect(juryCertificationRepository.update).to.have.been.calledOnceWithExactly(juryCertification);
    expect(certificationResultAdapter.updateEduV3ExternalJuryResult).to.have.been.calledOnceWithExactly({
      certificationCourseId: 123,
      eduV3ExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
    });
    expect(DomainTransaction.execute).to.have.been.calledOnce;
    expect(result).to.equal(juryCertification);
  });
});
