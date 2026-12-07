import type { UUID } from 'node:crypto';

import { expect } from 'chai';

import type {
  LearnerDataProps,
  PendingCertificationDataProps,
} from '../../../../../../../src/certification/results/domain/models/factories/CertificationResultSourceData.ts';
import { PendingCertificationResultFactory } from '../../../../../../../src/certification/results/domain/models/factories/PendingCertificationResultFactory.ts';
import { UserCertificationResult } from '../../../../../../../src/certification/results/domain/models/NewCertificationResult.ts';
import { AlgorithmEngineVersion } from '../../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { domainBuilder as untypedDomainBuilder } from '../../../../../../tooling/domain-builder/domain-builder.js';
import type { buildPendingCertificationResult } from '../../../../../../tooling/domain-builder/factory/certification/results/build-pending-certification-result.ts';

const domainBuilder = untypedDomainBuilder as {
  certification: { results: { buildPendingCertificationResult: typeof buildPendingCertificationResult } };
};

describe('Certification | Results | Unit | Domain | Models | Factories | PendingCertificationResultFactory', function () {
  describe('#buildAll', function () {
    const uuids: UUID[] = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
    let uuidGenerator: () => UUID;

    beforeEach(function () {
      const remainingUuids = [...uuids];
      uuidGenerator = () => remainingUuids.shift()!;
    });

    it('builds a pending certification result and its links for each certification', function () {
      // given
      const certificationData = [
        buildPendingCertificationItem({ certificationCourseId: 111, userId: 222, organizationLearnerId: 444 }),
        buildPendingCertificationItem({ certificationCourseId: 112, userId: 223, organizationLearnerId: null }),
      ];
      const learnerData: LearnerDataProps[] = [
        { organizationLearnerId: 444, middleName: 'Anne', thirdName: 'Elizabeth', nationalStudentId: '123456789AB' },
      ];

      // when
      const { pendingCertificationResults, userCertificationResults, errors } =
        PendingCertificationResultFactory.buildAll({ certificationData, learnerData }, uuidGenerator);

      // then
      expect(pendingCertificationResults).to.deep.equal([
        domainBuilder.certification.results.buildPendingCertificationResult({
          id: uuids[0],
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          firstName: 'Buffy',
          middleName: 'Anne',
          thirdName: 'Elizabeth',
          lastName: 'Summers',
          externalId: 'the_slayer',
          nationalStudentId: '123456789AB',
          birthdate: '1981-01-18',
          birthplace: 'Sunnydale',
          birthPostalCode: 'SomePostalCode',
          birthINSEECode: 'SomeINSEECode',
          birthCountry: 'USA',
          verificationCode: 'VERIFCODE',
          certificationCenter: 'Centre certification le meilleur',
          startedAt: new Date('2025-12-30'),
          framework: Frameworks.CORE,
        }),
        domainBuilder.certification.results.buildPendingCertificationResult({
          id: uuids[1],
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          firstName: 'Buffy',
          middleName: null,
          thirdName: null,
          lastName: 'Summers',
          externalId: 'the_slayer',
          nationalStudentId: null,
          birthdate: '1981-01-18',
          birthplace: 'Sunnydale',
          birthPostalCode: 'SomePostalCode',
          birthINSEECode: 'SomeINSEECode',
          birthCountry: 'USA',
          verificationCode: 'VERIFCODE',
          certificationCenter: 'Centre certification le meilleur',
          startedAt: new Date('2025-12-30'),
          framework: Frameworks.CORE,
        }),
      ]);
      expect(userCertificationResults).to.deep.equal([
        new UserCertificationResult({
          certificationCourseId: 111,
          userId: 222,
          sessionId: 333,
          organizationLearnerId: 444,
          certificationResultId: uuids[0],
        }),
        new UserCertificationResult({
          certificationCourseId: 112,
          userId: 223,
          sessionId: 333,
          organizationLearnerId: null,
          certificationResultId: uuids[1],
        }),
      ]);
      expect(errors).to.deep.equal({});
    });

    it('reuses the existing id of a certification and generates one for the others', function () {
      // given
      const existingId: UUID = '00000000-0000-4000-8000-000000000112';
      const certificationData = [
        buildPendingCertificationItem({ certificationCourseId: 111, userId: 222, organizationLearnerId: null }),
        {
          ...buildPendingCertificationItem({ certificationCourseId: 112, userId: 223, organizationLearnerId: null }),
          certificationResultId: existingId,
        },
      ];

      // when
      const { pendingCertificationResults, userCertificationResults } = PendingCertificationResultFactory.buildAll(
        { certificationData, learnerData: [] },
        uuidGenerator,
      );

      // then
      expect(pendingCertificationResults.map(({ id }) => id)).to.deep.equal([uuids[0], existingId]);
      expect(userCertificationResults.map(({ certificationResultId }) => certificationResultId)).to.deep.equal([
        uuids[0],
        existingId,
      ]);
    });

    it('puts an invalid pending certification result in errors and builds the others', function () {
      // given
      const certificationData = [
        buildPendingCertificationItem({ certificationCourseId: 111, userId: 222, organizationLearnerId: null }),
        {
          ...buildPendingCertificationItem({ certificationCourseId: 112, userId: 223, organizationLearnerId: null }),
          algorithmEngineVersion: AlgorithmEngineVersion.V1,
        },
      ];

      // when
      const { pendingCertificationResults, userCertificationResults, errors } =
        PendingCertificationResultFactory.buildAll({ certificationData, learnerData: [] }, uuidGenerator);

      // then
      expect(pendingCertificationResults.map(({ id }) => id)).to.deep.equal([uuids[0]]);
      expect(userCertificationResults.map(({ certificationCourseId }) => certificationCourseId)).to.deep.equal([111]);
      expect(Object.keys(errors)).to.deep.equal(['112']);
      expect(errors[112]).to.contain('algorithmEngineVersion');
    });
  });
});

function buildPendingCertificationItem({
  certificationCourseId,
  userId,
  organizationLearnerId,
}: {
  certificationCourseId: number;
  userId: number;
  organizationLearnerId: number | null;
}): PendingCertificationDataProps {
  return {
    certificationCourseId,
    userId,
    sessionId: 333,
    organizationLearnerId,
    algorithmEngineVersion: AlgorithmEngineVersion.V3,
    firstName: 'Buffy',
    lastName: 'Summers',
    externalId: 'the_slayer',
    birthdate: '1981-01-18',
    birthplace: 'Sunnydale',
    birthPostalCode: 'SomePostalCode',
    birthINSEECode: 'SomeINSEECode',
    birthCountry: 'USA',
    verificationCode: 'VERIFCODE',
    certificationCenter: 'Centre certification le meilleur',
    startedAt: new Date('2025-12-30'),
    framework: Frameworks.CORE,
    certificationResultId: null,
  };
}
