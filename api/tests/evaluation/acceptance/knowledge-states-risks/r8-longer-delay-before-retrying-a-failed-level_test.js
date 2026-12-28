/**
 * Risk R8 of the move to knowledge states: a longer delay before retrying a
 * failed level.
 *
 * On Pix App, a user can retry a competence: the failures older than the
 * minimum delay (4 days) are forgotten, and their levels can be asked again.
 * Knowledge elements keep the date of each failure. A knowledge state keeps
 * one date for all the failures of a tube, the most recent one above the
 * floor: an older failure above it is dated as the recent one.
 *
 * Two users with the same history retry the competence, through the routes of
 * Pix App; only the first one is migrated.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` test describes the expected behaviour: it fails as long as
 * the risk exists.
 */
import { expect } from 'chai';

import { MINIMUM_DELAY_IN_DAYS_BEFORE_IMPROVING } from '../../../../src/shared/constants.js';
import { Assessment } from '../../../../src/shared/domain/models/Assessment.js';
import { KnowledgeElement } from '../../../../src/shared/domain/models/KnowledgeElement.js';
import { sharedUsecases } from '../../../../src/shared/domain/usecases/index.js';
import { databaseBuilder, knex } from '../../../tooling/databases.js';
import { getServer } from '../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../tooling/test-utils/http-server.js';

const { factory } = databaseBuilder;

const COMPETENCE_ID = 'recCompetence';
const TUBE_ID = 'tube_web';
const LEVELS = [1, 2, 3, 4, 5, 6];
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const skillId = (level) => `skill_web_${level}`;
const challengeId = (level) => `challenge_web_${level}`;
const daysAgo = (days) => new Date(Date.now() - days * DAY_IN_MS);

// Failures on both sides of the minimum delay before retrying.
const OLD_FAILURE = daysAgo(MINIMUM_DELAY_IN_DAYS_BEFORE_IMPROVING + 4);
const RECENT_FAILURE = daysAgo(MINIMUM_DELAY_IN_DAYS_BEFORE_IMPROVING - 2);

const buildTubeOfSixLevels = () =>
  factory.learningContent.build({
    areas: [
      { id: 'recArea', title_i18n: { fr: 'Domaine' }, color: 'jaffa', code: '1', competenceIds: [COMPETENCE_ID] },
    ],
    competences: [
      {
        id: COMPETENCE_ID,
        areaId: 'recArea',
        origin: 'Pix',
        index: '1.1',
        name_i18n: { fr: 'Mener une recherche' },
        description_i18n: { fr: 'Une description' },
      },
    ],
    tubes: [{ id: TUBE_ID, competenceId: COMPETENCE_ID, name: '@web' }],
    skills: LEVELS.map((level) => ({
      id: skillId(level),
      name: `@web${level}`,
      status: 'actif',
      competenceId: COMPETENCE_ID,
      tubeId: TUBE_ID,
      level,
      pixValue: 2,
    })),
    challenges: LEVELS.map((level) => ({
      id: challengeId(level),
      competenceId: COMPETENCE_ID,
      skillId: skillId(level),
      status: 'validé',
      solution: 'correct',
      proposals: '${a}',
      locales: ['fr-fr'],
      type: 'QROC',
    })),
  });

/**
 * A user who validated levels 1 to 3, failed level 5 (and 6 by inference) long ago,
 * then failed level 4 recently, in the same competence evaluation; they now retry the competence.
 */
const buildUserWhoRetriesTheCompetence = () => {
  const userId = factory.buildUser().id;
  const firstAssessmentId = factory.buildAssessment({
    userId,
    competenceId: COMPETENCE_ID,
    type: Assessment.types.COMPETENCE_EVALUATION,
    state: Assessment.states.COMPLETED,
    createdAt: daysAgo(30),
  }).id;
  const buildKnowledgeElement = (level, status, source, createdAt) =>
    factory.buildKnowledgeElement({
      userId,
      assessmentId: firstAssessmentId,
      skillId: skillId(level),
      competenceId: COMPETENCE_ID,
      status,
      source,
      earnedPix: status === KnowledgeElement.StatusType.VALIDATED ? 2 : 0,
      createdAt,
    });
  const { VALIDATED, INVALIDATED } = KnowledgeElement.StatusType;
  const { DIRECT, INFERRED } = KnowledgeElement.SourceType;
  buildKnowledgeElement(1, VALIDATED, INFERRED, daysAgo(30));
  buildKnowledgeElement(2, VALIDATED, INFERRED, daysAgo(30));
  buildKnowledgeElement(3, VALIDATED, DIRECT, daysAgo(30));
  buildKnowledgeElement(5, INVALIDATED, DIRECT, OLD_FAILURE);
  buildKnowledgeElement(6, INVALIDATED, INFERRED, OLD_FAILURE);
  buildKnowledgeElement(4, INVALIDATED, DIRECT, RECENT_FAILURE);

  // Retrying the competence on Pix App: a new assessment, improving.
  const assessmentId = factory.buildAssessment({
    userId,
    competenceId: COMPETENCE_ID,
    type: Assessment.types.COMPETENCE_EVALUATION,
    state: Assessment.states.STARTED,
    isImproving: true,
    createdAt: new Date(),
    lastChallengeId: null,
  }).id;
  factory.buildCompetenceEvaluation({ userId, assessmentId, competenceId: COMPETENCE_ID });
  return { userId, assessmentId };
};

describe('Acceptance | Knowledge states risks | R8 - longer delay before retrying a failed level', function () {
  let server;
  let migratedUser;
  let otherUser;

  /** The challenge Pix App asks next, or null when nothing is left to ask. */
  const nextChallengeIdOf = async ({ userId, assessmentId }) => {
    const response = await server.inject({
      method: 'GET',
      url: `/api/assessments/${assessmentId}`,
      headers: generateAuthenticatedUserRequestHeaders({ userId }),
    });
    return response.result.data.relationships['next-challenge'].data?.id ?? null;
  };

  beforeEach(async function () {
    server = await getServer();
    buildTubeOfSixLevels();
    migratedUser = buildUserWhoRetriesTheCompetence();
    otherUser = buildUserWhoRetriesTheCompetence();
    await databaseBuilder.commit();
    await sharedUsecases.migrateUserToKnowledgeStates({ userId: migratedUser.userId });
  });

  it('dates every failure of the tube from the most recent one', async function () {
    // then
    const knowledgeState = await knex('knowledge_states')
      .select('floor', 'ceiling', 'ceilingAt')
      .where({ userId: migratedUser.userId, tubeId: TUBE_ID })
      .first();
    expect(knowledgeState).to.deep.equal({ floor: 3, ceiling: 4, ceilingAt: RECENT_FAILURE });
  });

  it('asks the other user again a level failed long ago, while the migrated user has nothing left to retry', async function () {
    // when
    const nextChallengeOfMigratedUser = await nextChallengeIdOf(migratedUser);
    const nextChallengeOfOtherUser = await nextChallengeIdOf(otherUser);

    // then
    expect(nextChallengeOfOtherUser).to.be.oneOf([challengeId(5), challengeId(6)]);
    expect(nextChallengeOfMigratedUser).to.be.null;
  });

  // Expected behaviour, if the product wants both systems to match: fails as long as the risk exists, hence skipped.
  // eslint-disable-next-line mocha/no-pending-tests
  it.skip('[expected] asks the migrated user again a level failed long ago, as the other user', async function () {
    // when
    const nextChallengeOfMigratedUser = await nextChallengeIdOf(migratedUser);

    // then
    expect(nextChallengeOfMigratedUser).to.be.oneOf([challengeId(5), challengeId(6)]);
  });
});
