import { expect } from 'chai';

import { type Result, RESULT_STATUSES } from '../../../../../../src/certification/cpf/domain/models/Result.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  cpf: { buildResult: (props?: Partial<ConstructorParameters<typeof Result>[0]>) => Result };
};
const cpfBuilders = certificationDomainBuilder.cpf;

const RS_CODES = [
  { code: 'RS6894', startDate: '2024-11-28', minPixScore: 256 },
  { code: 'RS5875', startDate: '2022-02-25', minPixScore: 120 },
  { code: 'RS3807', startDate: '2018-01-04', minPixScore: 120 },
];

describe('Certification | CPF | Unit | Domain | Models | Result', function () {
  describe('#isInCpfScope', function () {
    context('when the certification is validated', function () {
      [
        { algorithmEngineVersion: AlgorithmEngineVersion.V1, framework: Frameworks.CORE },
        { algorithmEngineVersion: AlgorithmEngineVersion.V2, framework: Frameworks.CORE },
        { algorithmEngineVersion: AlgorithmEngineVersion.V2, framework: Frameworks.CLEA },
        { algorithmEngineVersion: AlgorithmEngineVersion.V2, framework: Frameworks.DROIT },
        { algorithmEngineVersion: AlgorithmEngineVersion.V2, framework: Frameworks.EDU_CPE },
        { algorithmEngineVersion: AlgorithmEngineVersion.V2, framework: Frameworks.EDU_2ND_DEGRE },
        { algorithmEngineVersion: AlgorithmEngineVersion.V2, framework: Frameworks.EDU_1ER_DEGRE },
        { algorithmEngineVersion: AlgorithmEngineVersion.V2, framework: Frameworks.PRO_SANTE },
      ].forEach(({ algorithmEngineVersion, framework }) => {
        it(`is true for a V${algorithmEngineVersion} ${framework} certification, the core being always certified alongside`, function () {
          // given
          const result = cpfBuilders.buildResult({
            status: RESULT_STATUSES.VALIDATED,
            algorithmEngineVersion,
            framework,
          });

          // when / then
          expect(result.isInCpfScope(RS_CODES)).to.equal(true);
        });
      });

      [Frameworks.CORE, Frameworks.CLEA].forEach((framework) => {
        it(`is true for a V3 ${framework} certification, which certifies the core`, function () {
          // given
          const result = cpfBuilders.buildResult({
            status: RESULT_STATUSES.VALIDATED,
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            framework,
          });

          // when / then
          expect(result.isInCpfScope(RS_CODES)).to.equal(true);
        });
      });

      [
        Frameworks.DROIT,
        Frameworks.PRO_SANTE,
        Frameworks.EDU_1ER_DEGRE,
        Frameworks.EDU_2ND_DEGRE,
        Frameworks.EDU_CPE,
      ].forEach((framework) => {
        it(`is false for a V3 ${framework} certification, which does not certify the core`, function () {
          // given
          const result = cpfBuilders.buildResult({
            status: RESULT_STATUSES.VALIDATED,
            algorithmEngineVersion: AlgorithmEngineVersion.V3,
            framework,
          });

          // when / then
          expect(result.isInCpfScope(RS_CODES)).to.equal(false);
        });
      });

      it('is false for an unknown algorithm engine version', function () {
        // given
        const result = cpfBuilders.buildResult({
          status: RESULT_STATUSES.VALIDATED,
          algorithmEngineVersion: 4,
          framework: Frameworks.CORE,
        });

        // when / then
        expect(result.isInCpfScope(RS_CODES)).to.equal(false);
      });
    });

    [
      { rsCode: 'RS3807', startedAt: '2020-06-01T10:00:00Z', pixScore: 119, expected: false },
      { rsCode: 'RS3807', startedAt: '2020-06-01T10:00:00Z', pixScore: 120, expected: true },
      { rsCode: 'RS5875', startedAt: '2023-06-01T10:00:00Z', pixScore: 119, expected: false },
      { rsCode: 'RS5875', startedAt: '2023-06-01T10:00:00Z', pixScore: 120, expected: true },
      { rsCode: 'RS6894', startedAt: '2026-11-01T10:00:00Z', pixScore: 255, expected: false },
      { rsCode: 'RS6894', startedAt: '2026-11-01T10:00:00Z', pixScore: 256, expected: true },
    ].forEach(({ rsCode, startedAt, pixScore, expected }) => {
      it(`is ${expected} for a score of ${pixScore} when the certification was taken under ${rsCode}`, function () {
        // given
        const result = cpfBuilders.buildResult({ startedAt: new Date(startedAt), pixScore });

        // when / then
        expect(result.isInCpfScope(RS_CODES)).to.equal(expected);
      });
    });

    it('is true without score, so that the result is excluded with a reason', function () {
      // given
      const result = cpfBuilders.buildResult({ pixScore: null });

      // when / then
      expect(result.isInCpfScope(RS_CODES)).to.equal(true);
    });

    it('is true without RS code at the start date, so that the result is excluded with a reason', function () {
      // given
      const result = cpfBuilders.buildResult({ startedAt: new Date('2017-12-01T10:00:00Z'), pixScore: 50 });

      // when / then
      expect(result.isInCpfScope(RS_CODES)).to.equal(true);
    });

    [RESULT_STATUSES.REJECTED, RESULT_STATUSES.CANCELLED, RESULT_STATUSES.CANCELLED_BY_JURY].forEach((status) => {
      it(`is false for a ${status} certification`, function () {
        // given
        const result = cpfBuilders.buildResult({
          status,
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          framework: Frameworks.CORE,
        });

        // when / then
        expect(result.isInCpfScope(RS_CODES)).to.equal(false);
      });
    });
  });

  describe('#findRsCode', function () {
    [
      { startedAt: '2018-01-04T10:00:00Z', expectedCode: 'RS3807' },
      { startedAt: '2022-01-15T10:00:00Z', expectedCode: 'RS3807' },
      { startedAt: '2022-02-24T10:00:00Z', expectedCode: 'RS3807' },
      { startedAt: '2022-02-25T10:00:00Z', expectedCode: 'RS5875' },
      { startedAt: '2024-11-27T10:00:00Z', expectedCode: 'RS5875' },
      { startedAt: '2024-11-28T10:00:00Z', expectedCode: 'RS6894' },
      { startedAt: '2026-12-16T10:00:00Z', expectedCode: 'RS6894' },
    ].forEach(({ startedAt, expectedCode }) => {
      it(`returns ${expectedCode} for a certification started at ${startedAt}`, function () {
        // given
        const result = cpfBuilders.buildResult({ startedAt: new Date(startedAt) });

        // when
        const rsCode = result.findRsCode(RS_CODES);

        // then
        expect(rsCode?.code).to.equal(expectedCode);
      });
    });

    it('takes the day of the start in Paris', function () {
      // given
      const result = cpfBuilders.buildResult({ startedAt: new Date('2024-11-27T23:30:00Z') });

      // when
      const rsCode = result.findRsCode(RS_CODES);

      // then
      expect(rsCode?.code).to.equal('RS6894');
    });

    it('does not depend on the order of the codes', function () {
      // given
      const result = cpfBuilders.buildResult({ startedAt: new Date('2023-06-01T10:00:00Z') });

      // when
      const rsCode = result.findRsCode(RS_CODES.toReversed());

      // then
      expect(rsCode?.code).to.equal('RS5875');
    });

    it('returns null for a certification started before the first code', function () {
      // given
      const result = cpfBuilders.buildResult({ startedAt: new Date('2017-12-01T10:00:00Z') });

      // when
      const rsCode = result.findRsCode(RS_CODES);

      // then
      expect(rsCode).to.equal(null);
    });
  });

  describe('constructor', function () {
    it('shapes the certification result as a passage of the CPF creation flux', function () {
      // when
      const result = cpfBuilders.buildResult({
        idTechnique: '00000000-0000-4000-8000-000000000001',
        nomNaissance: 'Summers',
        prenom1: 'Buffy',
        prenom2: 'Anne',
        prenom3: 'Elizabeth',
        birthdate: '1981-01-09',
        birthINSEECode: '75115',
        birthPostalCode: '75015',
        deliveredAt: new Date('2026-11-15T09:00:00Z'),
        pixScore: 512,
        modaliteAcces: 'CANDIDAT_LIBRE',
      });

      // then
      expect(result).to.deep.include({
        idTechnique: '00000000-0000-4000-8000-000000000001',
        obtentionCertification: 'PAR_SCORING',
        scoring: '512',
        dateDebutValidite: '2026-11-15',
        modaliteAcces: 'CANDIDAT_LIBRE',
        nomNaissance: 'Summers',
        prenom1: 'Buffy',
        prenom2: 'Anne',
        prenom3: 'Elizabeth',
        anneeNaissance: 1981,
        moisNaissance: 1,
        jourNaissance: 9,
        codeInsee: '75115',
        codePostal: null,
        codePaysNaissance: null,
      });
    });

    it('takes the day of the delivery in Paris as start of validity', function () {
      // when
      const result = cpfBuilders.buildResult({ deliveredAt: new Date('2026-06-30T22:30:00Z') });

      // then
      expect(result.dateDebutValidite).to.equal('2026-07-01');
    });

    it('has no birth date parts and no scoring when they are missing', function () {
      // when
      const result = cpfBuilders.buildResult({ birthdate: null, pixScore: null });

      // then
      expect(result).to.deep.include({ anneeNaissance: null, moisNaissance: null, jourNaissance: null, scoring: null });
    });

    describe('birth place', function () {
      it('gives only the country code when the candidate is born abroad', function () {
        // when
        const result = cpfBuilders.buildResult({ birthINSEECode: '99109', birthPostalCode: null });

        // then
        expect(result).to.deep.include({ codeInsee: null, codePostal: null, codePaysNaissance: '109' });
      });

      it('keeps a malformed INSEE code instead of falling back on the postal code', function () {
        // when
        const result = cpfBuilders.buildResult({ birthINSEECode: '7511', birthPostalCode: '75015' });

        // then
        expect(result).to.deep.include({ codeInsee: '7511', codePostal: null, codePaysNaissance: null });
      });

      it('gives only the postal code when there is no INSEE code', function () {
        // when
        const result = cpfBuilders.buildResult({ birthINSEECode: null, birthPostalCode: '75015' });

        // then
        expect(result).to.deep.include({ codeInsee: null, codePostal: '75015', codePaysNaissance: null });
      });

      it('gives no birth place when there is neither INSEE code nor postal code', function () {
        // when
        const result = cpfBuilders.buildResult({ birthINSEECode: null, birthPostalCode: null });

        // then
        expect(result).to.deep.include({ codeInsee: null, codePostal: null, codePaysNaissance: null });
      });
    });
  });

  describe('#exclude', function () {
    it('has no exclusion reason by default', function () {
      // given
      const result = cpfBuilders.buildResult();

      // then
      expect(result.exclusionReasons).to.deep.equal([]);
    });

    it('keeps the reasons why the result is excluded from the CPF', function () {
      // given
      const result = cpfBuilders.buildResult();

      // when
      result.exclude(['rsCode: no RS code at the start date']);

      // then
      expect(result.exclusionReasons).to.deep.equal(['rsCode: no RS code at the start date']);
    });
  });

  describe('#findSchemaViolations', function () {
    it('returns no reason when the result matches the CDC schema', function () {
      // given
      const result = cpfBuilders.buildResult();

      // when
      const reasons = result.findSchemaViolations();

      // then
      expect(reasons).to.deep.equal([]);
    });

    it('returns the Zod reasons of each attribute that does not match the CDC schema', function () {
      // given
      const result = cpfBuilders.buildResult({
        nomNaissance: 'Summers2',
        prenom1: 'B'.repeat(61),
        birthdate: null,
        pixScore: null,
        modaliteAcces: null,
      });

      // when
      const reasons = result.findSchemaViolations();

      // then
      expect(reasons).to.deep.equal([
        'scoring: Invalid input: expected string, received null',
        'modaliteAcces: Invalid option: expected one of "FORMATION_INITIALE_HORS_APPRENTISSAGE"|"CANDIDAT_LIBRE"',
        "nomNaissance: Invalid string: must match pattern /^[-A-Za-zÀ-ÖØ-öø-ÿ' ]+$/",
        'prenom1: Too big: expected string to have <=60 characters',
        'anneeNaissance: Invalid input: expected number, received null',
      ]);
    });

    it('returns a reason when the INSEE code is malformed', function () {
      // given
      const result = cpfBuilders.buildResult({ birthINSEECode: '7511', birthPostalCode: '75015' });

      // when
      const reasons = result.findSchemaViolations();

      // then
      expect(reasons).to.deep.equal(['codeInsee: Too small: expected string to have exactly 5 characters']);
    });

    it('returns a reason when the foreign INSEE code is malformed', function () {
      // given
      const result = cpfBuilders.buildResult({ birthINSEECode: '9910', birthPostalCode: null });

      // when
      const reasons = result.findSchemaViolations();

      // then
      expect(reasons).to.deep.equal(['codePaysNaissance: Too small: expected string to have exactly 3 characters']);
    });
  });
});
