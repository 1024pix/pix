/**
 * Risk R1 of the move to knowledge states: rolling a migrated user back.
 *
 * No tool rolls a user back: it means removing the user from
 * `knowledge_state_migrations` by hand, so that their knowledge is read again
 * from `knowledge-elements`. These tests do that, and show what the user gets.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` tests describe the expected behaviour: they fail as long as
 * the risk exists.
 */
import { expect } from "chai";
import sinon from "sinon";

import { purgeExportedMigratedUserKnowledgeElements } from "../../../../src/db-history/domain/usecases/purge-exported-migrated-user-knowledge-elements.ts";
import { KnowledgeElement } from "../../../../src/shared/domain/models/KnowledgeElement.js";
import { sharedUsecases } from "../../../../src/shared/domain/usecases/index.js";
import * as knowledgeElementRepository from "../../../../src/shared/infrastructure/repositories/knowledge-element-repository.js";
import * as migratedUserKnowledgeElementRepository from "../../../../src/shared/infrastructure/repositories/migrated-user-knowledge-element-repository.ts";
import { databaseBuilder, knex } from "../../../tooling/databases.js";

const { buildKnowledgeElement, buildUser, learningContent } =
  databaseBuilder.factory;

const COMPETENCE_ID = "competence_1";
const TUBE_ID = "tube_web";
const RETENTION_DAYS = 7;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const silentLogger = { info: sinon.stub() };

const skillIdOfLevel = (level) => `skill_web_${level}`;

const buildWebTube = () =>
  [1, 2, 3, 4].forEach((level) =>
    learningContent.buildSkill({
      id: skillIdOfLevel(level),
      name: `@web${level}`,
      status: "actif",
      tubeId: TUBE_ID,
      competenceId: COMPETENCE_ID,
      level,
      pixValue: level,
    }),
  );

const knowledgeElementOfLevel = ({
  userId,
  level,
  source = KnowledgeElement.SourceType.DIRECT,
}) =>
  new KnowledgeElement({
    userId,
    skillId: skillIdOfLevel(level),
    competenceId: COMPETENCE_ID,
    status: KnowledgeElement.StatusType.VALIDATED,
    source,
    earnedPix: level,
    answerId: null,
    assessmentId: null,
  });

const migrate = (userId) =>
  sharedUsecases.migrateUserToKnowledgeStates({ userId });

/** What a correct answer on level 3 saves, through the repository every answer goes through. */
const answerLevel3Correctly = (userId) =>
  knowledgeElementRepository.batchSave({
    knowledgeElements: [knowledgeElementOfLevel({ userId, level: 3 })],
  });

/** The data lake export dates its rows; the purge job then deletes them after the retention period. */
const exportToDataLakeThenPurge = async (userId) => {
  const exportedLongAgo = new Date(
    Date.now() - (RETENTION_DAYS + 1) * DAY_IN_MILLISECONDS,
  );
  await knex("migrated_user_knowledge_elements")
    .where({ userId })
    .update({ savedAt: exportedLongAgo });
  await purgeExportedMigratedUserKnowledgeElements({
    retentionDays: RETENTION_DAYS,
    batchSize: 100,
    migratedUserKnowledgeElementRepository,
    logger: silentLogger,
  });
};

/** The only way to roll a user back today: remove them from the migration table by hand. */
const rollBack = (userId) =>
  knex("knowledge_state_migrations").where({ userId }).delete();

const readKnowledge = async (userId) => {
  const knowledgeElements = await knowledgeElementRepository.findUniqByUserId({
    userId,
  });
  return {
    validatedSkillIds: knowledgeElements
      .filter(({ status }) => status === KnowledgeElement.StatusType.VALIDATED)
      .map(({ skillId }) => skillId)
      .toSorted(),
    pix: knowledgeElements.reduce((pix, { earnedPix }) => pix + earnedPix, 0),
  };
};

describe("Integration | Shared | Knowledge states risks | R1 - rollback of a migrated user", function () {
  let userId;

  // Before the migration, the user validated level 2 of the tube, and level 1 by inference: 1 + 2 = 3 pix.
  beforeEach(async function () {
    buildWebTube();
    userId = buildUser().id;
    buildKnowledgeElement({
      ...knowledgeElementOfLevel({ userId, level: 2 }),
      createdAt: new Date("2026-01-10"),
    });
    buildKnowledgeElement({
      ...knowledgeElementOfLevel({
        userId,
        level: 1,
        source: KnowledgeElement.SourceType.INFERRED,
      }),
      createdAt: new Date("2026-01-10"),
    });
    await databaseBuilder.commit();
  });

  afterEach(async function () {
    await knex("migrated_user_knowledge_elements").where({ userId }).delete();
  });

  context(
    "when a user who progressed after the migration is rolled back",
    function () {
      beforeEach(async function () {
        await migrate(userId);
        await answerLevel3Correctly(userId);
        await exportToDataLakeThenPurge(userId);
      });

      it("loses the progress made since the migration, which the database no longer holds", async function () {
        // given
        const knowledgeBeforeRollback = await readKnowledge(userId);

        // when
        await rollBack(userId);

        // then
        expect(knowledgeBeforeRollback).to.deep.equal({
          validatedSkillIds: [
            skillIdOfLevel(1),
            skillIdOfLevel(2),
            skillIdOfLevel(3),
          ],
          pix: 6,
        });
        expect(await knex("migrated_user_knowledge_elements").where({ userId }))
          .to.be.empty;
        expect(await readKnowledge(userId)).to.deep.equal({
          validatedSkillIds: [skillIdOfLevel(1), skillIdOfLevel(2)],
          pix: 3,
        });
      });

      // Expected behaviour: fails as long as the risk exists, hence skipped.
      // eslint-disable-next-line mocha/no-pending-tests
      it.skip("[expected] keeps the progress made since the migration", async function () {
        // when
        await rollBack(userId);

        // then
        expect(await readKnowledge(userId)).to.deep.equal({
          validatedSkillIds: [
            skillIdOfLevel(1),
            skillIdOfLevel(2),
            skillIdOfLevel(3),
          ],
          pix: 6,
        });
      });
    },
  );

  context(
    "when a rolled back user resets their competence, then is migrated again",
    function () {
      beforeEach(async function () {
        await migrate(userId);
        await answerLevel3Correctly(userId);
        await rollBack(userId);

        // Back on knowledge elements, the user resets the competence: every knowledge element gets a reset.
        const knowledgeElements =
          await knowledgeElementRepository.findUniqByUserId({ userId });
        await knowledgeElementRepository.batchSave({
          knowledgeElements: knowledgeElements.map(KnowledgeElement.reset),
        });
      });

      it("gets back the knowledge states and score of the first migration, which the second one does not clear", async function () {
        // given
        expect(await readKnowledge(userId)).to.deep.equal({
          validatedSkillIds: [],
          pix: 0,
        });

        // when
        const report = await migrate(userId);

        // then
        expect(report.knowledgeStateCount).to.equal(0);
        expect(
          await knex("knowledge_states")
            .select("tubeId", "floor")
            .where({ userId }),
        ).to.deep.equal([{ tubeId: TUBE_ID, floor: 3 }]);
        expect(
          await knex("user_competence_scores")
            .select("competenceId", "pix")
            .where({ userId }),
        ).to.deep.equal([{ competenceId: COMPETENCE_ID, pix: 6 }]);
        expect(await readKnowledge(userId)).to.deep.equal({
          validatedSkillIds: [
            skillIdOfLevel(1),
            skillIdOfLevel(2),
            skillIdOfLevel(3),
          ],
          pix: 6,
        });
      });

      // Expected behaviour: fails as long as the risk exists, hence skipped.
      // eslint-disable-next-line mocha/no-pending-tests
      it.skip("[expected] is migrated with the knowledge they have now: nothing after the reset", async function () {
        // when
        await migrate(userId);

        // then
        expect(await readKnowledge(userId)).to.deep.equal({
          validatedSkillIds: [],
          pix: 0,
        });
      });
    },
  );
});
