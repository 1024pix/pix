/**
 * Risk R4 of the move to knowledge states: a v2 certification rescored with a truncated profile.
 *
 * Scoring a v2 certification reads the profile of the candidate at the date of
 * their reconciliation (`limitDate`), and keeps the competences certifiable at
 * that date. A knowledge state keeps no history: read at a past date, a tube
 * that moved since is left out whole (`knowledge-element-from-knowledge-states-repository.ts`).
 * A migrated candidate who practised a tube after their certification loses
 * its competence when the certification is rescored, here from Pix Admin.
 *
 * Two candidates with the same knowledge elements pass the same certification;
 * only the first one is migrated. A control test rescores them as they are; the
 * others let both practise the same tube after the certification first.
 *
 * The `it` test passes: it states today's behaviour, which is the risk.
 * The `it.skip` test describes the expected behaviour: it fails as long as
 * the risk exists.
 */
import { expect } from "chai";

import { AlgorithmEngineVersion } from "../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js";
import { AnswerStatus } from "../../../../../src/shared/domain/models/AnswerStatus.js";
import { Assessment } from "../../../../../src/shared/domain/models/Assessment.js";
import { KnowledgeElement } from "../../../../../src/shared/domain/models/KnowledgeElement.js";
import { sharedUsecases } from "../../../../../src/shared/domain/usecases/index.js";
import * as knowledgeElementRepository from "../../../../../src/shared/infrastructure/repositories/knowledge-element-repository.js";
import { databaseBuilder, knex } from "../../../../tooling/databases.js";
import { getServer } from "../../../../tooling/server/shared-server.js";
import { generateAuthenticatedUserRequestHeaders } from "../../../../tooling/test-utils/http-server.js";

const { factory } = databaseBuilder;

const COMPETENCE_IDS = ["c1", "c2"];
const PIX_OF_LEVEL_ONE = 8;
const CHALLENGES_PER_COMPETENCE = 3;
const BEFORE_CERTIFICATION = new Date("2019-06-01");
const RECONCILED_AT = new Date("2020-01-01T10:00:00Z");

const skillId = (competenceId, level) => `skill_${competenceId}_${level}`;
const challengeId = (competenceId, index) =>
  `challenge_${competenceId}_${index}`;
const challengeIndexes = Array.from(
  { length: CHALLENGES_PER_COMPETENCE },
  (_, index) => index,
);

// Each competence has one tube with levels 1 and 2, and three challenges on level 1.
const buildLearningContent = () =>
  factory.learningContent.build({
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
    tubes: COMPETENCE_IDS.map((competenceId) => ({
      id: `tube_${competenceId}`,
      competenceId,
    })),
    skills: COMPETENCE_IDS.flatMap((competenceId) =>
      [1, 2].map((level) => ({
        id: skillId(competenceId, level),
        name: `@${competenceId}${level}`,
        status: "actif",
        competenceId,
        tubeId: `tube_${competenceId}`,
        level,
        pixValue: PIX_OF_LEVEL_ONE,
      })),
    ),
    challenges: COMPETENCE_IDS.flatMap((competenceId) =>
      challengeIndexes.map((index) => ({
        id: challengeId(competenceId, index),
        competenceId,
        skillId: skillId(competenceId, 1),
        status: "validé",
        locales: ["fr-fr"],
      })),
    ),
  });

/** Level 1 of both competences, validated before the certification: 8 pix each. */
const buildKnowledgeBeforeCertification = (userId) =>
  COMPETENCE_IDS.forEach((competenceId) =>
    factory.buildKnowledgeElement({
      userId,
      skillId: skillId(competenceId, 1),
      competenceId,
      status: KnowledgeElement.StatusType.VALIDATED,
      source: KnowledgeElement.SourceType.DIRECT,
      earnedPix: PIX_OF_LEVEL_ONE,
      createdAt: BEFORE_CERTIFICATION,
    }),
  );

/** A v2 certification on both competences, every challenge answered correctly, in a finalized session. */
const buildV2Certification = ({ userId, sessionId }) => {
  const candidateId = factory.buildCertificationCandidate({
    sessionId,
    userId,
    reconciledAt: RECONCILED_AT,
  }).id;
  const certificationCourseId = factory.buildCertificationCourse({
    sessionId,
    userId,
    candidateId,
    version: AlgorithmEngineVersion.V2,
    createdAt: RECONCILED_AT,
  }).id;
  const assessmentId = factory.buildAssessment({
    certificationCourseId,
    userId,
    type: Assessment.types.CERTIFICATION,
    state: Assessment.states.COMPLETED,
  }).id;
  COMPETENCE_IDS.forEach((competenceId) =>
    challengeIndexes.forEach((index) => {
      factory.buildCertificationChallenge({
        courseId: certificationCourseId,
        challengeId: challengeId(competenceId, index),
        competenceId,
        associatedSkillName: `@${competenceId}1`,
        associatedSkillId: skillId(competenceId, 1),
        isNeutralized: false,
      });
      factory.buildAnswer({
        assessmentId,
        challengeId: challengeId(competenceId, index),
        result: AnswerStatus.OK.status,
      });
    }),
  );
  const assessmentResultId = factory.buildAssessmentResult({
    assessmentId,
    pixScore: 2 * PIX_OF_LEVEL_ONE,
    status: "validated",
  }).id;
  factory.buildCertificationCourseLastAssessmentResult({
    certificationCourseId,
    lastAssessmentResultId: assessmentResultId,
  });

  return certificationCourseId;
};

/** After the certification, the candidate validates level 2 of c1, through the repository every answer goes through. */
const practiseCompetenceC1 = (userId) =>
  knowledgeElementRepository.batchSave({
    knowledgeElements: [
      new KnowledgeElement({
        userId,
        skillId: skillId("c1", 2),
        competenceId: "c1",
        status: KnowledgeElement.StatusType.VALIDATED,
        source: KnowledgeElement.SourceType.DIRECT,
        earnedPix: PIX_OF_LEVEL_ONE,
        answerId: null,
        assessmentId: null,
      }),
    ],
  });

describe("Acceptance | Knowledge states risks | R4 - v2 certification rescored with a truncated profile", function () {
  let server;
  let juryId;
  let migratedCandidate;
  let otherCandidate;

  const rescore = (certificationCourseId) =>
    server.inject({
      method: "POST",
      url: `/api/admin/certifications/${certificationCourseId}/rescore`,
      headers: generateAuthenticatedUserRequestHeaders({ userId: juryId }),
    });

  /** The result of the latest scoring: its pix score and the competences it certifies. */
  const latestResultOf = async (certificationCourseId) => {
    const { lastAssessmentResultId } = await knex(
      "certification-courses-last-assessment-results",
    )
      .where({ certificationCourseId })
      .first();
    const { pixScore } = await knex("assessment-results")
      .where({ id: lastAssessmentResultId })
      .first();
    const certifiedCompetenceIds = await knex("competence-marks")
      .where({ assessmentResultId: lastAssessmentResultId })
      .orderBy("competenceId")
      .pluck("competenceId");

    return { pixScore, certifiedCompetenceIds };
  };

  beforeEach(async function () {
    server = await getServer();
    juryId = factory.buildUser.withRole({ role: "SUPER_ADMIN" }).id;
    buildLearningContent();
    const sessionId = factory.buildSession({
      version: AlgorithmEngineVersion.V2,
      finalizedAt: new Date("2020-01-02"),
      publishedAt: null,
    }).id;

    migratedCandidate = { userId: factory.buildUser().id };
    otherCandidate = { userId: factory.buildUser().id };
    [migratedCandidate, otherCandidate].forEach((candidate) => {
      buildKnowledgeBeforeCertification(candidate.userId);
      candidate.certificationCourseId = buildV2Certification({
        userId: candidate.userId,
        sessionId,
      });
    });
    await databaseBuilder.commit();

    await sharedUsecases.migrateUserToKnowledgeStates({
      userId: migratedCandidate.userId,
    });
  });

  it("rescores the certification of a migrated candidate who did not practise since as that of another candidate", async function () {
    // when
    await rescore(migratedCandidate.certificationCourseId);
    await rescore(otherCandidate.certificationCourseId);

    // then
    expect(
      await latestResultOf(migratedCandidate.certificationCourseId),
    ).to.deep.equal({
      pixScore: 16,
      certifiedCompetenceIds: ["c1", "c2"],
    });
    expect(
      await latestResultOf(otherCandidate.certificationCourseId),
    ).to.deep.equal({
      pixScore: 16,
      certifiedCompetenceIds: ["c1", "c2"],
    });
  });

  it("drops from the certification of a migrated candidate the competence they practised since", async function () {
    // given
    await practiseCompetenceC1(migratedCandidate.userId);
    await practiseCompetenceC1(otherCandidate.userId);

    // when
    const migratedCandidateResponse = await rescore(
      migratedCandidate.certificationCourseId,
    );
    const otherCandidateResponse = await rescore(
      otherCandidate.certificationCourseId,
    );

    // then
    expect(migratedCandidateResponse.statusCode).to.equal(201);
    expect(otherCandidateResponse.statusCode).to.equal(201);
    expect(
      await latestResultOf(otherCandidate.certificationCourseId),
    ).to.deep.equal({
      pixScore: 16,
      certifiedCompetenceIds: ["c1", "c2"],
    });
    expect(
      await latestResultOf(migratedCandidate.certificationCourseId),
    ).to.deep.equal({
      pixScore: 8,
      certifiedCompetenceIds: ["c2"],
    });
  });

  // Expected behaviour: fails as long as the risk exists, hence skipped.
  // eslint-disable-next-line mocha/no-pending-tests
  it.skip("[expected] rescores the certification of a migrated candidate as that of another candidate", async function () {
    // given
    await practiseCompetenceC1(migratedCandidate.userId);
    await practiseCompetenceC1(otherCandidate.userId);

    // when
    await rescore(migratedCandidate.certificationCourseId);
    await rescore(otherCandidate.certificationCourseId);

    // then
    expect(
      await latestResultOf(migratedCandidate.certificationCourseId),
    ).to.deep.equal(await latestResultOf(otherCandidate.certificationCourseId));
  });
});
