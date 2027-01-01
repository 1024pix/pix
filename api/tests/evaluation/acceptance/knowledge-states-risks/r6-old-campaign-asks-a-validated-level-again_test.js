/**
 * Risk R6 of the move to knowledge states: an old campaign asks a validated
 * level again, and may make the user lose it.
 *
 * A campaign keeps the skills of the day it was created. When the content
 * team publishes a new version of a skill, the old one is archived, but the
 * campaign still targets it. A knowledge state says "level 2 validated", not
 * on which version: read back, the level is given on the active version only.
 * The campaign never sees its archived skill as assessed.
 *
 * Two users with no knowledge yet answer the same old campaign, through the
 * routes of Pix App; only the first one is migrated.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` test describes the expected behaviour: it fails as long as
 * the risk exists.
 */
import { expect } from 'chai';

import { CampaignParticipationStatuses } from '../../../../src/prescription/shared/domain/constants.ts';
import { Assessment } from '../../../../src/shared/domain/models/Assessment.js';
import { sharedUsecases } from '../../../../src/shared/domain/usecases/index.js';
import { databaseBuilder, knex } from '../../../tooling/databases.js';
import { getServer } from '../../../tooling/server/shared-server.js';
import { generateAuthenticatedUserRequestHeaders } from '../../../tooling/test-utils/http-server.js';

const { factory } = databaseBuilder;

const COMPETENCE_ID = 'recCompetence';
const TUBE_ID = 'tube_web';
const GOOD_ANSWER = 'correct';
const WRONG_ANSWER = 'faux';

// Level 2 has two versions: the archived one the campaign targets, and the active one published after it.
const LEVEL_1_SKILL_ID = 'skill_web_1';
const ARCHIVED_LEVEL_2_SKILL_ID = 'skill_web_2_v1';
const ACTIVE_LEVEL_2_SKILL_ID = 'skill_web_2_v2';
const LEVEL_3_SKILL_ID = 'skill_web_3';

const FIRST_ARCHIVED_LEVEL_2_CHALLENGE_ID = 'challenge_web_2_v1_a';
const OTHER_ARCHIVED_LEVEL_2_CHALLENGE_ID = 'challenge_web_2_v1_b';
const LEVEL_1_CHALLENGE_ID = 'challenge_web_1';
const LEVEL_3_CHALLENGE_ID = 'challenge_web_3';

const buildSkill = ({ id, level, status = 'actif', version = 1 }) => ({
  id,
  name: `@web${level}`,
  status,
  version,
  competenceId: COMPETENCE_ID,
  tubeId: TUBE_ID,
  level,
  pixValue: 2,
});

const buildChallenge = ({ id, skillId, status = 'validé' }) => ({
  id,
  competenceId: COMPETENCE_ID,
  skillId,
  status,
  solution: GOOD_ANSWER,
  proposals: '${a}',
  locales: ['fr-fr'],
  type: 'QROC',
});

const buildTubeWithANewVersionOfLevel2 = () =>
  factory.learningContent.build({
    areas: [
      {
        id: 'recArea',
        title_i18n: { fr: 'Domaine' },
        color: 'jaffa',
        code: '1',
        competenceIds: [COMPETENCE_ID],
      },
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
    skills: [
      buildSkill({ id: LEVEL_1_SKILL_ID, level: 1 }),
      buildSkill({
        id: ARCHIVED_LEVEL_2_SKILL_ID,
        level: 2,
        status: 'archivé',
        version: 1,
      }),
      buildSkill({ id: ACTIVE_LEVEL_2_SKILL_ID, level: 2, version: 2 }),
      buildSkill({ id: LEVEL_3_SKILL_ID, level: 3 }),
    ],
    challenges: [
      buildChallenge({ id: LEVEL_1_CHALLENGE_ID, skillId: LEVEL_1_SKILL_ID }),
      buildChallenge({
        id: FIRST_ARCHIVED_LEVEL_2_CHALLENGE_ID,
        skillId: ARCHIVED_LEVEL_2_SKILL_ID,
        status: 'archivé',
      }),
      buildChallenge({
        id: OTHER_ARCHIVED_LEVEL_2_CHALLENGE_ID,
        skillId: ARCHIVED_LEVEL_2_SKILL_ID,
        status: 'archivé',
      }),
      buildChallenge({
        id: 'challenge_web_2_v2',
        skillId: ACTIVE_LEVEL_2_SKILL_ID,
      }),
      buildChallenge({ id: LEVEL_3_CHALLENGE_ID, skillId: LEVEL_3_SKILL_ID }),
    ],
  });

/** A campaign created before the new version of level 2: it still targets the archived one. */
const buildOldCampaign = () => {
  const campaign = factory.buildCampaign({ type: 'ASSESSMENT' });
  [LEVEL_1_SKILL_ID, ARCHIVED_LEVEL_2_SKILL_ID, LEVEL_3_SKILL_ID].forEach((skillId) =>
    factory.buildCampaignSkill({ campaignId: campaign.id, skillId }),
  );
  return campaign;
};

/** A user with no knowledge yet, who just started the campaign. */
const buildParticipant = (campaign) => {
  const userId = factory.buildUser().id;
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
    lastChallengeId: null,
  }).id;
  return { userId, assessmentId, campaignParticipationId };
};

describe('Acceptance | Knowledge states risks | R6 - old campaign asks a validated level again', function () {
  let server;
  let migratedUser;
  let otherUser;
  let campaignId;

  const answer = ({ userId, assessmentId }, challengeId, value) =>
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
            challenge: { data: { type: 'challenges', id: challengeId } },
          },
        },
      },
    });

  /** The challenge the campaign asks next, as Pix App reads it. */
  const nextChallengeIdOf = async ({ userId, assessmentId }) => {
    const response = await server.inject({
      method: 'GET',
      url: `/api/assessments/${assessmentId}`,
      headers: generateAuthenticatedUserRequestHeaders({ userId }),
    });
    return response.result.data.relationships['next-challenge'].data?.id ?? null;
  };

  /** Asks the first level 2 challenge, and validates it. */
  const validateArchivedLevel2 = async (user) => {
    await knex('assessments')
      .where({ id: user.assessmentId })
      .update({ lastChallengeId: FIRST_ARCHIVED_LEVEL_2_CHALLENGE_ID });
    const response = await answer(user, FIRST_ARCHIVED_LEVEL_2_CHALLENGE_ID, GOOD_ANSWER);
    expect(response.statusCode).to.equal(201);
  };

  /** Ends the campaign, as Pix App does once no challenge is left, and shares its result if not done yet. */
  const completeAndShare = async ({ userId, assessmentId, campaignParticipationId }) => {
    const headers = generateAuthenticatedUserRequestHeaders({ userId });
    const completion = await server.inject({
      method: 'PATCH',
      url: `/api/assessments/${assessmentId}/complete-assessment`,
      headers,
    });
    expect(completion.statusCode).to.equal(204);

    const { status } = await knex('campaign-participations')
      .select('status')
      .where({ id: campaignParticipationId })
      .first();
    if (status !== CampaignParticipationStatuses.SHARED) {
      const sharing = await server.inject({
        method: 'PATCH',
        url: `/api/campaign-participations/${campaignParticipationId}`,
        headers,
      });
      expect(sharing.statusCode).to.equal(204);
    }
  };

  /** The result of the campaign Pix App shows the user. */
  const campaignResultOf = async ({ userId }) => {
    const response = await server.inject({
      method: 'GET',
      url: `/api/users/${userId}/campaigns/${campaignId}/assessment-result`,
      headers: generateAuthenticatedUserRequestHeaders({ userId }),
    });
    return response.result.data.attributes;
  };

  /** Asks the next challenge, level 3 for both users, and validates it. */
  const validateLevel3 = async (user) => {
    expect(await nextChallengeIdOf(user)).to.equal(LEVEL_3_CHALLENGE_ID);
    const response = await answer(user, LEVEL_3_CHALLENGE_ID, GOOD_ANSWER);
    expect(response.statusCode).to.equal(201);
  };

  const knowledgeStateOf = (userId) =>
    knex('knowledge_states').select('floor', 'ceiling').where({ userId, tubeId: TUBE_ID }).first();

  beforeEach(async function () {
    server = await getServer();
    buildTubeWithANewVersionOfLevel2();
    const campaign = buildOldCampaign();
    campaignId = campaign.id;
    migratedUser = buildParticipant(campaign);
    otherUser = buildParticipant(campaign);
    await databaseBuilder.commit();
    await sharedUsecases.migrateUserToKnowledgeStates({
      userId: migratedUser.userId,
    });

    await validateArchivedLevel2(migratedUser);
    await validateArchivedLevel2(otherUser);
  });

  it('asks the migrated user level 2 again once level 3 is validated, while the other user is done', async function () {
    // given
    await validateLevel3(migratedUser);
    await validateLevel3(otherUser);

    // when
    const nextChallengeOfMigratedUser = await nextChallengeIdOf(migratedUser);
    const nextChallengeOfOtherUser = await nextChallengeIdOf(otherUser);

    // then
    expect(await knowledgeStateOf(migratedUser.userId)).to.deep.equal({
      floor: 3,
      ceiling: null,
    });
    expect(nextChallengeOfOtherUser).to.be.null;
    expect(nextChallengeOfMigratedUser).to.equal(OTHER_ARCHIVED_LEVEL_2_CHALLENGE_ID);
  });

  it('makes the migrated user lose levels 2 and 3 when they fail the level 2 question asked again', async function () {
    // given
    await validateLevel3(migratedUser);
    const nextChallengeOfMigratedUser = await nextChallengeIdOf(migratedUser);

    // when
    const response = await answer(migratedUser, nextChallengeOfMigratedUser, WRONG_ANSWER);

    // then
    expect(response.statusCode).to.equal(201);
    expect(await knowledgeStateOf(migratedUser.userId)).to.deep.equal({
      floor: 1,
      ceiling: 2,
    });
  });

  it('counts level 2 out of the shared result of the migrated user, even after they validated it again', async function () {
    // given
    await validateLevel3(migratedUser);
    await validateLevel3(otherUser);
    const levelAskedAgain = await nextChallengeIdOf(migratedUser);
    await answer(migratedUser, levelAskedAgain, GOOD_ANSWER);
    expect(await nextChallengeIdOf(migratedUser)).to.be.null;
    await completeAndShare(migratedUser);
    await completeAndShare(otherUser);

    // when
    const migratedUserResult = await campaignResultOf(migratedUser);
    const otherUserResult = await campaignResultOf(otherUser);

    // then
    expect(otherUserResult['validated-skills-count']).to.equal(3);
    expect(migratedUserResult['validated-skills-count']).to.equal(2);
  });

  // Expected behaviour: fails as long as the risk exists, hence skipped.
  // eslint-disable-next-line mocha/no-pending-tests
  it.skip('[expected] ends the campaign of the migrated user once level 3 is validated, as for the other user', async function () {
    // given
    await validateLevel3(migratedUser);

    // when
    const nextChallengeOfMigratedUser = await nextChallengeIdOf(migratedUser);

    // then
    expect(nextChallengeOfMigratedUser).to.be.null;
  });
});
