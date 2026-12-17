import type { UUID } from 'node:crypto';

import { expect } from 'chai';

import { ACCESS_MODALITIES } from '../../../../../../src/certification/results/domain/constants.ts';
import {
  CertificationResult,
  UserCertificationResult,
} from '../../../../../../src/certification/results/domain/models/CertificationResult.ts';
import * as certificationResultRepository from '../../../../../../src/certification/results/infrastructure/repositories/certification-result-repository.ts';
import { PIX_PLUS_EDU_EXTERNAL_LEVELS } from '../../../../../../src/certification/shared/domain/constants/mesh-configuration.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks } from '../../../../../../src/certification/shared/domain/models/Frameworks.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import type { buildPendingCertificationResult } from '../../../../../tooling/domain-builder/factory/certification/results/build-pending-certification-result.ts';

type Row = Record<string, unknown>;
type CertificationResultData = Row & { competenceMarks?: unknown };
type UserCertificationResultData = ConstructorParameters<typeof UserCertificationResult>[0];
type UserCertificationResultRow = {
  certificationResultId: string;
  userId: number | null;
  sessionId: number | null;
  certificationCourseId: number | null;
  organizationLearnerId: number | null;
  createdAt: Date;
  updatedAt: Date;
};

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  results: {
    buildCertificationResult: (data: CertificationResultData) => CertificationResult;
    buildPendingCertificationResult: typeof buildPendingCertificationResult;
  };
};

describe('Certification | Results | Integration | Infrastructure | Repository | Certification Result', function () {
  describe('#save', function () {
    let certificationResultData1: CertificationResultData,
      certificationResultData2: CertificationResultData,
      certificationResultData3: CertificationResultData,
      certificationResultData4: CertificationResultData;
    const expectedCompetenceResults: Row[] = [];
    let userCertificationResultData1: UserCertificationResultData,
      userCertificationResultData2: UserCertificationResultData,
      userCertificationResultData3: UserCertificationResultData,
      userCertificationResultData4: UserCertificationResultData;
    beforeEach(function () {
      certificationResultData1 = {
        id: '10000001-1001-1001-1001-100000000001',
        algorithmEngineVersion: AlgorithmEngineVersion.V3,
        firstName: 'Buffy',
        middleName: null,
        thirdName: null,
        lastName: 'Summers',
        externalId: null,
        nationalStudentId: 'some student id',
        birthdate: '1981-01-18',
        birthplace: 'Sunnydale',
        birthPostalCode: null,
        birthINSEECode: '99001',
        birthCountry: 'États-Unis',
        sex: 'F',
        verificationCode: 'VERIFCODE',
        certificationCenter: 'Centre certification le meilleur',
        startedAt: new Date('2025-12-30'),
        deliveredAt: new Date('2025-12-31'),
        status: 'validated',
        framework: Frameworks.CORE,
        franceCompetencesMinScore: 120,
        commentByAutoJury: 'commentByAutoJury',
        commentByJury: 'commentByJury',
        commentForOrganization: 'commentForOrganization',
        commentForCandidate: 'commentForCandidate',
        maxReachableLevel: 7,
        pixScore: 678,
        reachedMeshIndex: 3,
        competenceMarks: [
          {
            level: 1,
            competenceId: 'competenceABC123',
          },
          {
            level: 7,
            competenceId: 'competenceDEF456',
          },
        ],
        v3EduExternalJuryResult: null,
        hasAcquiredClea: null,
        cleaBadgeId: null,
        v2EduVoletExterneAcquired: null,
        v2EduVoletExterneBadgeId: null,
        v2ComplementaryVoletPixAcquired: null,
        v2ComplementaryVoletPixBadgeId: null,
        accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE,
      };
      expectedCompetenceResults.push(
        {
          certificationResultId: '10000001-1001-1001-1001-100000000001',
          level: 1,
          competenceId: 'competenceABC123',
        },
        {
          certificationResultId: '10000001-1001-1001-1001-100000000001',
          level: 7,
          competenceId: 'competenceDEF456',
        },
      );
      certificationResultData2 = {
        id: '20000002-2002-2002-2002-200000000002',
        algorithmEngineVersion: AlgorithmEngineVersion.V3,
        firstName: 'Rupert',
        middleName: 'Ru',
        thirdName: 'Pert',
        lastName: 'Giles',
        externalId: 'MagicBox',
        nationalStudentId: null,
        birthdate: '1956-02-22',
        birthplace: 'Pézila-la-rivière',
        birthPostalCode: '66370',
        birthINSEECode: null,
        birthCountry: 'France',
        sex: 'M',
        verificationCode: 'CODEVERIF',
        certificationCenter: 'Centre certification anglais',
        startedAt: new Date('2026-11-01'),
        deliveredAt: new Date('2026-12-01'),
        status: 'cancelled',
        framework: Frameworks.EDU_CPE,
        franceCompetencesMinScore: null,
        commentByAutoJury: 'commentByAutoJury',
        commentByJury: 'commentByJury',
        commentForOrganization: 'commentForOrganization',
        commentForCandidate: 'commentForCandidate',
        v3EduExternalJuryResult: 'REALLY BAD',
        reachedMeshIndex: 2,
        maxReachableLevel: null,
        pixScore: null,
        competenceMarks: null,
        hasAcquiredClea: null,
        cleaBadgeId: null,
        v2EduVoletExterneAcquired: null,
        v2EduVoletExterneBadgeId: null,
        v2ComplementaryVoletPixAcquired: null,
        v2ComplementaryVoletPixBadgeId: null,
        accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE,
      };
      certificationResultData3 = {
        id: '30000003-3003-3003-3003-300000000003',
        algorithmEngineVersion: AlgorithmEngineVersion.V3,
        firstName: 'Mamie',
        middleName: 'Ma',
        thirdName: null,
        lastName: 'Nova',
        externalId: null,
        nationalStudentId: null,
        birthdate: '1956-02-22',
        birthplace: 'Kelkepart',
        birthPostalCode: null,
        birthINSEECode: '66170',
        birthCountry: 'France',
        sex: null,
        verificationCode: 'CODEVERIF3',
        certificationCenter: 'Centre certification de la campagne',
        startedAt: new Date('2026-11-01'),
        deliveredAt: new Date('2026-12-01'),
        status: 'validated',
        framework: Frameworks.CLEA,
        franceCompetencesMinScore: 123,
        commentByAutoJury: 'commentByAutoJury',
        commentByJury: 'commentByJury',
        commentForOrganization: 'commentForOrganization',
        commentForCandidate: 'commentForCandidate',
        maxReachableLevel: 7,
        pixScore: 123,
        reachedMeshIndex: 2,
        competenceMarks: [
          {
            level: 1,
            competenceId: 'competenceABC123',
          },
          {
            level: 7,
            competenceId: 'competenceDEF456',
          },
        ],
        hasAcquiredClea: true,
        cleaBadgeId: 444,
        v3EduExternalJuryResult: null,
        v2EduVoletExterneAcquired: null,
        v2EduVoletExterneBadgeId: null,
        v2ComplementaryVoletPixAcquired: null,
        v2ComplementaryVoletPixBadgeId: null,
        accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE,
      };
      expectedCompetenceResults.push(
        {
          certificationResultId: '30000003-3003-3003-3003-300000000003',
          level: 1,
          competenceId: 'competenceABC123',
        },
        {
          certificationResultId: '30000003-3003-3003-3003-300000000003',
          level: 7,
          competenceId: 'competenceDEF456',
        },
      );
      certificationResultData4 = {
        id: '40000004-4004-4004-4004-400000000004',
        algorithmEngineVersion: AlgorithmEngineVersion.V2,
        firstName: 'Joe',
        middleName: 'La',
        thirdName: 'Mouche',
        lastName: 'Duran',
        externalId: 'Random',
        nationalStudentId: null,
        birthdate: '1956-04-24',
        birthplace: 'Pézila-la-rivière',
        birthPostalCode: '66370',
        birthINSEECode: null,
        birthCountry: 'France',
        sex: 'M',
        verificationCode: 'CODEVERIF',
        certificationCenter: 'Centre certification joelamouche',
        startedAt: new Date('2026-11-01'),
        deliveredAt: new Date('2026-12-01'),
        status: 'validated',
        framework: Frameworks.EDU_2ND_DEGRE,
        franceCompetencesMinScore: null,
        commentByAutoJury: 'commentByAutoJury',
        commentByJury: 'commentByJury',
        commentForOrganization: 'commentForOrganization',
        commentForCandidate: 'commentForCandidate',
        v3EduExternalJuryResult: null,
        maxReachableLevel: null,
        reachedMeshIndex: null,
        pixScore: 123,
        competenceMarks: [
          {
            level: 3,
            competenceId: 'competenceGGG123',
          },
          {
            level: 4,
            competenceId: 'competenceMMM456',
          },
        ],
        hasAcquiredClea: null,
        cleaBadgeId: null,
        v2EduVoletExterneAcquired: true,
        v2EduVoletExterneBadgeId: 123,
        v2ComplementaryVoletPixAcquired: true,
        v2ComplementaryVoletPixBadgeId: 456,
        accessModality: ACCESS_MODALITIES.CANDIDAT_LIBRE,
      };
      expectedCompetenceResults.push(
        {
          certificationResultId: '40000004-4004-4004-4004-400000000004',
          level: 3,
          competenceId: 'competenceGGG123',
        },
        {
          certificationResultId: '40000004-4004-4004-4004-400000000004',
          level: 4,
          competenceId: 'competenceMMM456',
        },
      );
      userCertificationResultData1 = {
        certificationResultId: '10000001-1001-1001-1001-100000000001',
        userId: databaseBuilder.factory.buildUser().id,
        sessionId: databaseBuilder.factory.buildSession().id,
        certificationCourseId: databaseBuilder.factory.buildCertificationCourse().id,
        organizationLearnerId: databaseBuilder.factory.buildOrganizationLearner().id,
      };
      userCertificationResultData2 = {
        certificationResultId: '20000002-2002-2002-2002-200000000002',
        userId: databaseBuilder.factory.buildUser().id,
        sessionId: null,
        certificationCourseId: null,
        organizationLearnerId: null,
      };
      userCertificationResultData3 = {
        certificationResultId: '30000003-3003-3003-3003-300000000003',
        userId: databaseBuilder.factory.buildUser().id,
        sessionId: databaseBuilder.factory.buildSession().id,
        certificationCourseId: databaseBuilder.factory.buildCertificationCourse().id,
        organizationLearnerId: null,
      };
      userCertificationResultData4 = {
        certificationResultId: '40000004-4004-4004-4004-400000000004',
        userId: databaseBuilder.factory.buildUser().id,
        sessionId: databaseBuilder.factory.buildSession().id,
        certificationCourseId: databaseBuilder.factory.buildCertificationCourse().id,
        organizationLearnerId: null,
      };
      return databaseBuilder.commit();
    });

    it('saves CertificationResults, CertificationCompetenceResults, UserCertificationResults', async function () {
      const certificationResult1 =
        certificationDomainBuilder.results.buildCertificationResult(certificationResultData1);
      const certificationResult2 =
        certificationDomainBuilder.results.buildCertificationResult(certificationResultData2);
      const certificationResult3 =
        certificationDomainBuilder.results.buildCertificationResult(certificationResultData3);
      const certificationResult4 =
        certificationDomainBuilder.results.buildCertificationResult(certificationResultData4);
      const userCertificationResult1 = new UserCertificationResult(userCertificationResultData1);
      const userCertificationResult2 = new UserCertificationResult(userCertificationResultData2);
      const userCertificationResult3 = new UserCertificationResult(userCertificationResultData3);
      const userCertificationResult4 = new UserCertificationResult(userCertificationResultData4);

      await certificationResultRepository.save({
        certificationResults: [certificationResult1, certificationResult2, certificationResult3, certificationResult4],
        userCertificationResults: [
          userCertificationResult1,
          userCertificationResult2,
          userCertificationResult3,
          userCertificationResult4,
        ],
      });

      const actualUserCertificationResults = await knex('user_certification_results')
        .select('*')
        .orderBy('certificationResultId');
      expect(withoutTimestamps(actualUserCertificationResults)).to.deep.equal([
        userCertificationResultData1,
        userCertificationResultData2,
        userCertificationResultData3,
        userCertificationResultData4,
      ]);
      delete certificationResultData1.competenceMarks;
      delete certificationResultData2.competenceMarks;
      delete certificationResultData3.competenceMarks;
      delete certificationResultData4.competenceMarks;
      const actualCertificationResults = await knex('certification_results').select('*').orderBy('id');
      expect(withoutTimestamps(actualCertificationResults)).to.deep.equal([
        certificationResultData1,
        certificationResultData2,
        certificationResultData3,
        certificationResultData4,
      ]);
      const actualCompetenceResults = await knex('certification_competence_results')
        .select('*')
        .orderBy(['certificationResultId', 'competenceId']);
      expect(withoutTimestamps(actualCompetenceResults)).to.deep.equal(expectedCompetenceResults);
    });

    it('updates an already existing certification result, its links and its competence results', async function () {
      // given
      const existingId = '50000005-5005-4005-8005-500000000005';
      const otherId = '60000006-6006-4006-8006-600000000006';
      const oldDate = new Date('2020-01-01');
      const sessionId = databaseBuilder.factory.buildSession().id;
      const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId }).id;
      const formerUserId = databaseBuilder.factory.buildUser().id;
      const newUserId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildCertificationResult({
        id: existingId,
        status: 'pending',
        competenceMarks: [{ competenceId: 'staleCompetence', level: 1 }],
        createdAt: oldDate,
        updatedAt: oldDate,
      });
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: existingId,
        userId: formerUserId,
        sessionId,
        certificationCourseId,
        createdAt: oldDate,
        updatedAt: oldDate,
      });
      const otherCertificationResult = databaseBuilder.factory.buildCertificationResult({
        id: otherId,
        competenceMarks: [{ competenceId: 'otherCompetence', level: 5 }],
        updatedAt: oldDate,
      });
      const otherUserCertificationResult = databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: otherId,
        userId: formerUserId,
        updatedAt: oldDate,
      });
      await databaseBuilder.commit();
      const publishedCertificationResultData = { ...certificationResultData1, id: existingId };
      const publishedUserCertificationResultData = {
        certificationResultId: existingId,
        userId: newUserId,
        sessionId,
        certificationCourseId,
        organizationLearnerId: null,
      } as const;

      // when
      await certificationResultRepository.save({
        certificationResults: [
          certificationDomainBuilder.results.buildCertificationResult(publishedCertificationResultData),
        ],
        userCertificationResults: [new UserCertificationResult(publishedUserCertificationResultData)],
      });

      // then
      const [actualCertificationResult] = await knex<Row>('certification_results').where({ id: existingId });
      const expectedColumns: CertificationResultData = { ...publishedCertificationResultData };
      delete expectedColumns.competenceMarks;
      expect(withoutTimestamps([actualCertificationResult])).to.deep.equal([expectedColumns]);
      expect(actualCertificationResult.createdAt).to.deep.equal(oldDate);
      expect(actualCertificationResult.updatedAt).to.be.above(oldDate);
      const [actualUserCertificationResult] = await knex<Row>('user_certification_results').where({
        certificationResultId: existingId,
      });
      expect(withoutTimestamps([actualUserCertificationResult])).to.deep.equal([publishedUserCertificationResultData]);
      expect(actualUserCertificationResult.updatedAt).to.be.above(oldDate);
      const actualCompetenceResults = await knex('certification_competence_results')
        .select('certificationResultId', 'competenceId', 'level')
        .orderBy(['certificationResultId', 'competenceId']);
      expect(actualCompetenceResults).to.deep.equal([
        { certificationResultId: existingId, competenceId: 'competenceABC123', level: 1 },
        { certificationResultId: existingId, competenceId: 'competenceDEF456', level: 7 },
        { certificationResultId: otherId, competenceId: 'otherCompetence', level: 5 },
      ]);
      const [untouchedCertificationResult] = await knex<Row>('certification_results').where({ id: otherId });
      expect(untouchedCertificationResult.updatedAt).to.deep.equal(otherCertificationResult.updatedAt);
      const [untouchedUserCertificationResult] = await knex<Row>('user_certification_results').where({
        certificationResultId: otherId,
      });
      expect(untouchedUserCertificationResult.updatedAt).to.deep.equal(otherUserCertificationResult.updatedAt);
    });

    it('does nothing when nothing to save', async function () {
      await certificationResultRepository.save({
        certificationResults: [],
        userCertificationResults: [],
      });

      const actualUserCertificationResults = await knex('user_certification_results')
        .select('*')
        .orderBy('certificationResultId');
      expect(actualUserCertificationResults).to.have.lengthOf(0);
      const actualCertificationResults = await knex('certification_results').select('*').orderBy('id');
      expect(actualCertificationResults).to.have.lengthOf(0);
      const actualCertificationCompetenceResults = await knex('certification_competence_results').select('*');
      expect(actualCertificationCompetenceResults).to.have.lengthOf(0);
    });
  });

  describe('#savePending', function () {
    it('saves the pending certification results with their links, without any result', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const userId = databaseBuilder.factory.buildUser().id;
      const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({ sessionId, userId }).id;
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      await databaseBuilder.commit();
      const pendingCertificationResult = certificationDomainBuilder.results.buildPendingCertificationResult({
        id: '10000001-1001-4001-8001-100000000001',
        algorithmEngineVersion: AlgorithmEngineVersion.V3,
        firstName: 'Buffy',
        middleName: 'Anne',
        thirdName: null,
        lastName: 'Summers',
        externalId: 'the_slayer',
        nationalStudentId: '123456789AB',
        birthdate: '1981-01-18',
        birthplace: 'Sunnydale',
        birthPostalCode: null,
        birthINSEECode: '99001',
        birthCountry: 'États-Unis',
        sex: 'M',
        verificationCode: 'VERIFCODE',
        certificationCenter: 'Centre certification le meilleur',
        startedAt: new Date('2025-12-30'),
        framework: Frameworks.CORE,
        accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE,
      });
      const userCertificationResultData = {
        certificationResultId: '10000001-1001-4001-8001-100000000001',
        userId,
        sessionId,
        certificationCourseId,
        organizationLearnerId,
      } as const;

      // when
      await certificationResultRepository.savePending({
        pendingCertificationResults: [pendingCertificationResult],
        userCertificationResults: [new UserCertificationResult(userCertificationResultData)],
      });

      // then
      const actualCertificationResults = await knex('certification_results').select('*');
      expect(withoutTimestamps(actualCertificationResults)).to.deep.equal([
        {
          id: '10000001-1001-4001-8001-100000000001',
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          firstName: 'Buffy',
          middleName: 'Anne',
          thirdName: null,
          lastName: 'Summers',
          externalId: 'the_slayer',
          nationalStudentId: '123456789AB',
          birthdate: '1981-01-18',
          birthplace: 'Sunnydale',
          birthPostalCode: null,
          birthINSEECode: '99001',
          birthCountry: 'États-Unis',
          sex: 'M',
          verificationCode: 'VERIFCODE',
          certificationCenter: 'Centre certification le meilleur',
          startedAt: new Date('2025-12-30'),
          deliveredAt: null,
          status: 'pending',
          framework: Frameworks.CORE,
          franceCompetencesMinScore: null,
          commentByAutoJury: null,
          commentByJury: null,
          commentForOrganization: null,
          commentForCandidate: null,
          maxReachableLevel: null,
          pixScore: null,
          reachedMeshIndex: null,
          v3EduExternalJuryResult: null,
          hasAcquiredClea: null,
          cleaBadgeId: null,
          v2EduVoletExterneAcquired: null,
          v2EduVoletExterneBadgeId: null,
          v2ComplementaryVoletPixAcquired: null,
          v2ComplementaryVoletPixBadgeId: null,
          accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE,
        },
      ]);
      const actualUserCertificationResults = await knex('user_certification_results').select('*');
      expect(withoutTimestamps(actualUserCertificationResults)).to.deep.equal([userCertificationResultData]);
      const actualCompetenceResults = await knex('certification_competence_results').select('*');
      expect(actualCompetenceResults).to.have.lengthOf(0);
    });

    it('turns an already existing certification result back to pending, clearing its results', async function () {
      // given
      const oldDate = new Date('2020-01-01');
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      const resultId = buildResultInSession(sessionId, {
        id: '10000001-1001-4001-8001-100000000001',
        status: 'validated',
        hasAcquiredClea: true,
        cleaBadgeId: 12,
        v3EduExternalJuryResult: 'APPROVED',
        commentByAutoJury: 'commentByAutoJury',
        commentByJury: 'commentByJury',
        commentForCandidate: 'commentForCandidate',
        commentForOrganization: 'commentForOrganization',
        createdAt: oldDate,
        updatedAt: oldDate,
      });
      const otherResultId = buildResultInSession(otherSessionId, { status: 'validated', updatedAt: oldDate });
      await databaseBuilder.commit();
      const [userCertificationResultBefore] = await knex<UserCertificationResultRow>(
        'user_certification_results',
      ).where({ certificationResultId: resultId });
      const [otherResultBefore] = await knex<Row>('certification_results').where({ id: otherResultId });
      const pendingCertificationResult = certificationDomainBuilder.results.buildPendingCertificationResult({
        id: resultId as UUID,
        framework: Frameworks.CLEA,
        accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE,
      });

      // when
      await certificationResultRepository.savePending({
        pendingCertificationResults: [pendingCertificationResult],
        userCertificationResults: [
          new UserCertificationResult({
            certificationResultId: resultId as UUID,
            userId: userCertificationResultBefore.userId,
            sessionId,
            certificationCourseId: userCertificationResultBefore.certificationCourseId,
            organizationLearnerId: null,
          }),
        ],
      });

      // then
      const [resultAfter] = await knex<Row>('certification_results').where({ id: resultId });
      expect(withoutTimestamps([resultAfter])).to.deep.equal([
        {
          ...pendingCertificationResult,
          deliveredAt: null,
          franceCompetencesMinScore: null,
          commentByAutoJury: null,
          commentByJury: null,
          commentForCandidate: null,
          commentForOrganization: null,
          maxReachableLevel: null,
          reachedMeshIndex: null,
          pixScore: null,
          v3EduExternalJuryResult: null,
          hasAcquiredClea: null,
          cleaBadgeId: null,
          v2ComplementaryVoletPixBadgeId: null,
          v2ComplementaryVoletPixAcquired: null,
          v2EduVoletExterneBadgeId: null,
          v2EduVoletExterneAcquired: null,
        },
      ]);
      expect(resultAfter.createdAt).to.deep.equal(oldDate);
      expect(resultAfter.updatedAt).to.be.above(oldDate);
      expect(await knex<Row>('certification_results').where({ id: otherResultId })).to.deep.equal([otherResultBefore]);
      expect(await knex('certification_competence_results').pluck('certificationResultId')).to.deep.equal([
        otherResultId,
      ]);
      const [userCertificationResultAfter] = await knex<UserCertificationResultRow>('user_certification_results').where(
        { certificationResultId: resultId },
      );
      expect(userCertificationResultAfter.organizationLearnerId).to.equal(null);
      expect(userCertificationResultAfter.updatedAt).to.be.above(userCertificationResultBefore.updatedAt);
    });

    it('does nothing when nothing to save', async function () {
      // when
      await certificationResultRepository.savePending({
        pendingCertificationResults: [],
        userCertificationResults: [],
      });

      // then
      const actualCertificationResults = await knex('certification_results').select('*');
      expect(actualCertificationResults).to.have.lengthOf(0);
      const actualUserCertificationResults = await knex('user_certification_results').select('*');
      expect(actualUserCertificationResults).to.have.lengthOf(0);
    });
  });

  describe('#deleteBySession', function () {
    it('deletes the certification results of the given session only', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      buildResultInSession(sessionId);
      buildResultInSession(sessionId);
      const otherResultId = buildResultInSession(otherSessionId);
      await databaseBuilder.commit();

      // when
      await certificationResultRepository.deleteBySession(sessionId);

      // then
      const remainingUserCertificationResults = await knex('user_certification_results').pluck('certificationResultId');
      expect(remainingUserCertificationResults).to.deep.equal([otherResultId]);
      const remainingCertificationResults = await knex('certification_results').pluck('id');
      expect(remainingCertificationResults).to.deep.equal([otherResultId]);
      const remainingCompetenceResults = await knex('certification_competence_results').pluck('certificationResultId');
      expect(remainingCompetenceResults).to.deep.equal([otherResultId]);
    });

    it('does nothing when the session has no certification result', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      const otherResultId = buildResultInSession(otherSessionId);
      await databaseBuilder.commit();

      // when
      await certificationResultRepository.deleteBySession(sessionId);

      // then
      expect(await knex('user_certification_results').pluck('certificationResultId')).to.deep.equal([otherResultId]);
      expect(await knex('certification_results').pluck('id')).to.deep.equal([otherResultId]);
      expect(await knex('certification_competence_results').pluck('certificationResultId')).to.deep.equal([
        otherResultId,
      ]);
    });
  });

  describe('#findPublishedBySessionId', function () {
    it('returns the published certification results of the given session only', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      const validatedResult = buildPublishedResultInSession(sessionId, {
        status: 'validated',
        competenceMarks: [
          { competenceId: 'competenceDEF456', level: 5 },
          { competenceId: 'competenceABC123', level: 2 },
        ],
      });
      const cancelledResult = buildPublishedResultInSession(sessionId, {
        status: 'cancelled',
        competenceMarks: [{ competenceId: 'competenceGHI789', level: 1 }],
      });
      buildResultInSession(sessionId, {
        status: 'pending',
        deliveredAt: null,
        franceCompetencesMinScore: null,
        maxReachableLevel: null,
        reachedMeshIndex: null,
        pixScore: null,
        competenceMarks: null,
      });
      buildResultInSession(otherSessionId);
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findPublishedBySessionId(sessionId);

      // then
      expect(certificationResults).to.have.deep.members([
        certificationDomainBuilder.results.buildCertificationResult({
          ...validatedResult,
          competenceMarks: [
            { competenceId: 'competenceABC123', level: 2 },
            { competenceId: 'competenceDEF456', level: 5 },
          ],
        }),
        certificationDomainBuilder.results.buildCertificationResult({
          ...cancelledResult,
          competenceMarks: [{ competenceId: 'competenceGHI789', level: 1 }],
        }),
      ]);
    });

    it('returns an empty array when the session has no published certification result', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      buildResultInSession(otherSessionId);
      await databaseBuilder.commit();

      // when
      const certificationResults = await certificationResultRepository.findPublishedBySessionId(sessionId);

      // then
      expect(certificationResults).to.deep.equal([]);
    });
  });

  describe('#hasSomeCleaAcquiredBySessionId', function () {
    it('returns true when a certification result of the session has acquired CléA', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      buildResultInSession(sessionId, { framework: Frameworks.CLEA, hasAcquiredClea: false });
      buildResultInSession(sessionId, { framework: Frameworks.CLEA, hasAcquiredClea: true });
      await databaseBuilder.commit();

      // when
      const hasSomeCleaAcquired = await newCertificationResultRepository.hasSomeCleaAcquiredBySessionId(sessionId);

      // then
      expect(hasSomeCleaAcquired).to.equal(true);
    });

    it('returns false when no certification result of the session has acquired CléA', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const otherSessionId = databaseBuilder.factory.buildSession().id;
      buildResultInSession(sessionId, { framework: Frameworks.CLEA, hasAcquiredClea: false });
      buildResultInSession(sessionId, { framework: Frameworks.CORE, hasAcquiredClea: null });
      buildResultInSession(otherSessionId, { framework: Frameworks.CLEA, hasAcquiredClea: true });
      await databaseBuilder.commit();

      // when
      const hasSomeCleaAcquired = await newCertificationResultRepository.hasSomeCleaAcquiredBySessionId(sessionId);

      // then
      expect(hasSomeCleaAcquired).to.equal(false);
    });
  });

  describe('#getByCertificationCourseId', function () {
    it('returns the certification result of the given certification course', async function () {
      // given
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse();
      const certificationResult = databaseBuilder.factory.buildCertificationResult({
        accessModality: ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE,
        sex: 'M',
        competenceMarks: [
          { competenceId: 'competenceDEF456', level: 5 },
          { competenceId: 'competenceABC123', level: 2 },
        ],
      });
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: certificationResult.id,
        certificationCourseId: certificationCourse.id,
        userId: certificationCourse.userId,
      });
      await databaseBuilder.commit();

      // when
      const foundCertificationResult = await certificationResultRepository.getByCertificationCourseId(
        certificationCourse.id,
      );

      // then
      expect(foundCertificationResult).to.deep.equal(
        certificationDomainBuilder.results.buildCertificationResult({
          ...certificationResult,
          competenceMarks: [
            { competenceId: 'competenceABC123', level: 2 },
            { competenceId: 'competenceDEF456', level: 5 },
          ],
        }),
      );
    });

    it('returns null when the certification result of the certification course is pending', async function () {
      // given
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse();
      const certificationResult = databaseBuilder.factory.buildCertificationResult({
        status: 'pending',
        deliveredAt: null,
        franceCompetencesMinScore: null,
        maxReachableLevel: null,
        reachedMeshIndex: null,
        pixScore: null,
        competenceMarks: null,
      });
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: certificationResult.id,
        certificationCourseId: certificationCourse.id,
        userId: certificationCourse.userId,
      });
      await databaseBuilder.commit();

      // when
      const foundCertificationResult = await certificationResultRepository.getByCertificationCourseId(
        certificationCourse.id,
      );

      // then
      expect(foundCertificationResult).to.equal(null);
    });

    it('returns null when the certification course has no certification result', async function () {
      // given
      const certificationCourseWithoutResult = databaseBuilder.factory.buildCertificationCourse();
      const certificationCourse = databaseBuilder.factory.buildCertificationCourse();
      const certificationResult = databaseBuilder.factory.buildCertificationResult();
      databaseBuilder.factory.buildUserCertificationResult({
        certificationResultId: certificationResult.id,
        certificationCourseId: certificationCourse.id,
        userId: certificationCourse.userId,
      });
      await databaseBuilder.commit();

      // when
      const foundCertificationResult = await certificationResultRepository.getByCertificationCourseId(
        certificationCourseWithoutResult.id,
      );

      // then
      expect(foundCertificationResult).to.equal(null);
    });
  });

  describe('#updateEduV3ExternalJuryResult', function () {
    it('updates the external jury result and the update date', async function () {
      // given
      const certificationResult = databaseBuilder.factory.buildCertificationResult({
        v3EduExternalJuryResult: null,
      });
      await databaseBuilder.commit();

      // when
      await certificationResultRepository.updateEduV3ExternalJuryResult({
        certificationResultId: certificationResult.id,
        newExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
      });

      // then
      const updatedCertificationResult = await knex('certification_results')
        .where({ id: certificationResult.id })
        .first<{ updatedAt: Date }>();
      expect(updatedCertificationResult).to.deep.equal({
        ...certificationResult,
        v3EduExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
        updatedAt: updatedCertificationResult.updatedAt,
      });
      expect(updatedCertificationResult.updatedAt).to.be.above(certificationResult.updatedAt);
    });

    it('resets the external jury result when given null', async function () {
      // given
      const certificationResult = databaseBuilder.factory.buildCertificationResult({
        v3EduExternalJuryResult: PIX_PLUS_EDU_EXTERNAL_LEVELS.EXPERT,
      });
      await databaseBuilder.commit();

      // when
      await certificationResultRepository.updateEduV3ExternalJuryResult({
        certificationResultId: certificationResult.id,
        newExternalJuryResult: null,
      });

      // then
      const updatedCertificationResult = await knex('certification_results')
        .where({ id: certificationResult.id })
        .first<{ updatedAt: Date }>();
      expect(updatedCertificationResult).to.deep.equal({
        ...certificationResult,
        v3EduExternalJuryResult: null,
        updatedAt: updatedCertificationResult.updatedAt,
      });
      expect(updatedCertificationResult.updatedAt).to.be.above(certificationResult.updatedAt);
    });
  });

  describe('#updateEduV2ExternalJuryResult', function () {
    it('updates the external jury result and the update date', async function () {
      // given
      const certificationResult = databaseBuilder.factory.buildCertificationResult({
        algorithmEngineVersion: AlgorithmEngineVersion.V2,
        v2EduVoletExterneBadgeId: null,
        v2EduVoletExterneAcquired: null,
      });
      await databaseBuilder.commit();

      // when
      await certificationResultRepository.updateEduV2ExternalJuryResult({
        certificationResultId: certificationResult.id,
        v2EduVoletExterneBadgeId: 123,
        v2EduVoletExterneAcquired: true,
      });

      // then
      const updatedCertificationResult = await knex('certification_results')
        .where({ id: certificationResult.id })
        .first<{ updatedAt: Date }>();
      expect(updatedCertificationResult).to.deep.equal({
        ...certificationResult,
        v2EduVoletExterneBadgeId: 123,
        v2EduVoletExterneAcquired: true,
        updatedAt: updatedCertificationResult.updatedAt,
      });
      expect(updatedCertificationResult.updatedAt).to.be.above(certificationResult.updatedAt);
    });

    it('resets the external jury result when given null values', async function () {
      // given
      const certificationResult = databaseBuilder.factory.buildCertificationResult({
        algorithmEngineVersion: AlgorithmEngineVersion.V2,
        v2EduVoletExterneBadgeId: 123,
        v2EduVoletExterneAcquired: true,
      });
      await databaseBuilder.commit();

      // when
      await certificationResultRepository.updateEduV2ExternalJuryResult({
        certificationResultId: certificationResult.id,
        v2EduVoletExterneBadgeId: null,
        v2EduVoletExterneAcquired: null,
      });

      // then
      const updatedCertificationResult = await knex('certification_results')
        .where({ id: certificationResult.id })
        .first<{ updatedAt: Date }>();
      expect(updatedCertificationResult).to.deep.equal({
        ...certificationResult,
        v2EduVoletExterneBadgeId: null,
        v2EduVoletExterneAcquired: null,
        updatedAt: updatedCertificationResult.updatedAt,
      });
      expect(updatedCertificationResult.updatedAt).to.be.above(certificationResult.updatedAt);
    });
  });

  describe('#updateCommentByJuryByCertificationCourseId', function () {
    it('updates the jury comment and the update date of the certification result of the given certification course only', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const certificationResult = buildPublishedResultInSession(sessionId, { commentByJury: 'Ancien commentaire' });
      const otherCertificationResult = buildPublishedResultInSession(sessionId, { commentByJury: 'Autre commentaire' });
      await databaseBuilder.commit();
      const { certificationCourseId } = await knex('user_certification_results')
        .where({ certificationResultId: certificationResult.id })
        .first<{ certificationCourseId: number }>();

      // when
      await certificationResultRepository.updateCommentByJuryByCertificationCourseId({
        certificationCourseId,
        commentByJury: 'Nouveau commentaire',
      });

      // then
      const updatedCertificationResult = await knex('certification_results')
        .where({ id: certificationResult.id })
        .first<{ updatedAt: Date }>();
      expect(updatedCertificationResult).to.deep.equal({
        ...certificationResult,
        commentByJury: 'Nouveau commentaire',
        updatedAt: updatedCertificationResult.updatedAt,
      });
      expect(updatedCertificationResult.updatedAt).to.be.above(certificationResult.updatedAt as Date);
      const untouchedCertificationResult = await knex('certification_results')
        .where({ id: otherCertificationResult.id })
        .first<Row>();
      expect(untouchedCertificationResult).to.deep.equal(otherCertificationResult);
    });

    it('also updates a pending certification result', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const pendingCertificationResult = buildPublishedResultInSession(sessionId, {
        status: 'pending',
        deliveredAt: null,
        franceCompetencesMinScore: null,
        maxReachableLevel: null,
        reachedMeshIndex: null,
        pixScore: null,
        competenceMarks: null,
        commentByJury: null,
      });
      await databaseBuilder.commit();
      const { certificationCourseId } = await knex('user_certification_results')
        .where({ certificationResultId: pendingCertificationResult.id })
        .first<{ certificationCourseId: number }>();

      // when
      await certificationResultRepository.updateCommentByJuryByCertificationCourseId({
        certificationCourseId,
        commentByJury: 'Nouveau commentaire',
      });

      // then
      const updatedCertificationResult = await knex('certification_results')
        .where({ id: pendingCertificationResult.id })
        .first<{ updatedAt: Date }>();
      expect(updatedCertificationResult).to.deep.equal({
        ...pendingCertificationResult,
        commentByJury: 'Nouveau commentaire',
        updatedAt: updatedCertificationResult.updatedAt,
      });
      expect(updatedCertificationResult.updatedAt).to.be.above(pendingCertificationResult.updatedAt as Date);
    });
  });

  describe('#updateIdentityByCertificationCourseId', function () {
    it('updates the identity and the update date of the certification result of the given certification course only', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const certificationResult = buildPublishedResultInSession(sessionId, {
        firstName: 'Peter',
        lastName: 'Parker',
        birthdate: '1990-01-01',
        sex: 'F',
        birthplace: 'New York',
        birthCountry: 'ETATS-UNIS',
        birthPostalCode: null,
        birthINSEECode: '99404',
      });
      const otherCertificationResult = buildPublishedResultInSession(sessionId, { firstName: 'Mary Jane' });
      await databaseBuilder.commit();
      const { certificationCourseId } = await knex('user_certification_results')
        .where({ certificationResultId: certificationResult.id })
        .first<{ certificationCourseId: number }>();

      // when
      await certificationResultRepository.updateIdentityByCertificationCourseId({
        certificationCourseId,
        identity: {
          firstName: 'Maurice',
          lastName: 'Dupont',
          birthdate: '2000-01-01',
          sex: 'M',
          birthplace: 'PARIS 15',
          birthCountry: 'FRANCE',
          birthPostalCode: '75015',
          birthINSEECode: null,
        },
      });

      // then
      const updatedCertificationResult = await knex('certification_results')
        .where({ id: certificationResult.id })
        .first<{ updatedAt: Date }>();
      expect(updatedCertificationResult).to.deep.equal({
        ...certificationResult,
        firstName: 'Maurice',
        lastName: 'Dupont',
        birthdate: '2000-01-01',
        sex: 'M',
        birthplace: 'PARIS 15',
        birthCountry: 'FRANCE',
        birthPostalCode: '75015',
        birthINSEECode: null,
        updatedAt: updatedCertificationResult.updatedAt,
      });
      expect(updatedCertificationResult.updatedAt).to.be.above(certificationResult.updatedAt as Date);
      const untouchedCertificationResult = await knex('certification_results')
        .where({ id: otherCertificationResult.id })
        .first<Row>();
      expect(untouchedCertificationResult).to.deep.equal(otherCertificationResult);
    });

    it('also updates a pending certification result', async function () {
      // given
      const sessionId = databaseBuilder.factory.buildSession().id;
      const pendingCertificationResult = buildPublishedResultInSession(sessionId, {
        status: 'pending',
        deliveredAt: null,
        franceCompetencesMinScore: null,
        maxReachableLevel: null,
        reachedMeshIndex: null,
        pixScore: null,
        competenceMarks: null,
        firstName: 'Peter',
        lastName: 'Parker',
      });
      await databaseBuilder.commit();
      const { certificationCourseId } = await knex('user_certification_results')
        .where({ certificationResultId: pendingCertificationResult.id })
        .first<{ certificationCourseId: number }>();

      // when
      await certificationResultRepository.updateIdentityByCertificationCourseId({
        certificationCourseId,
        identity: {
          firstName: 'Maurice',
          lastName: 'Dupont',
          birthdate: '2000-01-01',
          sex: 'M',
          birthplace: 'PARIS 15',
          birthCountry: 'FRANCE',
          birthPostalCode: '75015',
          birthINSEECode: null,
        },
      });

      // then
      const updatedCertificationResult = await knex('certification_results')
        .where({ id: pendingCertificationResult.id })
        .first<{ updatedAt: Date }>();
      expect(updatedCertificationResult).to.deep.equal({
        ...pendingCertificationResult,
        firstName: 'Maurice',
        lastName: 'Dupont',
        birthdate: '2000-01-01',
        sex: 'M',
        birthplace: 'PARIS 15',
        birthCountry: 'FRANCE',
        birthPostalCode: '75015',
        birthINSEECode: null,
        updatedAt: updatedCertificationResult.updatedAt,
      });
      expect(updatedCertificationResult.updatedAt).to.be.above(pendingCertificationResult.updatedAt as Date);
    });
  });

  describe('#detachUser', function () {
    it('removes the link to the given user from all of their certification results', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const userResult1 = buildLinkedUserCertificationResult({ userId });
      const userResult2 = buildLinkedUserCertificationResult({ userId });
      const otherUserResult = buildLinkedUserCertificationResult({ userId: databaseBuilder.factory.buildUser().id });
      await databaseBuilder.commit();

      // when
      await certificationResultRepository.detachUser(userId);

      // then
      const rows = await knex<UserCertificationResultRow>('user_certification_results').select('*');
      const updatedAtById = new Map(rows.map((row) => [row.certificationResultId, row.updatedAt]));
      expect(updatedAtById.get(userResult1.certificationResultId)).to.be.above(userResult1.updatedAt);
      expect(updatedAtById.get(userResult2.certificationResultId)).to.be.above(userResult2.updatedAt);
      expect(rows).to.have.deep.members([
        { ...userResult1, userId: null, updatedAt: updatedAtById.get(userResult1.certificationResultId) },
        { ...userResult2, userId: null, updatedAt: updatedAtById.get(userResult2.certificationResultId) },
        otherUserResult,
      ]);
    });
  });

  describe('#detachOrganizationLearners', function () {
    it('removes the link to the given organization learners from their certification results', async function () {
      // given
      const learnerResult1 = buildLinkedUserCertificationResult({
        organizationLearnerId: databaseBuilder.factory.buildOrganizationLearner().id,
      });
      const learnerResult2 = buildLinkedUserCertificationResult({
        organizationLearnerId: databaseBuilder.factory.buildOrganizationLearner().id,
      });
      const otherLearnerResult = buildLinkedUserCertificationResult({
        organizationLearnerId: databaseBuilder.factory.buildOrganizationLearner().id,
      });
      await databaseBuilder.commit();

      // when
      await certificationResultRepository.detachOrganizationLearners([
        learnerResult1.organizationLearnerId as number,
        learnerResult2.organizationLearnerId as number,
      ]);

      // then
      const rows = await knex<UserCertificationResultRow>('user_certification_results').select('*');
      const updatedAtById = new Map(rows.map((row) => [row.certificationResultId, row.updatedAt]));
      expect(updatedAtById.get(learnerResult1.certificationResultId)).to.be.above(learnerResult1.updatedAt);
      expect(updatedAtById.get(learnerResult2.certificationResultId)).to.be.above(learnerResult2.updatedAt);
      expect(rows).to.have.deep.members([
        {
          ...learnerResult1,
          organizationLearnerId: null,
          updatedAt: updatedAtById.get(learnerResult1.certificationResultId),
        },
        {
          ...learnerResult2,
          organizationLearnerId: null,
          updatedAt: updatedAtById.get(learnerResult2.certificationResultId),
        },
        otherLearnerResult,
      ]);
    });
  });
});

function buildResultInSession(sessionId: number, certificationResultAttributes: Row = {}): string {
  const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId });
  const certificationResultId = databaseBuilder.factory.buildCertificationResult({
    competenceMarks: [{ competenceId: 'competenceABC123', level: 2 }],
    ...certificationResultAttributes,
  }).id;
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId,
    userId: certificationCourse.userId,
    sessionId,
    certificationCourseId: certificationCourse.id,
  });
  return certificationResultId;
}

function buildPublishedResultInSession(sessionId: number, certificationResultAttributes: Row = {}): Row {
  const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ sessionId });
  const certificationResult = databaseBuilder.factory.buildCertificationResult(certificationResultAttributes);
  databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: certificationResult.id,
    userId: certificationCourse.userId,
    sessionId,
    certificationCourseId: certificationCourse.id,
  });
  return certificationResult;
}

function withoutTimestamps(rows: unknown[]): Row[] {
  return (rows as Row[]).map(({ createdAt, updatedAt, ...row }) => {
    expect(createdAt).to.be.instanceOf(Date);
    if (updatedAt !== undefined) {
      expect(updatedAt).to.be.instanceOf(Date);
    }
    return row;
  });
}

function buildLinkedUserCertificationResult({
  userId,
  organizationLearnerId,
}: {
  userId?: number;
  organizationLearnerId?: number;
}): UserCertificationResultRow {
  const certificationCourse = databaseBuilder.factory.buildCertificationCourse({ userId });
  return databaseBuilder.factory.buildUserCertificationResult({
    certificationResultId: databaseBuilder.factory.buildCertificationResult().id,
    userId: certificationCourse.userId,
    sessionId: certificationCourse.sessionId,
    certificationCourseId: certificationCourse.id,
    organizationLearnerId: organizationLearnerId ?? databaseBuilder.factory.buildOrganizationLearner().id,
  });
}
