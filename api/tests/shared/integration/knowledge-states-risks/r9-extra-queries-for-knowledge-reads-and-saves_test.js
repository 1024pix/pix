/**
 * Risk R9 of the move to knowledge states: slowness of answers, results and
 * campaign exports.
 *
 * The computation from knowledge states is cheap (0.1 to 0.3 ms per user). What
 * remains is the cost of the database reads: every read and save of knowledge
 * elements first checks whether the user is migrated, for every user, and a
 * migrated user then reads their knowledge states and their scores.
 *
 * These tests count the SQL queries of each operation, for a migrated user and
 * for another user with the same knowledge elements. A count is stable, where
 * a duration depends on the machine.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` test describes the expected behaviour: it fails as long as
 * the risk exists.
 */
import { expect } from 'chai';

import { KnowledgeElement } from '../../../../src/shared/domain/models/KnowledgeElement.js';
import { sharedUsecases } from '../../../../src/shared/domain/usecases/index.js';
import * as knowledgeElementRepository from '../../../../src/shared/infrastructure/repositories/knowledge-element-repository.js';
import * as skillRepository from '../../../../src/shared/infrastructure/repositories/skill-repository.js';
import { databaseBuilder, knex } from '../../../tooling/databases.js';

const { factory } = databaseBuilder;

const COMPETENCE_ID = 'recCompetence';
const TUBE_ID = 'tube_web';
const LEVELS = [1, 2, 3, 4];
const NUMBER_OF_PARTICIPANTS = 50;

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
      pixValue: 2,
    }),
  );

/** A user who validated levels 1 and 2. */
const buildUserWithLevels1And2 = () => {
  const userId = factory.buildUser().id;
  [1, 2].forEach((level) =>
    factory.buildKnowledgeElement({
      userId,
      skillId: skillId(level),
      competenceId: COMPETENCE_ID,
      status: KnowledgeElement.StatusType.VALIDATED,
      source: level === 2 ? KnowledgeElement.SourceType.DIRECT : KnowledgeElement.SourceType.INFERRED,
      earnedPix: 2,
      createdAt: new Date('2024-01-10'),
    }),
  );
  return userId;
};

/** The knowledge elements of a good answer on level 3. */
const goodAnswerOnLevel3 = (userId) => [
  new KnowledgeElement({
    userId,
    skillId: skillId(3),
    competenceId: COMPETENCE_ID,
    status: KnowledgeElement.StatusType.VALIDATED,
    source: KnowledgeElement.SourceType.DIRECT,
    earnedPix: 2,
  }),
];

/** A short name for a SQL query: what it does, and on which table. */
const describeQuery = (sql) => {
  const query = sql.replace(/\/\*.*?\*\/\s*/, '');
  if (query.startsWith('BEGIN') || query.startsWith('COMMIT')) return query.replace(';', '');
  if (query.includes('pg_advisory_xact_lock')) return 'lock user';
  const [, table] = query.match(/(?:from|into) "([^"]+)"/) ?? [];
  return table ? `${query.split(' ')[0]} ${table}` : query;
};

/** Runs the operation, and gives the SQL queries it sent, by their short name. */
const queriesOf = async (operation) => {
  const queries = [];
  const recordQuery = ({ sql }) => queries.push(describeQuery(sql));
  knex.on('query', recordQuery);
  try {
    await operation();
  } finally {
    knex.removeListener('query', recordQuery);
  }
  return queries;
};

describe('Integration | Knowledge states risks | R9 - extra queries for knowledge reads and saves', function () {
  let migratedUserId;
  let otherUserId;

  beforeEach(async function () {
    buildTubeOfFourLevels();
    migratedUserId = buildUserWithLevels1And2();
    otherUserId = buildUserWithLevels1And2();
    await databaseBuilder.commit();
    await sharedUsecases.migrateUserToKnowledgeStates({ userId: migratedUserId });
    // The skill list is kept in memory: read once, as any running process has.
    await skillRepository.list();
  });

  it('checks whether the user is migrated on every read, and reads the knowledge states and scores of a migrated user', async function () {
    // when
    const queriesOfMigratedUser = await queriesOf(() =>
      knowledgeElementRepository.findUniqByUserId({ userId: migratedUserId }),
    );
    const queriesOfOtherUser = await queriesOf(() =>
      knowledgeElementRepository.findUniqByUserId({ userId: otherUserId }),
    );

    // then
    expect(queriesOfOtherUser).to.deep.equal(['select knowledge_state_migrations', 'select knowledge-elements']);
    expect(queriesOfMigratedUser).to.deep.equal([
      'select knowledge_state_migrations',
      'select knowledge_states',
      'select user_competence_scores',
    ]);
  });

  it('doubles the queries of an answer for a migrated user, and locks the user twice', async function () {
    // when
    const queriesOfMigratedUser = await queriesOf(() =>
      knowledgeElementRepository.batchSave({ knowledgeElements: goodAnswerOnLevel3(migratedUserId) }),
    );
    const queriesOfOtherUser = await queriesOf(() =>
      knowledgeElementRepository.batchSave({ knowledgeElements: goodAnswerOnLevel3(otherUserId) }),
    );

    // then
    expect(queriesOfOtherUser).to.deep.equal([
      'BEGIN',
      'lock user',
      'select knowledge_state_migrations',
      'insert knowledge-elements',
      'COMMIT',
    ]);
    expect(queriesOfMigratedUser).to.deep.equal([
      'BEGIN',
      'lock user',
      'select knowledge_state_migrations',
      'lock user',
      'select knowledge_states',
      'select user_competence_scores',
      'insert knowledge_states',
      'insert user_competence_scores',
      'insert migrated_user_knowledge_elements',
      'COMMIT',
    ]);
  });

  it('reads many users in a number of queries that does not grow with the number of users', async function () {
    // given
    const migratedUserIds = [migratedUserId];
    const otherUserIds = [otherUserId];
    for (let index = 1; index < NUMBER_OF_PARTICIPANTS; index++) {
      migratedUserIds.push(buildUserWithLevels1And2());
      otherUserIds.push(buildUserWithLevels1And2());
    }
    await databaseBuilder.commit();
    for (const userId of migratedUserIds.slice(1)) {
      await sharedUsecases.migrateUserToKnowledgeStates({ userId });
    }

    // when
    const queriesOfMigratedUsers = await queriesOf(() =>
      knowledgeElementRepository.findUniqByUserIds({ userIds: migratedUserIds }),
    );
    const queriesOfOtherUsers = await queriesOf(() =>
      knowledgeElementRepository.findUniqByUserIds({ userIds: otherUserIds }),
    );

    // then
    expect(queriesOfOtherUsers).to.deep.equal(['select knowledge_state_migrations', 'select knowledge-elements']);
    expect(queriesOfMigratedUsers).to.deep.equal([
      'select knowledge_state_migrations',
      'select knowledge_states',
      'select user_competence_scores',
    ]);
  });

  // Expected behaviour: fails as long as the risk exists, hence skipped.
  // eslint-disable-next-line mocha/no-pending-tests
  it.skip('[expected] locks a migrated user once per answer', async function () {
    // when
    const queriesOfMigratedUser = await queriesOf(() =>
      knowledgeElementRepository.batchSave({ knowledgeElements: goodAnswerOnLevel3(migratedUserId) }),
    );

    // then
    expect(queriesOfMigratedUser.filter((query) => query === 'lock user')).to.have.lengthOf(1);
  });

  // Expected behaviour: fails as long as the risk exists, hence skipped.
  // eslint-disable-next-line mocha/no-pending-tests
  it.skip('[expected] reads the knowledge of a migrated user in as many queries as that of another user', async function () {
    // when
    const queriesOfMigratedUser = await queriesOf(() =>
      knowledgeElementRepository.findUniqByUserId({ userId: migratedUserId }),
    );
    const queriesOfOtherUser = await queriesOf(() =>
      knowledgeElementRepository.findUniqByUserId({ userId: otherUserId }),
    );

    // then
    expect(queriesOfMigratedUser).to.have.lengthOf(queriesOfOtherUser.length);
  });
});
