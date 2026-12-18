import { expect } from 'chai';

import {
  ACCESS_MODALITIES,
  PENDING_CERTIFICATION_RESULT_STATUS,
} from '../../../../../../src/certification/results/domain/constants.ts';
import { PendingCertificationResult } from '../../../../../../src/certification/results/domain/models/PendingCertificationResult.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';

describe('Certification | Results | Unit | Domain | Models | PendingCertificationResult', function () {
  describe('#validate', function () {
    let validProps: ConstructorParameters<typeof PendingCertificationResult>[0];

    beforeEach(function () {
      validProps = {
        id: '7c56d60d-27e7-410b-9228-0e81192fb7ec',
        algorithmEngineVersion: AlgorithmEngineVersion.V3,
        firstName: 'Buffy',
        middleName: 'Anne',
        thirdName: 'Elizabeth',
        lastName: 'Summers',
        externalId: 'EXT123',
        nationalStudentId: '123456789AB',
        birthdate: '1981-01-18',
        birthplace: 'Sunnydale',
        birthPostalCode: '95000',
        birthINSEECode: '95001',
        birthCountry: 'France',
        sex: 'F',
        verificationCode: 'P-VERIFCOD',
        certificationCenter: 'Centre de certification',
        startedAt: new Date('2025-12-30'),
        framework: Frameworks.CORE,
        accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE,
      };
    });

    it('sets the pending status', function () {
      // when
      const pendingCertificationResult = new PendingCertificationResult(validProps);

      // then
      expect(pendingCertificationResult.status).to.equal(PENDING_CERTIFICATION_RESULT_STATUS);
    });

    [AlgorithmEngineVersion.V2, AlgorithmEngineVersion.V3].forEach((algorithmEngineVersion) => {
      it(`returns null for a valid V${algorithmEngineVersion} pending certification result`, function () {
        // given
        const pendingCertificationResult = new PendingCertificationResult({ ...validProps, algorithmEngineVersion });

        // when
        const error = pendingCertificationResult.validate();

        // then
        expect(error).to.equal(null);
      });
    });

    Object.values(Frameworks).forEach((framework) => {
      it(`returns null for framework "${framework}"`, function () {
        // given
        const pendingCertificationResult = new PendingCertificationResult({ ...validProps, framework });

        // when
        const error = pendingCertificationResult.validate();

        // then
        expect(error).to.equal(null);
      });
    });

    Object.values(ACCESS_MODALITIES).forEach((accessModality) => {
      it(`returns null for accessModality "${accessModality}"`, function () {
        // given
        const pendingCertificationResult = new PendingCertificationResult({ ...validProps, accessModality });

        // when
        const error = pendingCertificationResult.validate();

        // then
        expect(error).to.equal(null);
      });
    });

    it('returns an error for an unknown accessModality', function () {
      // given
      const pendingCertificationResult = new PendingCertificationResult({
        ...validProps,
        // @ts-expect-error: invalid on purpose
        accessModality: 'UNKNOWN',
      });

      // when
      const error = pendingCertificationResult.validate();

      // then
      expect(invalidFieldsOf(error)).to.include('accessModality');
    });

    it('returns null for sex "M"', function () {
      // given
      const pendingCertificationResult = new PendingCertificationResult({ ...validProps, sex: 'M' });

      // when
      const error = pendingCertificationResult.validate();

      // then
      expect(error).to.equal(null);
    });

    ['', 'X'].forEach((sex) => {
      it(`returns an error for sex "${sex}"`, function () {
        // given
        const pendingCertificationResult = new PendingCertificationResult({ ...validProps, sex });

        // when
        const error = pendingCertificationResult.validate();

        // then
        expect(invalidFieldsOf(error)).to.include('sex');
      });
    });

    it('returns null when nullable fields are null', function () {
      // given
      const pendingCertificationResult = new PendingCertificationResult({
        ...validProps,
        algorithmEngineVersion: AlgorithmEngineVersion.V2,
        firstName: null,
        middleName: null,
        thirdName: null,
        lastName: null,
        externalId: null,
        nationalStudentId: null,
        birthdate: null,
        birthplace: null,
        birthPostalCode: null,
        birthINSEECode: null,
        birthCountry: null,
        sex: null,
      });

      // when
      const error = pendingCertificationResult.validate();

      // then
      expect(error).to.equal(null);
    });

    it('returns an error for a V1 certification', function () {
      // given
      const pendingCertificationResult = new PendingCertificationResult({
        ...validProps,
        algorithmEngineVersion: AlgorithmEngineVersion.V1,
      });

      // when
      const error = pendingCertificationResult.validate();

      // then
      expect(error).to.deep.equal(['algorithmEngineVersion: Invalid option: expected one of 2|3']);
    });

    it('returns an error for an unknown framework', function () {
      // given
      // @ts-expect-error: invalid on purpose
      const pendingCertificationResult = new PendingCertificationResult({ ...validProps, framework: 'UNKNOWN' });

      // when
      const error = pendingCertificationResult.validate();

      // then
      expect(invalidFieldsOf(error)).to.include('framework');
    });

    it('returns an error for an id that is not a uuid', function () {
      // given
      // @ts-expect-error: invalid on purpose
      const pendingCertificationResult = new PendingCertificationResult({ ...validProps, id: 'not-a-uuid' });

      // when
      const error = pendingCertificationResult.validate();

      // then
      expect(invalidFieldsOf(error)).to.include('id');
    });

    ['verificationCode', 'certificationCenter', 'startedAt', 'accessModality'].forEach((field) => {
      it(`returns an error for a missing "${field}"`, function () {
        // given
        const pendingCertificationResult = new PendingCertificationResult({ ...validProps, [field]: null });

        // when
        const error = pendingCertificationResult.validate();

        // then
        expect(invalidFieldsOf(error)).to.include(field);
      });
    });
  });
});

function invalidFieldsOf(errors: string[] | null) {
  return (errors ?? []).map((reason) => reason.split(':')[0]);
}
