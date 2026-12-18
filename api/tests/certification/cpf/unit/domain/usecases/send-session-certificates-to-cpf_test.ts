import { expect } from 'chai';
import sinon from 'sinon';

import { InvalidCpfBatchHeaderError } from '../../../../../../src/certification/cpf/domain/errors.ts';
import type { CpfBatchCreation } from '../../../../../../src/certification/cpf/domain/models/CpfBatchCreation.ts';
import { type Result, RESULT_STATUSES } from '../../../../../../src/certification/cpf/domain/models/Result.ts';
import { sendSessionCertificatesToCpf } from '../../../../../../src/certification/cpf/domain/usecases/send-session-certificates-to-cpf.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const certificationDomainBuilder = domainBuilder.certification as {
  cpf: {
    buildCpfBatchCreation: (props?: Partial<ConstructorParameters<typeof CpfBatchCreation>[0]>) => CpfBatchCreation;
    buildResult: (props?: Partial<ConstructorParameters<typeof Result>[0]>) => Result;
  };
};
const cpfBuilders = certificationDomainBuilder.cpf;

const SESSION_ID = 123;
const ID_FLUX = '6e3c7378-1110-497a-0110-dc405f903ed9';
const cpfConfiguration = {
  idClient: '00XXX000',
  idContrat: 'XXXXXX000000',
  rsCodes: [
    { code: 'RS6894', startDate: '2024-11-28' },
    { code: 'RS5875', startDate: '2022-02-25' },
  ],
};

describe('Certification | CPF | Unit | Domain | UseCases | send-session-certificates-to-cpf', function () {
  let resultRepository: { findPublishedBySessionId: sinon.SinonStub };

  beforeEach(function () {
    resultRepository = { findPublishedBySessionId: sinon.stub() };
  });

  it('returns the batch of the published results to declare to the CPF', async function () {
    // given
    const recentResult = cpfBuilders.buildResult({ idTechnique: id(1), startedAt: new Date('2026-11-01T09:00:00Z') });
    const oldResult = cpfBuilders.buildResult({ idTechnique: id(2), startedAt: new Date('2023-06-01T09:00:00Z') });
    resultRepository.findPublishedBySessionId.withArgs(SESSION_ID).resolves([recentResult, oldResult]);

    // when
    const selection = await sendSessionCertificatesToCpf({
      sessionId: SESSION_ID,
      idFlux: ID_FLUX,
      cpfConfiguration,
      resultRepository,
    });

    // then
    expect(selection).to.deep.equal({
      publishedCount: 2,
      outOfScopeCount: 0,
      cpfBatchCreation: cpfBuilders.buildCpfBatchCreation({
        idFlux: ID_FLUX,
        ...cpfConfiguration,
        validatedResults: [recentResult, oldResult],
      }),
    });
  });

  it('leaves out the results that are not in the CPF scope', async function () {
    // given
    const validatedResult = cpfBuilders.buildResult({ idTechnique: id(1) });
    const rejectedResult = cpfBuilders.buildResult({ idTechnique: id(2), status: RESULT_STATUSES.REJECTED });
    const v3DroitResult = cpfBuilders.buildResult({
      idTechnique: id(3),
      algorithmEngineVersion: AlgorithmEngineVersion.V3,
      framework: Frameworks.DROIT,
    });
    resultRepository.findPublishedBySessionId
      .withArgs(SESSION_ID)
      .resolves([validatedResult, rejectedResult, v3DroitResult]);

    // when
    const selection = await sendSessionCertificatesToCpf({
      sessionId: SESSION_ID,
      idFlux: ID_FLUX,
      cpfConfiguration,
      resultRepository,
    });

    // then
    expect(selection).to.deep.equal({
      publishedCount: 3,
      outOfScopeCount: 2,
      cpfBatchCreation: cpfBuilders.buildCpfBatchCreation({
        idFlux: ID_FLUX,
        ...cpfConfiguration,
        validatedResults: [validatedResult],
      }),
    });
  });

  it('excludes the results that cannot be declared, with their reasons', async function () {
    // given
    const validResult = cpfBuilders.buildResult({ idTechnique: id(1) });
    const invalidResult = cpfBuilders.buildResult({ idTechnique: id(2), pixScore: null });
    resultRepository.findPublishedBySessionId.withArgs(SESSION_ID).resolves([validResult, invalidResult]);

    // when
    const selection = await sendSessionCertificatesToCpf({
      sessionId: SESSION_ID,
      idFlux: ID_FLUX,
      cpfConfiguration,
      resultRepository,
    });

    // then
    const excludedResult = cpfBuilders.buildResult({ idTechnique: id(2), pixScore: null });
    excludedResult.exclude(['scoring: Invalid input: expected string, received null']);
    expect(selection).to.deep.equal({
      publishedCount: 2,
      outOfScopeCount: 0,
      cpfBatchCreation: cpfBuilders.buildCpfBatchCreation({
        idFlux: ID_FLUX,
        ...cpfConfiguration,
        validatedResults: [cpfBuilders.buildResult({ idTechnique: id(1) })],
        excludedResults: [excludedResult],
      }),
    });
  });

  it('returns an empty batch when the session has no published result', async function () {
    // given
    resultRepository.findPublishedBySessionId.withArgs(SESSION_ID).resolves([]);

    // when
    const selection = await sendSessionCertificatesToCpf({
      sessionId: SESSION_ID,
      idFlux: ID_FLUX,
      cpfConfiguration,
      resultRepository,
    });

    // then
    expect(selection).to.deep.equal({
      publishedCount: 0,
      outOfScopeCount: 0,
      cpfBatchCreation: cpfBuilders.buildCpfBatchCreation({ idFlux: ID_FLUX, ...cpfConfiguration }),
    });
  });

  it('throws when the header of the batch is invalid', async function () {
    // given
    resultRepository.findPublishedBySessionId.withArgs(SESSION_ID).resolves([cpfBuilders.buildResult()]);
    const invalidConfiguration = { idClient: undefined, idContrat: 'XXXXXX000000', rsCodes: [] };

    // when
    const error = await catchErr(sendSessionCertificatesToCpf)({
      sessionId: SESSION_ID,
      idFlux: ID_FLUX,
      cpfConfiguration: invalidConfiguration,
      resultRepository,
    });

    // then
    expect(error).to.be.instanceOf(InvalidCpfBatchHeaderError);
    expect(error.message).to.equal(
      'The CPF batch header is invalid: idClient: Invalid input: expected string, received undefined | rsCodes: Too small: expected array to have >=1 items',
    );
  });
});

function id(index: number) {
  return `00000000-0000-4000-8000-00000000000${index}` as const;
}
