/**
 * Risk R2 of the move to knowledge states: an answer that cannot be saved.
 *
 * Saving the answer of a migrated user checks its skills against
 * `skillRepository.list()`. That list is kept in the memory of each process,
 * whatever the learning content implementation, and is only renewed when the
 * process receives the `clear` message published after a release or a patch.
 * A process that missed the message keeps a list without the new skills,
 * while the rest of the learning content, read from Redis or Postgres, has them.
 *
 * These tests put a process in that state: the list is read, a skill and its
 * challenge are released and the shared cache is cleared, but the list is not.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` test describes the expected behaviour: it fails as long as
 * the risk exists.
 */
import { expect } from "chai";

import { Assessment } from "../../../../src/shared/domain/models/Assessment.js";
import { KnowledgeElement } from "../../../../src/shared/domain/models/KnowledgeElement.js";
import { learningContentCache } from "../../../../src/shared/infrastructure/caches/learning-content-redis-cache.js";
import * as skillRepository from "../../../../src/shared/infrastructure/repositories/skill-repository.js";
import { databaseBuilder, knex } from "../../../tooling/databases.js";
import { getServer } from "../../../tooling/server/shared-server.js";
import { generateAuthenticatedUserRequestHeaders } from "../../../tooling/test-utils/http-server.js";

const {
  buildAssessment,
  buildCompetenceEvaluation,
  buildKnowledgeElement,
  buildKnowledgeState,
  buildKnowledgeStateMigration,
  buildUser,
  buildUserCompetenceScore,
  learningContent,
} = databaseBuilder.factory;

const COMPETENCE_ID = "recCompetence";
const TUBE_ID = "tube_web";
const NEW_SKILL_ID = "skill_web_3";
const NEW_CHALLENGE_ID = "challenge_web_3";

const skillOfLevel = (level) => ({
  id: `skill_web_${level}`,
  name: `@web${level}`,
  status: "actif",
  competenceId: COMPETENCE_ID,
  tubeId: TUBE_ID,
  level,
  pixValue: 2,
});

// The content before the release: levels 1, 2 and 4 of the tube.
const buildContentBeforeRelease = () =>
  learningContent.build({
    areas: [
      {
        id: "recArea",
        title_i18n: { fr: "Domaine" },
        color: "jaffa",
        code: "1",
        competenceIds: [COMPETENCE_ID],
      },
    ],
    competences: [
      {
        id: COMPETENCE_ID,
        areaId: "recArea",
        origin: "Pix",
        index: "1.1",
        name_i18n: { fr: "Nom de la compétence" },
        description_i18n: { fr: "Une description" },
      },
    ],
    skills: [1, 2, 4].map(skillOfLevel),
  });

// The release: a new skill on level 3, with its challenge.
const releaseNewSkill = async () => {
  learningContent.build({
    skills: [skillOfLevel(3)],
    challenges: [
      {
        id: NEW_CHALLENGE_ID,
        competenceId: COMPETENCE_ID,
        skillId: NEW_SKILL_ID,
        status: "validé",
        solution: "correct",
        proposals: "${a}",
        locales: ["fr-fr"],
        type: "QROC",
      },
    ],
  });
  await databaseBuilder.commit();
  // What a release clears for every process at once: the shared cache of the learning content.
  await learningContentCache.clear();
  // Not done, as in a process that missed the message: skillRepository.clearCache().
};

// A user who validated level 1 in an earlier assessment, and answers a new competence evaluation.
const buildAssessedUser = () => {
  const userId = buildUser().id;
  const earlierAssessmentId = buildAssessment({ userId }).id;
  buildKnowledgeElement({
    userId,
    assessmentId: earlierAssessmentId,
    skillId: "skill_web_1",
    competenceId: COMPETENCE_ID,
    status: KnowledgeElement.StatusType.VALIDATED,
    source: KnowledgeElement.SourceType.DIRECT,
    earnedPix: 2,
    createdAt: new Date("2020-01-01"),
  });
  const assessmentId = buildAssessment({
    userId,
    competenceId: COMPETENCE_ID,
    type: Assessment.types.COMPETENCE_EVALUATION,
    state: Assessment.states.STARTED,
  }).id;
  buildCompetenceEvaluation({
    userId,
    assessmentId,
    competenceId: COMPETENCE_ID,
  });

  return { userId, assessmentId };
};

// What the migration of the user writes: their level 1, the pix it earned, and the migration row.
const buildMigratedUser = () => {
  const user = buildAssessedUser();
  buildKnowledgeState({
    userId: user.userId,
    tubeId: TUBE_ID,
    floor: 1,
    directLevels: [1],
  });
  buildUserCompetenceScore({
    userId: user.userId,
    competenceId: COMPETENCE_ID,
    pix: 2,
  });
  buildKnowledgeStateMigration({ userId: user.userId });
  return user;
};

const knowledgeStatesOf = (userId) =>
  knex("knowledge_states")
    .select("tubeId", "floor", "ceiling")
    .where({ userId })
    .orderBy("tubeId");

describe("Acceptance | Knowledge states risks | R2 - answer on a skill missing from the cached skill list", function () {
  let server;
  let migratedUser;
  let otherUser;

  const answerNewChallenge = ({ userId, assessmentId }) =>
    server.inject({
      method: "POST",
      url: "/api/answers",
      headers: generateAuthenticatedUserRequestHeaders({ userId }),
      payload: {
        data: {
          type: "answers",
          attributes: { value: "correct" },
          relationships: {
            assessment: { data: { type: "assessments", id: assessmentId } },
            challenge: { data: { type: "challenges", id: NEW_CHALLENGE_ID } },
          },
        },
      },
    });

  beforeEach(async function () {
    server = await getServer();
    buildContentBeforeRelease();
    migratedUser = buildMigratedUser();
    otherUser = buildAssessedUser();
    await databaseBuilder.commit();

    // The process reads the skill list before the release, as on any answer of a migrated user.
    await skillRepository.list();
    await releaseNewSkill();
  });

  it("serves the new skill everywhere but in the cached skill list", async function () {
    // when
    const releasedSkill = await skillRepository.get(NEW_SKILL_ID);
    const listedSkillIds = (await skillRepository.list()).map(({ id }) => id);

    // then
    expect(releasedSkill.id).to.equal(NEW_SKILL_ID);
    expect(listedSkillIds).not.to.include(NEW_SKILL_ID);
  });

  it("rejects the answer of a migrated user on the new skill, again and again, while another user answers it", async function () {
    // when
    const firstResponse = await answerNewChallenge(migratedUser);
    const secondResponse = await answerNewChallenge(migratedUser);
    const otherUserResponse = await answerNewChallenge(otherUser);

    // then
    expect(firstResponse.statusCode).to.equal(500);
    expect(secondResponse.statusCode).to.equal(500);
    expect(
      await knex("answers").where({ assessmentId: migratedUser.assessmentId }),
    ).to.be.empty;
    expect(await knowledgeStatesOf(migratedUser.userId)).to.deep.equal([
      { tubeId: TUBE_ID, floor: 1, ceiling: null },
    ]);

    expect(otherUserResponse.statusCode).to.equal(201);
    expect(
      await knex("answers").where({ assessmentId: otherUser.assessmentId }),
    ).to.have.lengthOf(1);
  });

  it("saves the answer of a migrated user once the process renews its skill list", async function () {
    // given
    skillRepository.clearCache();

    // when
    const response = await answerNewChallenge(migratedUser);

    // then
    expect(response.statusCode).to.equal(201);
    expect(await knowledgeStatesOf(migratedUser.userId)).to.deep.equal([
      { tubeId: TUBE_ID, floor: 3, ceiling: null },
    ]);
  });

  // Expected behaviour: fails as long as the risk exists, hence skipped.
  // eslint-disable-next-line mocha/no-pending-tests
  it.skip("[expected] saves the answer of a migrated user on the new skill", async function () {
    // when
    const response = await answerNewChallenge(migratedUser);

    // then
    expect(response.statusCode).to.equal(201);
    expect(await knowledgeStatesOf(migratedUser.userId)).to.deep.equal([
      { tubeId: TUBE_ID, floor: 3, ceiling: null },
    ]);
  });
});
