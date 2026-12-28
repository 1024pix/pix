import { expect } from 'chai';
import sinon from 'sinon';

import type {
  CertificationResult,
  CertificationResultProps,
} from '../../../../../../src/certification/lsu/domain/read-models/CertificationResult.ts';
import * as certificationResultRepository from '../../../../../../src/certification/lsu/infrastructure/repositories/certification-result-repository.ts';
import { CERTIFICATION_ASSESSMENT_STATES } from '../../../../../../src/certification/shared/domain/constants.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  lsu: { buildCertificationResult: (data?: Partial<CertificationResultProps>) => CertificationResult };
};

// The JS builder has no JSDoc: its `null` defaults are inferred as the only accepted type.
const buildOrganizationLearner = databaseBuilder.factory.buildOrganizationLearner as unknown as (data: {
  middleName: string;
  thirdName: string;
  nationalStudentId: string;
  deletedAt: Date | null;
}) => { id: number };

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

    context('when a started certification has no result yet', function () {
      it('returns it as pending, with the identity of the course and of the learner of the candidate', async function () {
        // given
        const certificationCourseId = buildStartedCertificationWithoutResult({
          userId,
          verificationCode: defaultExpectedAttributes.verificationCode,
        });
        await databaseBuilder.commit();

        // when
        const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
          userIds: [userId],
        });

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

      it('ignores it when its session is published', async function () {
        // given
        buildStartedCertificationWithoutResult({ userId, sessionPublishedAt: new Date('2026-03-10') });
        await databaseBuilder.commit();

        // when
        const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
          userIds: [userId],
        });

        // then
        expect(certificationResults).to.deep.equal([]);
      });

      it('does not return the learner data of a deleted learner', async function () {
        // given
        buildStartedCertificationWithoutResult({ userId, learnerDeletedAt: new Date('2026-03-01') });
        await databaseBuilder.commit();

        // when
        const [certificationResult] = await certificationResultRepository.findMostRecentByUserIds({
          userIds: [userId],
        });

        // then
        expect(certificationResult).to.include({ middleName: null, thirdName: null, nationalStudentId: null });
      });

      it('picks the most recent certification among results and started certifications', async function () {
        // given
        buildResult({ userId, startedAt: new Date('2025-01-01') });
        const expectedCertificationCourseId = buildStartedCertificationWithoutResult({
          userId,
          startedAt: new Date('2026-01-01'),
        });
        buildStartedCertificationWithoutResult({ userId, startedAt: new Date('2024-01-01') });
        buildStartedCertificationWithoutResult({ userId: otherUserId });
        await databaseBuilder.commit();

        // when
        const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
          userIds: [userId],
        });

        // then
        expect(certificationResults.map(({ certificationCourseId }) => certificationCourseId)).to.deep.equal([
          expectedCertificationCourseId,
        ]);
      });

      it('ignores V3 started certifications without the Pix core', async function () {
        // given
        const expectedCertificationCourseId = buildStartedCertificationWithoutResult({
          userId,
          startedAt: new Date('2024-01-01'),
          framework: Frameworks.DROIT,
          version: AlgorithmEngineVersion.V2,
        });
        buildStartedCertificationWithoutResult({
          userId,
          startedAt: new Date('2025-01-01'),
          framework: Frameworks.DROIT,
        });
        await databaseBuilder.commit();

        // when
        const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
          userIds: [userId],
        });

        // then
        expect(certificationResults.map(({ certificationCourseId }) => certificationCourseId)).to.deep.equal([
          expectedCertificationCourseId,
        ]);
      });

      context('when its test may still be accessible', function () {
        beforeEach(function () {
          sinon.useFakeTimers({ now: new Date('2026-03-02T10:00:00Z'), toFake: ['Date'] });
        });

        it('returns the previous result while the test is in progress for less than 24 hours', async function () {
          // given
          const previousCertificationCourseId = buildResult({ userId, startedAt: new Date('2025-01-01') });
          buildStartedCertificationWithoutResult({
            userId,
            startedAt: new Date('2026-03-01T10:00:01Z'),
            assessmentState: CERTIFICATION_ASSESSMENT_STATES.STARTED,
          });
          await databaseBuilder.commit();

          // when
          const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
            userIds: [userId],
          });

          // then
          expect(certificationResults.map(({ certificationCourseId }) => certificationCourseId)).to.deep.equal([
            previousCertificationCourseId,
          ]);
        });

        it('returns it as pending as soon as the test is ended by the invigilator', async function () {
          // given
          buildResult({ userId, startedAt: new Date('2025-01-01') });
          const certificationCourseId = buildStartedCertificationWithoutResult({
            userId,
            startedAt: new Date('2026-03-02T08:00:00Z'),
            assessmentState: CERTIFICATION_ASSESSMENT_STATES.ENDED_BY_INVIGILATOR,
          });
          await databaseBuilder.commit();

          // when
          const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
            userIds: [userId],
          });

          // then
          expect(
            certificationResults.map(({ certificationCourseId, status }) => ({ certificationCourseId, status })),
          ).to.deep.equal([{ certificationCourseId, status: 'pending' }]);
        });

        it('returns it as pending once 24 hours have passed since the start of the test', async function () {
          // given
          buildResult({ userId, startedAt: new Date('2025-01-01') });
          const certificationCourseId = buildStartedCertificationWithoutResult({
            userId,
            startedAt: new Date('2026-03-01T09:59:59Z'),
            assessmentState: CERTIFICATION_ASSESSMENT_STATES.STARTED,
          });
          await databaseBuilder.commit();

          // when
          const certificationResults = await certificationResultRepository.findMostRecentByUserIds({
            userIds: [userId],
          });

          // then
          expect(
            certificationResults.map(({ certificationCourseId, status }) => ({ certificationCourseId, status })),
          ).to.deep.equal([{ certificationCourseId, status: 'pending' }]);
        });
      });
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

function buildStartedCertificationWithoutResult({
  userId,
  startedAt = defaultExpectedAttributes.startedAt,
  framework = Frameworks.CORE,
  version = AlgorithmEngineVersion.V3,
  learnerDeletedAt = null,
  sessionPublishedAt = null,
  assessmentState = CERTIFICATION_ASSESSMENT_STATES.COMPLETED,
  verificationCode,
}: {
  userId: number;
  sessionPublishedAt?: Date | null;
  assessmentState?: string;
  verificationCode?: string;
  startedAt?: Date;
  framework?: string;
  version?: number;
  learnerDeletedAt?: Date | null;
}) {
  const certificationCenterId = databaseBuilder.factory.buildCertificationCenter().id;
  const sessionId = databaseBuilder.factory.buildSession({
    certificationCenterId,
    certificationCenter: defaultExpectedAttributes.certificationCenter,
    publishedAt: sessionPublishedAt,
  }).id;
  const organizationLearnerId = buildOrganizationLearner({
    middleName: defaultExpectedAttributes.middleName,
    thirdName: defaultExpectedAttributes.thirdName,
    nationalStudentId: defaultExpectedAttributes.nationalStudentId,
    deletedAt: learnerDeletedAt,
  }).id;
  const candidateId = databaseBuilder.factory.buildCertificationCandidate({ sessionId, organizationLearnerId }).id;
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
    userId,
    sessionId,
    candidateId,
    firstName: defaultExpectedAttributes.firstName,
    lastName: defaultExpectedAttributes.lastName,
    birthdate: defaultExpectedAttributes.birthdate,
    verificationCode,
    createdAt: startedAt,
    framework,
    version,
  }).id;
  databaseBuilder.factory.buildAssessment({
    userId,
    certificationCourseId,
    type: Assessment.types.CERTIFICATION,
    state: assessmentState,
  });
  return certificationCourseId;
}
