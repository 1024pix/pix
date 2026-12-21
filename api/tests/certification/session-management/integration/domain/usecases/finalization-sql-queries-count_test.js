// THROWAWAY: measures the SQL queries of the session finalization, to be deleted at the end of the branch.
import { expect } from 'chai';

import { usecases } from '../../../../../../src/certification/session-management/domain/usecases/index.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { buildLearningContent as learningContentBuilder } from '../../../../../tooling/learning-content-builder/index.js';
import { useFeatureToggle } from '../../../../../tooling/test-utils/use-feature-toggle.js';

const CANDIDATE_COUNT = 25;
const COMPETENCE_COUNT = 5;
const CHALLENGES_PER_COMPETENCE = 2;
const ASSESSMENT_LENGTH = COMPETENCE_COUNT * CHALLENGES_PER_COMPETENCE;
const UNFINISHED_ANSWER_COUNT = 6;
const challengeParams = { alpha: 1, delta: -3, langues: ['Franco Français'] };

describe('Certification | Session Management | Integration | THROWAWAY | Finalization SQL queries count', function () {
  let queries;
  let versionId;

  const recordQuery = ({ sql }) => queries.push(sql);

  beforeEach(async function () {
    // Mirrors production: no learning content cache, every learning content read hits PostgreSQL
    await useFeatureToggle('isLearningContentCacheDisabled', '1/1');

    databaseBuilder.factory.learningContent.build(learningContentBuilder.fromAreas(_learningContent()));
    versionId = domainBuilder.certification.configuration
      .versionBuilder()
      .asActive({ startDate: new Date('1977-10-19') })
      .withRealisticScoringConfigurations()
      .withParameters({
        scope: SCOPES.CORE,
        tubeIds: ['tubeA'],
        minimumAnswersRequiredToValidateACertification: UNFINISHED_ANSWER_COUNT,
        challengesConfiguration: {
          maximumAssessmentLength: ASSESSMENT_LENGTH,
          challengesBetweenSameCompetence: 2,
          limitToOneQuestionPerTube: true,
          enablePassageByAllCompetences: true,
          variationPercent: 0.5,
          defaultCandidateCapacity: -3,
          defaultProbabilityToPickChallenge: 51,
        },
      })
      .insertToDB({ databaseBuilder }).id;
    for (const challengeId of _challengeIds()) {
      databaseBuilder.factory.buildCertificationFrameworksChallenge({
        challengeId,
        versionId,
        discriminant: challengeParams.delta,
        difficulty: challengeParams.alpha,
      });
    }
    await databaseBuilder.commit();

    queries = [];
    knex.on('query', recordQuery);
  });

  afterEach(function () {
    knex.removeListener('query', recordQuery);
  });

  it(`${CANDIDATE_COUNT} candidates, all unfinished (worst case)`, async function () {
    await _measure({ unfinishedCount: CANDIDATE_COUNT });
  });

  it(`${CANDIDATE_COUNT} candidates, 5 unfinished`, async function () {
    await _measure({ unfinishedCount: 5 });
  });

  async function _measure({ unfinishedCount }) {
    // given
    const sessionId = databaseBuilder.factory.buildSession({ version: AlgorithmEngineVersion.V3 }).id;
    const certificationReports = [];
    for (let i = 0; i < CANDIDATE_COUNT; i++) {
      const isUnfinished = i < unfinishedCount;
      const certificationCourseId = _buildCandidate({ sessionId, versionId, isUnfinished });
      certificationReports.push(
        domainBuilder.buildCertificationReport({
          certificationCourseId,
          abortReason: isUnfinished ? 'technical' : null,
          isCompleted: !isUnfinished,
        }),
      );
    }
    await databaseBuilder.commit();
    queries.length = 0;

    // when: same sequence as finalize-controller
    const countsByStep = {};
    const measureStep = async (step, fn) => {
      const start = queries.length;
      const result = await fn();
      countsByStep[step] = queries.slice(start);
      return result;
    };
    await DomainTransaction.execute(async () => {
      const session = await measureStep('finalizeSession', () =>
        usecases.finalizeSession({
          sessionId,
          examinerGlobalComment: null,
          hasIncident: false,
          hasJoiningIssue: false,
          certificationReports,
        }),
      );
      await measureStep('processAutoJury', () => usecases.processAutoJury({ session }));
      await measureStep('registerPublishableSession', () => usecases.registerPublishableSession({ session }));
    });

    // then
    _report({ unfinishedCount, countsByStep, total: queries.length });
    const scoredCount = await knex('assessment-results')
      .join('assessments', 'assessments.id', 'assessment-results.assessmentId')
      .join('certification-courses', 'certification-courses.id', 'assessments.certificationCourseId')
      .where('certification-courses.sessionId', sessionId)
      .count({ count: '*' })
      .first();
    expect(scoredCount.count).to.equal(CANDIDATE_COUNT);
  }
});

/* eslint-disable no-console */
function _report({ unfinishedCount, countsByStep, total }) {
  console.log(`\n  ===== ${CANDIDATE_COUNT} candidats, ${unfinishedCount} non terminés : ${total} requêtes =====`);
  for (const [step, stepQueries] of Object.entries(countsByStep)) {
    console.log(`  ${step} : ${stepQueries.length}`);
    const countsBySql = Map.groupBy(stepQueries, (sql) =>
      sql
        .replace(/\/\*.*?\*\//g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 100),
    );
    const sorted = [...countsBySql.entries()].toSorted(([, a], [, b]) => b.length - a.length);
    for (const [sql, occurrences] of sorted) {
      console.log(`    ${String(occurrences.length).padStart(4)} × ${sql}`);
    }
  }
}
/* eslint-enable no-console */

function _buildCandidate({ sessionId, versionId, isUnfinished }) {
  const userId = databaseBuilder.factory.buildUser().id;
  const candidateId = databaseBuilder.factory.buildCertificationCandidate({ sessionId, userId }).id;
  const certificationCourseId = databaseBuilder.factory.buildCertificationCourse({
    sessionId,
    userId,
    candidateId,
    version: AlgorithmEngineVersion.V3,
    versionId,
    abortReason: isUnfinished ? 'technical' : null,
  }).id;
  const assessmentId = databaseBuilder.factory.buildAssessment({
    certificationCourseId,
    userId,
    type: Assessment.types.CERTIFICATION,
    state: isUnfinished ? Assessment.states.STARTED : Assessment.states.COMPLETED,
  }).id;

  const answeredCount = isUnfinished ? UNFINISHED_ANSWER_COUNT : ASSESSMENT_LENGTH;
  const askedChallengeIds = _challengeIds().slice(0, isUnfinished ? answeredCount + 1 : ASSESSMENT_LENGTH);
  askedChallengeIds.forEach((challengeId, index) => {
    databaseBuilder.factory.buildCertificationChallenge({
      challengeId,
      courseId: certificationCourseId,
      discriminant: challengeParams.delta,
      difficulty: challengeParams.alpha,
    });
    if (index < answeredCount) {
      databaseBuilder.factory.buildAnswer({ challengeId, assessmentId, result: 'ok' });
    }
  });

  if (!isUnfinished) {
    const assessmentResultId = databaseBuilder.factory.buildAssessmentResult({ assessmentId }).id;
    databaseBuilder.factory.buildCertificationCourseLastAssessmentResult({
      certificationCourseId,
      lastAssessmentResultId: assessmentResultId,
    });
  }
  return certificationCourseId;
}

function _challengeIds() {
  return Array.from({ length: COMPETENCE_COUNT }).flatMap((_, iCompetence) =>
    Array.from({ length: CHALLENGES_PER_COMPETENCE }).map((_, iSkill) => `recChallenge${iCompetence}_${iSkill}_0`),
  );
}

function _learningContent() {
  return [
    {
      id: 'recArea0',
      code: 'area0',
      competences: Array.from({ length: COMPETENCE_COUNT }).map((_, iCompetence) => ({
        id: `recCompetence${iCompetence}`,
        index: `1.${iCompetence + 1}`,
        tubes: [
          {
            id: `recTube${iCompetence}_0`,
            skills: Array.from({ length: CHALLENGES_PER_COMPETENCE }).map((_, iSkill) => ({
              id: `recSkill${iCompetence}_${iSkill}`,
              nom: `@recSkill${iCompetence}_${iSkill}`,
              level: 2,
              challenges: [{ id: `recChallenge${iCompetence}_${iSkill}_0`, ...challengeParams }],
            })),
          },
        ],
      })),
    },
  ];
}
