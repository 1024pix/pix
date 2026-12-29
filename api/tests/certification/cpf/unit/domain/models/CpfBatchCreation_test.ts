import { expect } from 'chai';

import { InvalidCpfBatchHeaderError } from '../../../../../../src/certification/cpf/domain/errors.ts';
import { CpfBatchCreation } from '../../../../../../src/certification/cpf/domain/models/CpfBatchCreation.ts';
import type { Result } from '../../../../../../src/certification/cpf/domain/models/Result.ts';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErrSync } from '../../../../../tooling/test-utils/error.ts';

const certificationDomainBuilder = domainBuilder.certification as {
  cpf: {
    buildCpfBatchCreation: (props?: Partial<ConstructorParameters<typeof CpfBatchCreation>[0]>) => CpfBatchCreation;
    buildResult: (props?: Partial<ConstructorParameters<typeof Result>[0]>) => Result;
  };
};
const cpfBuilders = certificationDomainBuilder.cpf;

const HEADER = {
  idFlux: '6e3c7378-1110-497a-0110-dc405f903ed9',
  idClient: '00XXX000',
  idContrat: 'XXXXXX000000',
  rsCodes: [
    { code: 'RS6894', startDate: '2024-11-28', minPixScore: 256 },
    { code: 'RS5875', startDate: '2022-02-25', minPixScore: 120 },
  ],
};

describe('Certification | CPF | Unit | Domain | Models | CpfBatchCreation', function () {
  describe('#create', function () {
    it('groups the validated results by the RS code of their start date', function () {
      // given
      const recentResult = cpfBuilders.buildResult({ idTechnique: id(1), startedAt: new Date('2026-11-01T09:00:00Z') });
      const oldResult = cpfBuilders.buildResult({ idTechnique: id(2), startedAt: new Date('2023-06-01T09:00:00Z') });
      const otherRecentResult = cpfBuilders.buildResult({
        idTechnique: id(3),
        startedAt: new Date('2026-11-02T09:00:00Z'),
      });

      // when
      const cpfBatchCreation = CpfBatchCreation.create({
        ...HEADER,
        results: [recentResult, oldResult, otherRecentResult],
      });

      // then
      expect(cpfBatchCreation).to.deep.equal(
        cpfBuilders.buildCpfBatchCreation({
          idFlux: HEADER.idFlux,
          idClient: HEADER.idClient,
          idContrat: HEADER.idContrat,
          certifications: [
            { rsCode: 'RS6894', results: [recentResult, otherRecentResult] },
            { rsCode: 'RS5875', results: [oldResult] },
          ],
        }),
      );
    });

    it('excludes each result without RS code or that does not match the CDC schema, with its reasons', function () {
      // given
      const declarableResult = cpfBuilders.buildResult({ idTechnique: id(4) });
      const tooOldResult = cpfBuilders.buildResult({ idTechnique: id(1), startedAt: new Date('2020-01-01T09:00:00Z') });
      const invalidResult = cpfBuilders.buildResult({ idTechnique: id(2), nomNaissance: 'Summers2' });
      const tooOldAndInvalidResult = cpfBuilders.buildResult({
        idTechnique: id(3),
        startedAt: new Date('2020-01-01T09:00:00Z'),
        pixScore: null,
      });

      // when
      const cpfBatchCreation = CpfBatchCreation.create({
        ...HEADER,
        results: [declarableResult, tooOldResult, invalidResult, tooOldAndInvalidResult],
      });

      // then
      expect(cpfBatchCreation).to.deep.equal(
        cpfBuilders.buildCpfBatchCreation({
          idFlux: HEADER.idFlux,
          idClient: HEADER.idClient,
          idContrat: HEADER.idContrat,
          certifications: [{ rsCode: 'RS6894', results: [cpfBuilders.buildResult({ idTechnique: id(4) })] }],
          excludedResults: [
            excluded(cpfBuilders.buildResult({ idTechnique: id(1), startedAt: new Date('2020-01-01T09:00:00Z') }), [
              'rsCode: no RS code at the start date',
            ]),
            excluded(cpfBuilders.buildResult({ idTechnique: id(2), nomNaissance: 'Summers2' }), [
              "nomNaissance: Invalid string: must match pattern /^[-A-Za-zÀ-ÖØ-öø-ÿ' ]+$/",
            ]),
            excluded(
              cpfBuilders.buildResult({
                idTechnique: id(3),
                startedAt: new Date('2020-01-01T09:00:00Z'),
                pixScore: null,
              }),
              ['rsCode: no RS code at the start date', 'scoring: Invalid input: expected string, received null'],
            ),
          ],
        }),
      );
    });
  });

  describe('#validatedResults', function () {
    it('returns the results of every certification', function () {
      // given
      const recentResult = cpfBuilders.buildResult({ idTechnique: id(1) });
      const oldResult = cpfBuilders.buildResult({ idTechnique: id(2), startedAt: new Date('2023-06-01T09:00:00Z') });
      const cpfBatchCreation = cpfBuilders.buildCpfBatchCreation({
        certifications: [
          { rsCode: 'RS6894', results: [recentResult] },
          { rsCode: 'RS5875', results: [oldResult] },
        ],
      });

      // when
      const validatedResults = cpfBatchCreation.validatedResults;

      // then
      expect(validatedResults).to.deep.equal([recentResult, oldResult]);
    });
  });

  describe('#create with an invalid header', function () {
    it('throws with the Zod reasons of each header attribute that does not match the CDC schema', function () {
      // when
      const error = catchErrSync(() =>
        CpfBatchCreation.create({
          idFlux: 'f'.repeat(51),
          idClient: '1234',
          idContrat: '',
          rsCodes: [
            { code: 'RS6894', startDate: '2024-11-28', minPixScore: -1 },
            { code: 'RS5875', startDate: '2022-02-30', minPixScore: 120 },
          ],
          results: [],
        }),
      )();

      // then
      expect(error).to.be.instanceOf(InvalidCpfBatchHeaderError);
      expect(error.message).to.equal(
        'The CPF batch header is invalid: ' +
          'idFlux: Too big: expected string to have <=50 characters | ' +
          'idClient: Too small: expected string to have exactly 8 characters | ' +
          'idContrat: Too small: expected string to have >=1 characters | ' +
          'rsCodes.0.minPixScore: Too small: expected number to be >=0 | ' +
          'rsCodes.1.startDate: Invalid ISO date',
      );
    });

    it('requires at least one RS code', function () {
      // when
      const error = catchErrSync(() => CpfBatchCreation.create({ ...HEADER, rsCodes: [], results: [] }))();

      // then
      expect(error).to.be.instanceOf(InvalidCpfBatchHeaderError);
      expect(error.message).to.equal(
        'The CPF batch header is invalid: rsCodes: Too small: expected array to have >=1 items',
      );
    });
  });
});

function id(index: number) {
  return `00000000-0000-4000-8000-00000000000${index}` as const;
}

function excluded(result: Result, reasons: string[]) {
  result.exclude(reasons);
  return result;
}
