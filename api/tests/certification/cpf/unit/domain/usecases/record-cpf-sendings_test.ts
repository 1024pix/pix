import { expect } from 'chai';
import sinon from 'sinon';

import { recordCpfSendings } from '../../../../../../src/certification/cpf/domain/usecases/record-cpf-sendings.ts';
import { buildCpfBatchCreation } from '../../../../../tooling/domain-builder/factory/certification/cpf/build-cpf-batch-creation.ts';
import { buildResult } from '../../../../../tooling/domain-builder/factory/certification/cpf/build-result.ts';

describe('Certification | CPF | Unit | Domain | UseCases | record-cpf-sendings', function () {
  it('records the sent and the excluded certifications of the batch', async function () {
    // given
    const sentAt = new Date('2026-11-15T09:00:00Z');
    const cpfSendingRepository = { saveSent: sinon.stub().resolves(), saveExcluded: sinon.stub().resolves() };
    const excludedResult = buildResult({ idTechnique: id(3) });
    excludedResult.exclude(['scoring: invalid']);
    const cpfBatchCreation = buildCpfBatchCreation({
      idFlux: 'id-flux',
      certifications: [
        { rsCode: 'RS5875', results: [buildResult({ idTechnique: id(1) })] },
        { rsCode: 'RS6894', results: [buildResult({ idTechnique: id(2) })] },
      ],
      excludedResults: [excludedResult],
    });

    // when
    await recordCpfSendings({ cpfBatchCreation, sentAt, cpfSendingRepository });

    // then
    expect(cpfSendingRepository.saveSent).to.have.been.calledOnceWithExactly({
      certificationResultIds: [id(1), id(2)],
      idFlux: 'id-flux',
      sentAt,
    });
    expect(cpfSendingRepository.saveExcluded).to.have.been.calledOnceWithExactly([
      { certificationResultId: id(3), exclusionReasons: ['scoring: invalid'] },
    ]);
  });
});

function id(index: number) {
  return `00000000-0000-4000-8000-00000000000${index}` as const;
}
