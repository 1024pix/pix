import dayjs from 'dayjs';

import { usecases as enrolmentUseCases } from '../../../../../src/certification/enrolment/domain/usecases/index.js';
import * as sessionRepository from '../../../../../src/certification/enrolment/infrastructure/repositories/session-repository.js';
import { usecases as evaluationUseCases } from '../../../../../src/certification/evaluation/domain/usecases/index.js';
import { usecases as flashUseCases } from '../../../../../src/certification/evaluation/domain/usecases/index.js';
import { ACCESS_MODALITIES } from '../../../../../src/certification/results/domain/constants.ts';
import { usecases as sessionManagementUseCases } from '../../../../../src/certification/session-management/domain/usecases/index.js';
import { ABORT_REASONS } from '../../../../../src/certification/shared/domain/constants.js';
import { CertificationReport } from '../../../../../src/certification/shared/domain/models/CertificationReport.js';
import { Frameworks } from '../../../../../src/certification/shared/domain/models/Frameworks.js';
import { pickAnswerStatusService } from '../../../../../src/certification/shared/domain/services/pick-answer-status-service.js';
import pickChallengeService from '../../../../../src/irt-engine/domain/services/pick-challenge-service.ts';
import { types as certificationCenterTypes } from '../../../../../src/shared/domain/models/CertificationCenter.js';
import { FRENCH_SPOKEN } from '../../../../../src/shared/domain/services/locale-service.js';
import { knex } from '../../../../knex-database-connection.js';
import buildCertificationResultForCourse from './build-certification-result-for-course.js';

const FRANCE_COMPETENCES_MIN_SCORE = 120;

/**
 * @param {Object} params
 * @param {number} params.sessionId
 * @param {number} params.candidatesIds
 * @param {number} params.pixScoreTarget - WARNING: final certification pix score will vary
 *                                         because simulation simulates a few user errors
 */
export default async function publishSessionWithValidatedCertification({
  databaseBuilder,
  sessionId,
  candidatesIds,
  pixScoreTarget,
}) {
  const session = await sessionRepository.get({ id: sessionId });

  const version = await knex('certification_versions').where('expirationDate', null).andWhere('scope', 'CORE').first();

  const reports = [];

  for (const candidateId of candidatesIds) {
    const candidate = await enrolmentUseCases.getCandidate({ certificationCandidateId: candidateId });

    const { certificationCourseInfo } = await evaluationUseCases.startOrResumeCertification({
      sessionId,
      accessCode: session.accessCode,
      userId: candidate.userId,
      locale: 'fr',
    });

    // We simulate a certification in order to get the right capacity for a specific pix score
    const { capacity } = await evaluationUseCases.simulateCapacityFromScore({
      score: pixScoreTarget,
      date: new Date(),
    });
    const pickAnswerStatus = pickAnswerStatusService.pickAnswerStatusForCapacity(capacity);
    const pickChallenge = pickChallengeService.getChallengePicker(
      version.challengesConfiguration.defaultProbabilityToPickChallenge,
    );

    // stopAtChallenge helps to simulate less answer to trigger degradation, and a check reports at finalization
    const simulatedCertification = await flashUseCases.simulateFlashAssessmentScenario({
      locale: FRENCH_SPOKEN,
      initialCapacity: version.challengesConfiguration.defaultCandidateCapacity,
      stopAtChallenge: version.challengesConfiguration.maximumAssessmentLength - 1,
      pickChallenge,
      pickAnswerStatus,
      versionId: version.id,
    });

    let timePad = 1;
    let challengeDate = dayjs();
    const getNewSecondPad = () => {
      challengeDate = challengeDate.add(`${timePad++ % 60}`, 'seconds');
      return challengeDate;
    };

    let lastAnswerCreatedAt;

    for (const simulatedChallenge of simulatedCertification) {
      databaseBuilder.factory.buildCertificationChallenge({
        associatedSkillName: simulatedChallenge.challenge.skill.name,
        associatedSkillId: simulatedChallenge.challenge.skill.id,
        challengeId: simulatedChallenge.challenge.id,
        competenceId: simulatedChallenge.challenge.skill.competenceId,
        courseId: certificationCourseInfo.id,
        createdAt: getNewSecondPad(),
        updatedAt: getNewSecondPad(),
        isNeutralized: false,
        hasBeenSkippedAutomatically: false,
        certifiableBadgeKey: null,
        difficulty: simulatedChallenge.challenge.difficulty,
        discriminant: simulatedChallenge.challenge.discriminant,
      });

      databaseBuilder.factory.buildAnswer({
        value: 'dummy value',
        result: simulatedChallenge.answerStatus,
        assessmentId: certificationCourseInfo.assessmentId,
        challengeId: simulatedChallenge.challenge.id,
        createdAt: getNewSecondPad(),
        updatedAt: getNewSecondPad(),
        timeout: null,
        resultDetails: 'dummy value',
        timeSpent: 10,
      });

      lastAnswerCreatedAt = getNewSecondPad();
    }

    await databaseBuilder.commit();

    await knex('certification-courses')
      .where('id', certificationCourseInfo.id)
      .update({ lastAnswerAt: lastAnswerCreatedAt.toDate() });

    const report = new CertificationReport({
      certificationCourseId: certificationCourseInfo.id,
      isCompleted: false,
      abortReason: ABORT_REASONS.TECHNICAL,
    });

    reports.push(report);

    databaseBuilder.factory.buildCertificationReport({ sessionId, ...report });

    await databaseBuilder.commit();
  }

  const sessionFinalized = await sessionManagementUseCases.finalizeSession({
    sessionId,
    examinerGlobalComment: 'dummy comment',
    hasIncident: false,
    hasJoiningIssue: false,
    certificationReports: reports,
  });

  await sessionManagementUseCases.processAutoJury({ session: sessionFinalized });

  await sessionManagementUseCases.registerPublishableSession({ session: sessionFinalized });

  await databaseBuilder.commit();

  const publishedAt = new Date();
  await knex('finalized-sessions').where('sessionId', sessionId).update({ publishedAt: publishedAt });

  await knex('certification-courses')
    .where('sessionId', sessionId)
    .update({ isPublished: true, updatedAt: publishedAt });

  await knex('sessions').where({ id: sessionId }).update({ publishedAt });
  await databaseBuilder.commit();

  await buildCertificationResults({ databaseBuilder, sessionId });
}

async function buildCertificationResults({ databaseBuilder, sessionId }) {
  await deleteCertificationResultsOfSession({ sessionId });

  const certificationCourses = await knex('certification-courses')
    .select('certification-courses.*', {
      certificationCenter: 'sessions.certificationCenter',
      certificationCenterType: 'certification-centers.type',
      deliveredAt: 'sessions.publishedAt',
      maxReachableLevel: 'certification_versions.maxReachableLevel',
      assessmentResultId: 'assessment-results.id',
      status: 'assessment-results.status',
      pixScore: 'assessment-results.pixScore',
      reachedMeshIndex: 'assessment-results.reachedMeshIndex',
      commentByAutoJury: 'assessment-results.commentByAutoJury',
      commentByJury: 'assessment-results.commentByJury',
      commentForCandidate: 'assessment-results.commentForCandidate',
      commentForOrganization: 'assessment-results.commentForOrganization',
    })
    .join('sessions', 'sessions.id', 'certification-courses.sessionId')
    .join('certification-centers', 'certification-centers.id', 'sessions.certificationCenterId')
    .leftJoin('certification_versions', 'certification_versions.id', 'certification-courses.versionId')
    .join(
      'certification-courses-last-assessment-results',
      'certification-courses-last-assessment-results.certificationCourseId',
      'certification-courses.id',
    )
    .join(
      'assessment-results',
      'assessment-results.id',
      'certification-courses-last-assessment-results.lastAssessmentResultId',
    )
    .where('certification-courses.sessionId', sessionId);

  const competenceMarks = await knex('competence-marks')
    .select('assessmentResultId', 'competenceId', 'level')
    .whereIn(
      'assessmentResultId',
      certificationCourses.map(({ assessmentResultId }) => assessmentResultId),
    );
  const competenceMarksByAssessmentResultId = Object.groupBy(
    competenceMarks,
    ({ assessmentResultId }) => assessmentResultId,
  );

  const cleaResults = await knex('complementary-certification-course-results')
    .select({
      certificationCourseId: 'complementary-certification-courses.certificationCourseId',
      cleaBadgeId: 'complementary-certification-course-results.complementaryCertificationBadgeId',
      hasAcquiredClea: 'complementary-certification-course-results.acquired',
    })
    .join(
      'complementary-certification-courses',
      'complementary-certification-courses.id',
      'complementary-certification-course-results.complementaryCertificationCourseId',
    )
    .whereIn(
      'complementary-certification-courses.certificationCourseId',
      certificationCourses.filter(({ framework }) => framework === Frameworks.CLEA).map(({ id }) => id),
    );
  const cleaResultByCertificationCourseId = new Map(
    cleaResults.map((cleaResult) => [cleaResult.certificationCourseId, cleaResult]),
  );

  for (const certificationCourse of certificationCourses) {
    const cleaResult = cleaResultByCertificationCourseId.get(certificationCourse.id);
    buildCertificationResultForCourse({
      databaseBuilder,
      certificationCourse,
      certificationCenter: certificationCourse.certificationCenter,
      accessModality:
        certificationCourse.certificationCenterType === certificationCenterTypes.SCO
          ? ACCESS_MODALITIES.FORMATION_INITIALE_HORS_APPRENTISSAGE
          : ACCESS_MODALITIES.CANDIDAT_LIBRE,
      deliveredAt: certificationCourse.deliveredAt,
      status: certificationCourse.status,
      franceCompetencesMinScore: FRANCE_COMPETENCES_MIN_SCORE,
      commentByAutoJury: certificationCourse.commentByAutoJury,
      commentByJury: certificationCourse.commentByJury,
      commentForCandidate: certificationCourse.commentForCandidate,
      commentForOrganization: certificationCourse.commentForOrganization,
      maxReachableLevel: certificationCourse.maxReachableLevel,
      reachedMeshIndex: certificationCourse.reachedMeshIndex,
      pixScore: certificationCourse.pixScore,
      competenceMarks: (competenceMarksByAssessmentResultId[certificationCourse.assessmentResultId] ?? []).map(
        ({ competenceId, level }) => ({ competenceId, level }),
      ),
      hasAcquiredClea: cleaResult?.hasAcquiredClea ?? null,
      cleaBadgeId: cleaResult?.cleaBadgeId ?? null,
    });
  }

  await databaseBuilder.commit();
}

async function deleteCertificationResultsOfSession({ sessionId }) {
  const certificationResultIds = await knex('user_certification_results')
    .where({ sessionId })
    .pluck('certificationResultId');
  await knex('user_certification_results').where({ sessionId }).delete();
  await knex('certification_competence_results').whereIn('certificationResultId', certificationResultIds).delete();
  await knex('certification_results').whereIn('id', certificationResultIds).delete();
}
