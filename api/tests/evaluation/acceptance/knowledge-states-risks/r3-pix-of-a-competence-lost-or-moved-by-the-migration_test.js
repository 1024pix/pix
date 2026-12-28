/**
 * Risk R3 of the move to knowledge states: the pix of a competence lost or moved by the migration.
 *
 * A knowledge element keeps the competence of its skill at the time of the
 * answer. The migration stores the score of each competence from those
 * knowledge elements, but rebuilds the knowledge elements of a migrated user
 * from today's learning content, and scales their pix to the stored score of
 * today's competence of the skill. Two cases follow:
 *   - a skill deleted from the learning content gives no knowledge element, so
 *     the competence it scored for shows no pix;
 *   - a tube moved to another competence gives its knowledge elements to the
 *     new competence: the old one shows no pix, the new one shows them only
 *     when it had no stored score.
 *
 * Each test gives the same knowledge elements to two users, migrates one with
 * the real use case, and compares what the API shows them.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` test describes the expected behaviour: it fails as long as
 * the risk exists.
 */
import { expect } from "chai";

import { KnowledgeElement } from "../../../../src/shared/domain/models/KnowledgeElement.js";
import { sharedUsecases } from "../../../../src/shared/domain/usecases/index.js";
import { databaseBuilder } from "../../../tooling/databases.js";
import { getServer } from "../../../tooling/server/shared-server.js";
import { generateAuthenticatedUserRequestHeaders } from "../../../tooling/test-utils/http-server.js";

const { buildKnowledgeElement, buildUser, learningContent } =
  databaseBuilder.factory;

// Level 1 of a competence takes 8 pix; certification takes 5 competences at level 1.
const PIX_OF_LEVEL_ONE = 8;
const COMPETENCE_IDS = ["c1", "c2", "c3", "c4", "c5", "c6"];
const DELETED_SKILL_ID = "skill_deleted";
const SKILL_MOVED_TO_C4_ID = "skill_moved_to_c4";
const SKILL_MOVED_TO_C6_ID = "skill_moved_to_c6";

const skillOfLevelOne = ({ id, competenceId, tubeId }) => ({
  id,
  name: `@${tubeId}1`,
  status: "actif",
  competenceId,
  tubeId,
  level: 1,
  pixValue: PIX_OF_LEVEL_ONE,
});

// Today's learning content: one skill of level 1 per competence, and two
// tubes the content team moved: from c5 to c4, and from c5 to c6.
// The deleted skill is not in it.
const buildTodaysLearningContent = () =>
  learningContent.build({
    areas: [
      {
        id: "recArea",
        title_i18n: { fr: "Domaine" },
        color: "jaffa",
        code: "1",
        competenceIds: COMPETENCE_IDS,
      },
    ],
    competences: COMPETENCE_IDS.map((competenceId, index) => ({
      id: competenceId,
      areaId: "recArea",
      origin: "Pix",
      index: `1.${index + 1}`,
      name_i18n: { fr: `Compétence ${competenceId}` },
      description_i18n: { fr: "Une description" },
    })),
    skills: [
      ...COMPETENCE_IDS.map((competenceId) =>
        skillOfLevelOne({
          id: `skill_${competenceId}`,
          competenceId,
          tubeId: `tube_${competenceId}`,
        }),
      ),
      skillOfLevelOne({
        id: SKILL_MOVED_TO_C4_ID,
        competenceId: "c4",
        tubeId: "tube_moved_to_c4",
      }),
      skillOfLevelOne({
        id: SKILL_MOVED_TO_C6_ID,
        competenceId: "c6",
        tubeId: "tube_moved_to_c6",
      }),
    ],
  });

/** A validated knowledge element of level 1, with the competence its skill had at the time of the answer. */
const buildValidatedKnowledgeElement = (userId, { skillId, competenceId }) =>
  buildKnowledgeElement({
    userId,
    skillId,
    competenceId,
    status: KnowledgeElement.StatusType.VALIDATED,
    source: KnowledgeElement.SourceType.DIRECT,
    earnedPix: PIX_OF_LEVEL_ONE,
    createdAt: new Date("2024-01-10"),
  });

const levelOneOn = (competenceIds) =>
  competenceIds.map((competenceId) => ({
    skillId: `skill_${competenceId}`,
    competenceId,
  }));

describe("Acceptance | Knowledge states risks | R3 - pix of a competence lost or moved by the migration", function () {
  let server;

  const getJson = (userId, url) =>
    server.inject({
      method: "GET",
      url,
      headers: generateAuthenticatedUserRequestHeaders({ userId }),
    });

  /** What the user sees: the pix of each competence on the profile, the total, and the certification eligibility. */
  const whatTheUserSees = async (userId) => {
    const profile = await getJson(userId, `/api/users/${userId}/profile`);
    const eligibility = await getJson(
      userId,
      `/api/users/${userId}/is-certifiable`,
    );
    const earnedPixByCompetenceId = Object.fromEntries(
      profile.result.included
        .filter(({ type }) => type === "scorecards")
        .map(({ attributes }) => [
          attributes["competence-id"],
          attributes["earned-pix"],
        ]),
    );

    return {
      pixScore: profile.result.data.attributes["pix-score"],
      earnedPixByCompetenceId,
      isCertifiable: eligibility.result.data.attributes["is-certifiable"],
    };
  };

  /** Two users with the same knowledge elements; the first one is migrated with the real use case. */
  const buildMigratedAndOtherUser = async (knowledgeElements) => {
    const migratedUserId = buildUser().id;
    const otherUserId = buildUser().id;
    knowledgeElements.forEach((knowledgeElement) => {
      buildValidatedKnowledgeElement(migratedUserId, knowledgeElement);
      buildValidatedKnowledgeElement(otherUserId, knowledgeElement);
    });
    await databaseBuilder.commit();
    const report = await sharedUsecases.migrateUserToKnowledgeStates({
      userId: migratedUserId,
    });

    return { migratedUserId, otherUserId, report };
  };

  beforeEach(async function () {
    server = await getServer();
    buildTodaysLearningContent();
  });

  context(
    "when the pix of a competence were earned on a skill deleted from the learning content",
    function () {
      // Level 1 on c1 to c4, and on c5 through the deleted skill: 5 competences at level 1.
      const knowledgeElements = [
        ...levelOneOn(["c1", "c2", "c3", "c4"]),
        { skillId: DELETED_SKILL_ID, competenceId: "c5" },
      ];

      it("shows the competence at 0 pix and makes the user no longer certifiable", async function () {
        // given
        const { migratedUserId, otherUserId, report } =
          await buildMigratedAndOtherUser(knowledgeElements);

        // when
        const migratedUserSees = await whatTheUserSees(migratedUserId);
        const otherUserSees = await whatTheUserSees(otherUserId);

        // then
        expect(report.unknownSkillIds).to.deep.equal([DELETED_SKILL_ID]);
        expect(otherUserSees).to.deep.include({
          pixScore: 40,
          isCertifiable: true,
        });
        expect(otherUserSees.earnedPixByCompetenceId.c5).to.equal(8);
        expect(migratedUserSees).to.deep.include({
          pixScore: 32,
          isCertifiable: false,
        });
        expect(migratedUserSees.earnedPixByCompetenceId.c5).to.equal(0);
      });

      // Expected behaviour: fails as long as the risk exists, hence skipped.
      // eslint-disable-next-line mocha/no-pending-tests
      it.skip("[expected] shows the migrated user what they saw before the migration", async function () {
        // given
        const { migratedUserId, otherUserId } =
          await buildMigratedAndOtherUser(knowledgeElements);

        // when / then
        expect(await whatTheUserSees(migratedUserId)).to.deep.equal(
          await whatTheUserSees(otherUserId),
        );
      });
    },
  );

  context(
    "when a tube was moved to a competence where the user already has pix",
    function () {
      // Level 1 on c1 to c4, and on c5 through a tube now in c4: 5 competences at level 1.
      const knowledgeElements = [
        ...levelOneOn(["c1", "c2", "c3", "c4"]),
        { skillId: SKILL_MOVED_TO_C4_ID, competenceId: "c5" },
      ];

      it("loses the pix of the tube: the old competence shows 0, the new one keeps its own score", async function () {
        // given
        const { migratedUserId, otherUserId, report } =
          await buildMigratedAndOtherUser(knowledgeElements);

        // when
        const migratedUserSees = await whatTheUserSees(migratedUserId);
        const otherUserSees = await whatTheUserSees(otherUserId);

        // then
        expect(report.unknownSkillIds).to.be.empty;
        expect(otherUserSees).to.deep.include({
          pixScore: 40,
          isCertifiable: true,
        });
        expect(otherUserSees.earnedPixByCompetenceId).to.deep.include({
          c4: 8,
          c5: 8,
        });
        expect(migratedUserSees).to.deep.include({
          pixScore: 32,
          isCertifiable: false,
        });
        expect(migratedUserSees.earnedPixByCompetenceId).to.deep.include({
          c4: 8,
          c5: 0,
        });
      });
    },
  );

  context(
    "when a tube was moved to a competence where the user has no pix",
    function () {
      // Level 1 on c1 to c4, and on c5 through a tube now in c6.
      const knowledgeElements = [
        ...levelOneOn(["c1", "c2", "c3", "c4"]),
        { skillId: SKILL_MOVED_TO_C6_ID, competenceId: "c5" },
      ];

      it("moves the pix of the tube to the new competence, the total unchanged", async function () {
        // given
        const { migratedUserId, otherUserId } =
          await buildMigratedAndOtherUser(knowledgeElements);

        // when
        const migratedUserSees = await whatTheUserSees(migratedUserId);
        const otherUserSees = await whatTheUserSees(otherUserId);

        // then
        expect(otherUserSees).to.deep.include({
          pixScore: 40,
          isCertifiable: true,
        });
        expect(otherUserSees.earnedPixByCompetenceId).to.deep.include({
          c5: 8,
          c6: 0,
        });
        expect(migratedUserSees).to.deep.include({
          pixScore: 40,
          isCertifiable: true,
        });
        expect(migratedUserSees.earnedPixByCompetenceId).to.deep.include({
          c5: 0,
          c6: 8,
        });
      });
    },
  );
});
