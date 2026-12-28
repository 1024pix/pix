/**
 * Risk R10 of the move to knowledge states: statistics and dashboards that
 * miss the activity of migrated users.
 *
 * In the application, every read of knowledge elements goes through the
 * repository, which routes migrated users to their knowledge states. Outside
 * of it, a dashboard or a query reads the database or the data lake:
 *   - the knowledge elements of a migrated user no longer go into the
 *     `knowledge-elements` table, but into `migrated_user_knowledge_elements`,
 *     which is exported to the data lake and purged 7 days after the export;
 *   - their earned pix no longer add up to the score of the user, which is
 *     stored apart and computed at the current value of the skills.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` test describes the expected behaviour: it fails as long as
 * the risk exists.
 */
import { expect } from 'chai';
import sinon from 'sinon';

import { purgeExportedMigratedUserKnowledgeElements } from '../../../../src/db-history/domain/usecases/purge-exported-migrated-user-knowledge-elements.ts';
import { KnowledgeElement } from '../../../../src/shared/domain/models/KnowledgeElement.js';
import { sharedUsecases } from '../../../../src/shared/domain/usecases/index.js';
import * as knowledgeElementRepository from '../../../../src/shared/infrastructure/repositories/knowledge-element-repository.js';
import * as migratedUserKnowledgeElementRepository from '../../../../src/shared/infrastructure/repositories/migrated-user-knowledge-element-repository.ts';
import { databaseBuilder, knex } from '../../../tooling/databases.js';

const { factory } = databaseBuilder;

const COMPETENCE_ID = 'recCompetence';
const TUBE_ID = 'tube_web';
const LEVELS = [1, 2, 3, 4];
const RETENTION_DAYS = 7;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

// The value of a skill when the users answered levels 1 to 3, and today's value.
const FORMER_PIX_VALUE = 2;
const CURRENT_PIX_VALUE = 4;

const skillId = (level) => `skill_web_${level}`;

const buildTubeOfFourLevels = () =>
  LEVELS.forEach((level) =>
    factory.learningContent.buildSkill({
      id: skillId(level),
      name: `@web${level}`,
      status: 'actif',
      competenceId: COMPETENCE_ID,
      tubeId: TUBE_ID,
      level,
      pixValue: CURRENT_PIX_VALUE,
    }),
  );

/** A user who validated levels 1 to 3 when a skill was worth less. */
const buildUserWithLevels1To3 = () => {
  const userId = factory.buildUser().id;
  [1, 2, 3].forEach((level) =>
    factory.buildKnowledgeElement({
      userId,
      skillId: skillId(level),
      competenceId: COMPETENCE_ID,
      status: KnowledgeElement.StatusType.VALIDATED,
      source: level === 3 ? KnowledgeElement.SourceType.DIRECT : KnowledgeElement.SourceType.INFERRED,
      earnedPix: FORMER_PIX_VALUE,
      createdAt: new Date('2020-01-01'),
    }),
  );
  return userId;
};

/** The knowledge elements of a good answer on level 4, as the answer use cases save them. */
const answerLevel4Correctly = (userId) =>
  knowledgeElementRepository.batchSave({
    knowledgeElements: [
      new KnowledgeElement({
        userId,
        skillId: skillId(4),
        competenceId: COMPETENCE_ID,
        status: KnowledgeElement.StatusType.VALIDATED,
        source: KnowledgeElement.SourceType.DIRECT,
        earnedPix: CURRENT_PIX_VALUE,
      }),
    ],
  });

/** The data lake export dates its rows; the purge job then deletes them after the retention period. */
const exportToDataLakeThenPurge = async (userId) => {
  const exportedLongAgo = new Date(Date.now() - (RETENTION_DAYS + 1) * DAY_IN_MS);
  await knex('migrated_user_knowledge_elements').where({ userId }).update({ savedAt: exportedLongAgo });
  await purgeExportedMigratedUserKnowledgeElements({
    retentionDays: RETENTION_DAYS,
    batchSize: 100,
    migratedUserKnowledgeElementRepository,
    logger: { info: sinon.stub() },
  });
};

/** What a dashboard reading the knowledge elements table sees of a user: their skills, and their earned pix. */
const knowledgeElementsTableOf = async (userId) => {
  const rows = await knex('knowledge-elements').select('skillId', 'earnedPix').where({ userId }).orderBy('skillId');
  return { skillIds: rows.map((row) => row.skillId), earnedPix: rows.reduce((sum, row) => sum + row.earnedPix, 0) };
};

const migratedRowsOf = (userId) => knex('migrated_user_knowledge_elements').where({ userId }).pluck('skillId');

const storedScoreOf = async (userId) =>
  (await knex('user_competence_scores').select('pix').where({ userId, competenceId: COMPETENCE_ID }).first()).pix;

describe('Integration | Knowledge states risks | R10 - knowledge of migrated users out of the knowledge elements table', function () {
  let migratedUserId;
  let otherUserId;

  beforeEach(async function () {
    buildTubeOfFourLevels();
    migratedUserId = buildUserWithLevels1To3();
    otherUserId = buildUserWithLevels1To3();
    await databaseBuilder.commit();
    await sharedUsecases.migrateUserToKnowledgeStates({ userId: migratedUserId });

    await answerLevel4Correctly(migratedUserId);
    await answerLevel4Correctly(otherUserId);
  });

  it('writes the answer of a migrated user out of the knowledge elements table', async function () {
    // then
    expect((await knowledgeElementsTableOf(otherUserId)).skillIds).to.deep.equal([1, 2, 3, 4].map(skillId));
    expect((await knowledgeElementsTableOf(migratedUserId)).skillIds).to.deep.equal([1, 2, 3].map(skillId));
    expect(await migratedRowsOf(migratedUserId)).to.deep.equal([skillId(4)]);
  });

  it('leaves no trace of the answer of a migrated user in the database once exported and purged', async function () {
    // when
    await exportToDataLakeThenPurge(migratedUserId);

    // then
    expect(await migratedRowsOf(migratedUserId)).to.be.empty;
    expect((await knowledgeElementsTableOf(migratedUserId)).skillIds).to.deep.equal([1, 2, 3].map(skillId));
  });

  it('gives a migrated user a score that the earned pix of their knowledge elements no longer add up to', async function () {
    // when
    const earnedPixOfMigratedUserRows =
      (await knowledgeElementsTableOf(migratedUserId)).earnedPix +
      (
        await knex('migrated_user_knowledge_elements')
          .where({ userId: migratedUserId })
          .sum('earnedPix as total')
          .first()
      ).total;

    // then
    expect((await knowledgeElementsTableOf(otherUserId)).earnedPix).to.equal(3 * FORMER_PIX_VALUE + CURRENT_PIX_VALUE);
    expect(earnedPixOfMigratedUserRows).to.equal(3 * FORMER_PIX_VALUE + CURRENT_PIX_VALUE);
    expect(await storedScoreOf(migratedUserId)).to.equal(4 * CURRENT_PIX_VALUE);
  });

  // Expected behaviour: fails as long as the risk exists, hence skipped.
  // eslint-disable-next-line mocha/no-pending-tests
  it.skip('[expected] keeps the answer of a migrated user where the answers of other users are read', async function () {
    // when
    await exportToDataLakeThenPurge(migratedUserId);

    // then
    expect((await knowledgeElementsTableOf(migratedUserId)).skillIds).to.deep.equal([1, 2, 3, 4].map(skillId));
  });
});
