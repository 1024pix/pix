import { expect } from 'chai';

import type {
  CertificationResult,
  CertificationResultProps,
} from '../../../../../../src/certification/lsu/domain/read-models/CertificationResult.ts';
import * as certificationResultRepository from '../../../../../../src/certification/lsu/infrastructure/repositories/certification-result-repository.ts';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  lsu: { buildCertificationResult: (data?: Partial<CertificationResultProps>) => CertificationResult };
};

describe('Certification | LSU | Integration | Infrastructure | Repository | certification-result-repository', function () {
  describe('#findMostRecentByUserIds', function () {
    let userId: number;
    let otherUserId: number;

    beforeEach(function () {
      userId = databaseBuilder.factory.buildUser().id;
      otherUserId = databaseBuilder.factory.buildUser().id;
    });

    it('returns the most recent certification result of each user, ordered by last name and first name', async function () {
      // given
      buildResult({ userId, lastName: 'Zorro', firstName: 'Zoé', startedAt: new Date('2025-01-01') });
      const mostRecentCertificationCourseId = buildResult({
        userId,
        lastName: 'Zorro',
        firstName: 'Zoé',
        startedAt: new Date('2026-01-01'),
        competenceMarks: [
          { competenceId: 'recCompetence11', level: 3 },
          { competenceId: 'recCompetence12', level: 5 },
        ],
      });
      const otherCertificationCourseId = buildResult({
        userId: otherUserId,
        lastName: 'Albert',
        firstName: 'Anne',
        startedAt: new Date('2024-01-01'),
        status: 'rejected',
        pixScore: 12,
        competenceMarks: [],
      });
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
        userIds: [userId, otherUserId],
      });

      // then
      expect(certificationResults).to.deep.equal([
        certificationDomainBuilder.lsu.buildCertificationResult({
          ...defaultExpectedAttributes,
          certificationCourseId: otherCertificationCourseId,
          lastName: 'Albert',
          firstName: 'Anne',
          startedAt: new Date('2024-01-01'),
          status: 'rejected',
          pixScore: 12,
          competenceLevels: [],
        }),
        certificationDomainBuilder.lsu.buildCertificationResult({
          ...defaultExpectedAttributes,
          certificationCourseId: mostRecentCertificationCourseId,
          lastName: 'Zorro',
          firstName: 'Zoé',
          startedAt: new Date('2026-01-01'),
          competenceLevels: [
            { competenceId: 'recCompetence11', level: 3 },
            { competenceId: 'recCompetence12', level: 5 },
          ],
        }),
      ]);
    });

    it('ignores cancelled certifications when looking for the most recent one', async function () {
      // given
      const expectedCertificationCourseId = buildResult({ userId, startedAt: new Date('2024-01-01') });
      buildResult({ userId, startedAt: new Date('2025-01-01'), status: 'cancelled' });
      buildResult({ userId, startedAt: new Date('2026-01-01'), status: 'cancelled_by_jury' });
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findMostRecentByUserIds({ userIds: [userId] });

      // then
      expect(certificationResults.map(({ certificationCourseId }) => certificationCourseId)).to.deep.equal([
        expectedCertificationCourseId,
      ]);
    });

    it('ignores certifications whose status is not validated, rejected or pending when looking for the most recent one', async function () {
      // given
      const expectedCertificationCourseId = buildResult({ userId, startedAt: new Date('2024-01-01') });
      buildResult({ userId, startedAt: new Date('2025-01-01'), status: 'error' });
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findMostRecentByUserIds({ userIds: [userId] });

      // then
      expect(certificationResults.map(({ certificationCourseId }) => certificationCourseId)).to.deep.equal([
        expectedCertificationCourseId,
      ]);
    });

    it('ignores V3 certifications without the Pix core when looking for the most recent one', async function () {
      // given
      buildResult({ userId, startedAt: new Date('2023-01-01'), framework: Frameworks.CORE });
      const expectedCertificationCourseId = buildResult({
        userId,
        startedAt: new Date('2024-01-01'),
        framework: Frameworks.DROIT,
        algorithmEngineVersion: AlgorithmEngineVersion.V2,
      });
      buildResult({ userId, startedAt: new Date('2025-01-01'), framework: Frameworks.DROIT });
      buildResult({ userId, startedAt: new Date('2026-01-01'), framework: Frameworks.EDU_2ND_DEGRE });
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findMostRecentByUserIds({ userIds: [userId] });

      // then
      expect(certificationResults.map(({ certificationCourseId }) => certificationCourseId)).to.deep.equal([
        expectedCertificationCourseId,
      ]);
    });

    it('returns a CléA certification', async function () {
      // given
      const expectedCertificationCourseId = buildResult({ userId, framework: Frameworks.CLEA });
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findMostRecentByUserIds({ userIds: [userId] });

      // then
      expect(certificationResults.map(({ certificationCourseId }) => certificationCourseId)).to.deep.equal([
        expectedCertificationCourseId,
      ]);
    });

    it('returns a pending certification without competence levels', async function () {
      // given
      const certificationCourseId = buildResult({
        userId,
        status: 'pending',
        deliveredAt: null,
        pixScore: null,
        competenceMarks: null,
      });
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findMostRecentByUserIds({ userIds: [userId] });

      // then
      expect(certificationResults).to.deep.equal([
        certificationDomainBuilder.lsu.buildCertificationResult({
          ...defaultExpectedAttributes,
          certificationCourseId,
          status: 'pending',
          deliveredAt: null,
          pixScore: null,
          competenceLevels: [],
        }),
      ]);
    });

    it('returns an empty array when no certification result belongs to the given users', async function () {
      // given
      buildResult({ userId: otherUserId });
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findMostRecentByUserIds({ userIds: [userId] });

      // then
      expect(certificationResults).to.deep.equal([]);
    });
  });
});

const defaultExpectedAttributes = {
  firstName: 'Anne',
  middleName: 'Sophie',
  thirdName: 'Marie',
  lastName: 'Martin',
  birthdate: '2010-05-21',
  nationalStudentId: '123456789AB',
  status: 'validated',
  pixScore: 345,
  verificationCode: 'P-ABCDEFGH',
  startedAt: new Date('2026-01-01'),
  deliveredAt: new Date('2026-02-01'),
  certificationCenter: 'Collège des Lilas',
  competenceLevels: [{ competenceId: 'recCompetence11', level: 4 }],
};

function buildResult({
  userId,
  firstName = defaultExpectedAttributes.firstName,
  lastName = defaultExpectedAttributes.lastName,
  startedAt = defaultExpectedAttributes.startedAt,
  deliveredAt = defaultExpectedAttributes.deliveredAt,
  status = defaultExpectedAttributes.status,
  pixScore = defaultExpectedAttributes.pixScore,
  framework = Frameworks.CORE,
  algorithmEngineVersion = AlgorithmEngineVersion.V3,
  competenceMarks = defaultExpectedAttributes.competenceLevels,
}: {
  userId: number;
  firstName?: string;
  lastName?: string;
  startedAt?: Date;
  deliveredAt?: Date | null;
  status?: string;
  pixScore?: number | null;
  framework?: string;
  algorithmEngineVersion?: number;
  competenceMarks?: Array<{ competenceId: string; level: number }> | null;
}) {
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ userId }).id;
  const { id: certificationResultId } = databaseBuilder.factory.buildCertificationResult({
    firstName,
    middleName: defaultExpectedAttributes.middleName,
    thirdName: defaultExpectedAttributes.thirdName,
    lastName,
    birthdate: defaultExpectedAttributes.birthdate,
    nationalStudentId: defaultExpectedAttributes.nationalStudentId,
    verificationCode: defaultExpectedAttributes.verificationCode,
    certificationCenter: defaultExpectedAttributes.certificationCenter,
    startedAt,
    deliveredAt,
    status,
    framework,
    algorithmEngineVersion,
    pixScore,
    competenceMarks,
  });
  databaseBuilder.factory.buildUserCertificationResult({ certificationResultId, userId, certificationCourseId });
  return certificationCourseId;
}
