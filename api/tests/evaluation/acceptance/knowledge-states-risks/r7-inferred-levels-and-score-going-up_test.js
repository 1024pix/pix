/**
 * Risk R7 of the move to knowledge states: levels never asked are taken into
 * account, and the score goes up.
 *
 * A knowledge state describes a whole tube by its bounds:
 *   - a failure in a campaign marks failed every level above it, up to the
 *     highest level of the tube, where knowledge elements stop at the skills
 *     of the campaign;
 *   - after a good answer, the score of the competence is computed again from
 *     the current value of the skills, where knowledge elements keep the pix
 *     earned at the time of each answer.
 *
 * Two users with the same history answer the same way, through the routes of
 * Pix App; only the first one is migrated.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` tests describe the expected behaviour: they fail as long as
 * the risk exists.
 */
import { expect } from 'chai';

import { CampaignParticipationStatuses } from '../../../../src/prescription/shared/domain/constants.ts';
import { Assessment } from '../../../../src/shared/domain/models/Assessment.js';
import { KnowledgeElement } from '../../../../src/shared/domain/models/KnowledgeElement.js';
import { sharedUsecases } from '../../../../src/shared/domain/usecases/index.js';
import { databaseBuilder, knex } from '../../../tooling/databases.js';
import { getServer } from '../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../tooling/test-utils/http-server.js';

const { factory } = databaseBuilder;

const COMPETENCE_ID = 'recCompetence';
const TUBE_ID = 'tube_web';
const LEVELS = [1, 2, 3, 4, 5];
const GOOD_ANSWER = 'correct';
const WRONG_ANSWER = 'faux';

// The value of a skill when the users answered levels 1 to 3, and today's value.
const FORMER_PIX_VALUE = 2;
const CURRENT_PIX_VALUE = 4;

const skillId = (level) => `skill_web_${level}`;
const challengeId = (level) => `challenge_web_${level}`;

const buildTubeOfFiveLevels = () =>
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
      pixValue: CURRENT_PIX_VALUE,
    })),
    challenges: LEVELS.map((level) => ({
      id: challengeId(level),
      competenceId: COMPETENCE_ID,
      skillId: skillId(level),
      status: 'validé',
      solution: GOOD_ANSWER,
      proposals: '${a}',
      locales: ['fr-fr'],
      type: 'QROC',
    })),
  });

describe('Acceptance | Knowledge states risks | R7 - inferred levels and score going up', function () {
  let server;

  const answer = ({ userId, assessmentId }, challengeIdToAnswer, value) =>
    server.inject({
      method: 'POST',
      url: '/api/answers',
      headers: generateAuthenticatedUserRequestHeaders({ userId }),
      payload: {
        data: {
          type: 'answers',
          attributes: { value },
          relationships: {
            assessment: { data: { type: 'assessments', id: assessmentId } },
            challenge: { data: { type: 'challenges', id: challengeIdToAnswer } },
          },
        },
      },
    });

  /** The challenge Pix App asks next, or null when the assessment is over. */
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
    buildTubeOfFiveLevels();
  });

  context('when a migrated user fails a level in a campaign', function () {
    let migratedUser;
    let otherUser;
    let migratedUserInSecondCampaign;
    let otherUserInSecondCampaign;

    const buildCampaignOn = (levels) => {
      const campaign = factory.buildCampaign({ type: 'ASSESSMENT' });
      levels.forEach((level) => factory.buildCampaignSkill({ campaignId: campaign.id, skillId: skillId(level) }));
      return campaign;
    };

    /** A participation just started to the campaign. */
    const startCampaign = (userId, campaign) => {
      const organizationLearnerId = factory.buildOrganizationLearner({
        userId,
        organizationId: campaign.organizationId,
      }).id;
      const campaignParticipationId = factory.buildCampaignParticipation({
        userId,
        organizationLearnerId,
        campaignId: campaign.id,
        status: CampaignParticipationStatuses.STARTED,
        sharedAt: null,
      }).id;
      const assessmentId = factory.buildAssessment({
        userId,
        campaignParticipationId,
        type: Assessment.types.CAMPAIGN,
        state: Assessment.states.STARTED,
        lastChallengeId: challengeId(2),
      }).id;
      return { userId, assessmentId };
    };

    const knowledgeStateOf = (userId) =>
      knex('knowledge_states').select('floor', 'ceiling').where({ userId, tubeId: TUBE_ID }).first();

    const invalidatedSkillIdsOf = (userId) =>
      knex('knowledge-elements')
        .where({ userId, status: KnowledgeElement.StatusType.INVALIDATED })
        .orderBy('skillId')
        .pluck('skillId');

    beforeEach(async function () {
      // A first campaign on levels 1 to 3, a second one on levels 4 and 5 of the same tube.
      const firstCampaign = buildCampaignOn([1, 2, 3]);
      const secondCampaign = buildCampaignOn([4, 5]);
      const migratedUserId = factory.buildUser().id;
      const otherUserId = factory.buildUser().id;
      migratedUser = startCampaign(migratedUserId, firstCampaign);
      otherUser = startCampaign(otherUserId, firstCampaign);
      migratedUserInSecondCampaign = startCampaign(migratedUserId, secondCampaign);
      otherUserInSecondCampaign = startCampaign(otherUserId, secondCampaign);
      await knex('assessments')
        .whereIn('id', [migratedUserInSecondCampaign.assessmentId, otherUserInSecondCampaign.assessmentId])
        .update({ lastChallengeId: null });
      await databaseBuilder.commit();
      await sharedUsecases.migrateUserToKnowledgeStates({ userId: migratedUserId });

      // Both fail level 2 in the first campaign.
      expect((await answer(migratedUser, challengeId(2), WRONG_ANSWER)).statusCode).to.equal(201);
      expect((await answer(otherUser, challengeId(2), WRONG_ANSWER)).statusCode).to.equal(201);
    });

    it('marks failed every level of the tube above it, where knowledge elements stop at the campaign', async function () {
      // then
      expect(await knowledgeStateOf(migratedUser.userId)).to.deep.equal({ floor: 0, ceiling: 2 });
      expect(await invalidatedSkillIdsOf(otherUser.userId)).to.deep.equal([skillId(2), skillId(3)]);
    });

    it('ends at once a campaign on the levels above, started before the failure, while it asks the other user', async function () {
      // when
      const nextChallengeOfMigratedUser = await nextChallengeIdOf(migratedUserInSecondCampaign);
      const nextChallengeOfOtherUser = await nextChallengeIdOf(otherUserInSecondCampaign);

      // then
      expect(nextChallengeOfMigratedUser).to.be.null;
      expect(nextChallengeOfOtherUser).to.be.oneOf([challengeId(4), challengeId(5)]);
    });

    it('asks both users a later campaign started after the failure, since a campaign ignores older failures', async function () {
      // given
      await knex('assessments')
        .whereIn('id', [migratedUserInSecondCampaign.assessmentId, otherUserInSecondCampaign.assessmentId])
        .update({ createdAt: new Date(Date.now() + 60 * 1000) });

      // when
      const nextChallengeOfMigratedUser = await nextChallengeIdOf(migratedUserInSecondCampaign);
      const nextChallengeOfOtherUser = await nextChallengeIdOf(otherUserInSecondCampaign);

      // then
      expect(nextChallengeOfMigratedUser).to.be.oneOf([challengeId(4), challengeId(5)]);
      expect(nextChallengeOfOtherUser).to.be.oneOf([challengeId(4), challengeId(5)]);
    });

    // Expected behaviour: fails as long as the risk exists, hence skipped.
    // eslint-disable-next-line mocha/no-pending-tests
    it.skip('[expected] asks the migrated user the later campaign, as the other user', async function () {
      // when
      const nextChallengeOfMigratedUser = await nextChallengeIdOf(migratedUserInSecondCampaign);

      // then
      expect(nextChallengeOfMigratedUser).to.be.oneOf([challengeId(4), challengeId(5)]);
    });
  });

  context('when the value of the skills went up since the user earned their pix', function () {
    /**
     * A user who validated levels 1 to 3 when a skill was worth less, and goes on with a competence
     * evaluation: levels 1 to 3 were earned in it, or in another assessment (a campaign for instance).
     */
    const buildUserWhoEarnedPixAtTheFormerValue = ({ earnedInTheSameAssessment }) => {
      const userId = factory.buildUser().id;
      const assessmentId = factory.buildAssessment({
        userId,
        competenceId: COMPETENCE_ID,
        type: Assessment.types.COMPETENCE_EVALUATION,
        state: Assessment.states.STARTED,
        lastChallengeId: challengeId(4),
      }).id;
      factory.buildCompetenceEvaluation({ userId, assessmentId, competenceId: COMPETENCE_ID });
      const assessmentIdOfLevels1To3 = earnedInTheSameAssessment
        ? assessmentId
        : factory.buildAssessment({ userId, type: Assessment.types.CAMPAIGN }).id;
      [1, 2, 3].forEach((level) =>
        factory.buildKnowledgeElement({
          userId,
          assessmentId: assessmentIdOfLevels1To3,
          skillId: skillId(level),
          competenceId: COMPETENCE_ID,
          status: KnowledgeElement.StatusType.VALIDATED,
          source: level === 3 ? KnowledgeElement.SourceType.DIRECT : KnowledgeElement.SourceType.INFERRED,
          earnedPix: FORMER_PIX_VALUE,
          createdAt: new Date('2020-01-01'),
        }),
      );
      return { userId, assessmentId };
    };

    /** The pix of the competence, as the profile of Pix App shows them. */
    const earnedPixOf = async ({ userId }) => {
      const response = await server.inject({
        method: 'GET',
        url: `/api/users/${userId}/profile`,
        headers: generateAuthenticatedUserRequestHeaders({ userId }),
      });
      return response.result.included.find(({ type }) => type === 'scorecards').attributes['earned-pix'];
    };

    /** A migrated user and another user with the same history, who both validate level 4. */
    const validateLevel4 = async ({ earnedInTheSameAssessment }) => {
      const migratedUser = buildUserWhoEarnedPixAtTheFormerValue({ earnedInTheSameAssessment });
      const otherUser = buildUserWhoEarnedPixAtTheFormerValue({ earnedInTheSameAssessment });
      await databaseBuilder.commit();
      await sharedUsecases.migrateUserToKnowledgeStates({ userId: migratedUser.userId });
      const pixBefore = [await earnedPixOf(migratedUser), await earnedPixOf(otherUser)];

      expect((await answer(migratedUser, challengeId(4), GOOD_ANSWER)).statusCode).to.equal(201);
      expect((await answer(otherUser, challengeId(4), GOOD_ANSWER)).statusCode).to.equal(201);

      return {
        pixBefore,
        migratedUserPix: await earnedPixOf(migratedUser),
        otherUserPix: await earnedPixOf(otherUser),
      };
    };

    it('scores again every level at the current value, where the other user only adds the new level (levels earned in the same competence evaluation)', async function () {
      // when
      const { pixBefore, migratedUserPix, otherUserPix } = await validateLevel4({ earnedInTheSameAssessment: true });

      // then
      expect(pixBefore).to.deep.equal([3 * FORMER_PIX_VALUE, 3 * FORMER_PIX_VALUE]);
      expect(otherUserPix).to.equal(3 * FORMER_PIX_VALUE + CURRENT_PIX_VALUE);
      expect(migratedUserPix).to.equal(4 * CURRENT_PIX_VALUE);
    });

    it('scores again every level at the current value for both users (levels earned in another assessment)', async function () {
      // when
      const { migratedUserPix, otherUserPix } = await validateLevel4({ earnedInTheSameAssessment: false });

      // then
      expect(otherUserPix).to.equal(4 * CURRENT_PIX_VALUE);
      expect(migratedUserPix).to.equal(4 * CURRENT_PIX_VALUE);
    });

    // Expected behaviour, if the product wants the scores of both systems to match: fails as long as the risk exists, hence skipped.
    // eslint-disable-next-line mocha/no-pending-tests
    it.skip('[expected] adds only the new level to the score of the migrated user, as for the other user (levels earned in the same competence evaluation)', async function () {
      // when
      const { migratedUserPix } = await validateLevel4({ earnedInTheSameAssessment: true });

      // then
      expect(migratedUserPix).to.equal(3 * FORMER_PIX_VALUE + CURRENT_PIX_VALUE);
    });
  });
});
