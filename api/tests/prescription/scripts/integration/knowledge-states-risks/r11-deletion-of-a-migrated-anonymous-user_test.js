/**
 * Risk R11 of the move to knowledge states: the deletion of anonymous accounts
 * fails on a migrated user.
 *
 * The script that empties a campaign of its anonymous participations deletes,
 * table by table and without a transaction, everything that hangs off the
 * anonymous users, then the users. It does not know the tables of the
 * knowledge states, whose foreign keys point to the users: the deletion of a
 * migrated anonymous user stops at the users, after their participations,
 * assessments and knowledge elements are gone.
 *
 * Nothing stops the migration of an anonymous user: the migration script takes
 * any user id.
 *
 * The `it` tests pass: they state today's behaviour, which is the risk.
 * The `it.skip` test describes the expected behaviour: it fails as long as
 * the risk exists.
 */
import { expect } from 'chai';
import sinon from 'sinon';

import { DeleteAnonymousCampaignParticipationsScript } from '../../../../../src/prescription/scripts/delete-anonymous-campaign-participations.js';
import { KnowledgeElement } from '../../../../../src/shared/domain/models/KnowledgeElement.js';
import { sharedUsecases } from '../../../../../src/shared/domain/usecases/index.js';
import { databaseBuilder, knex } from '../../../../tooling/databases.js';

const { factory } = databaseBuilder;

const CAMPAIGN_CODE = 'ANONYM001';
const COMPETENCE_ID = 'recCompetence';
const SKILL_ID = 'skill_web_1';

/** An anonymous journey in the campaign: user, learner, participation, assessment, answer and knowledge element. */
const buildAnonymousJourney = (campaignId) => {
  const userId = factory.buildUser({ isAnonymous: true }).id;
  const organizationLearnerId = factory.buildOrganizationLearner({ userId }).id;
  const campaignParticipationId = factory.buildCampaignParticipation({
    userId,
    organizationLearnerId,
    campaignId,
  }).id;
  const assessmentId = factory.buildAssessment({ userId, campaignParticipationId }).id;
  const answerId = factory.buildAnswer({ assessmentId }).id;
  factory.buildKnowledgeElement({
    userId,
    assessmentId,
    answerId,
    skillId: SKILL_ID,
    competenceId: COMPETENCE_ID,
    status: KnowledgeElement.StatusType.VALIDATED,
    source: KnowledgeElement.SourceType.DIRECT,
    earnedPix: 2,
  });
  return { userId, campaignParticipationId };
};

/** What remains of the user in the database. */
const remainsOf = async ({ userId, campaignParticipationId }) => ({
  user: (await knex('users').where({ id: userId })).length,
  campaignParticipation: (await knex('campaign-participations').where({ id: campaignParticipationId })).length,
  knowledgeElements: (await knex('knowledge-elements').where({ userId })).length,
  knowledgeStates: (await knex('knowledge_states').where({ userId })).length,
  userCompetenceScores: (await knex('user_competence_scores').where({ userId })).length,
  migration: (await knex('knowledge_state_migrations').where({ userId })).length,
});

describe('Integration | Knowledge states risks | R11 - deletion of a migrated anonymous user', function () {
  let script;
  let logger;
  let migratedUser;
  let otherUser;

  const deleteAnonymousParticipations = () =>
    script.handle({ options: { campaignCodes: [CAMPAIGN_CODE], dryRun: false }, logger });

  beforeEach(async function () {
    script = new DeleteAnonymousCampaignParticipationsScript();
    logger = { info: sinon.stub(), warn: sinon.stub(), error: sinon.stub() };
    factory.learningContent.buildSkill({
      id: SKILL_ID,
      name: '@web1',
      status: 'actif',
      competenceId: COMPETENCE_ID,
      tubeId: 'tube_web',
      level: 1,
      pixValue: 2,
    });
    const campaignId = factory.buildCampaign({ code: CAMPAIGN_CODE }).id;
    migratedUser = buildAnonymousJourney(campaignId);
    otherUser = buildAnonymousJourney(campaignId);
    await databaseBuilder.commit();
    await sharedUsecases.migrateUserToKnowledgeStates({ userId: migratedUser.userId });
  });

  it('migrates an anonymous user, as any user', async function () {
    // then
    expect(await remainsOf(migratedUser)).to.include({ knowledgeStates: 1, userCompetenceScores: 1, migration: 1 });
  });

  it('stops on the migrated user, after deleting the participations and knowledge elements, and keeps every user of the batch', async function () {
    // when
    const error = await deleteAnonymousParticipations().catch((caughtError) => caughtError);

    // then
    expect(error).to.be.an('error');
    expect(error.message).to.match(/foreign key constraint/);
    expect(await remainsOf(migratedUser)).to.deep.equal({
      user: 1,
      campaignParticipation: 0,
      knowledgeElements: 0,
      knowledgeStates: 1,
      userCompetenceScores: 1,
      migration: 1,
    });
    expect(await remainsOf(otherUser)).to.include({ user: 1, campaignParticipation: 0, knowledgeElements: 0 });
  });

  it('deletes an anonymous user who is not migrated, when no migrated user is in the campaign', async function () {
    // given
    await knex('knowledge_state_migrations').where({ userId: migratedUser.userId }).delete();
    await knex('knowledge_states').where({ userId: migratedUser.userId }).delete();
    await knex('user_competence_scores').where({ userId: migratedUser.userId }).delete();

    // when
    await deleteAnonymousParticipations();

    // then
    expect(await remainsOf(otherUser)).to.deep.equal({
      user: 0,
      campaignParticipation: 0,
      knowledgeElements: 0,
      knowledgeStates: 0,
      userCompetenceScores: 0,
      migration: 0,
    });
  });

  // Expected behaviour: fails as long as the risk exists, hence skipped.
  // eslint-disable-next-line mocha/no-pending-tests
  it.skip('[expected] deletes a migrated anonymous user entirely', async function () {
    // when
    await deleteAnonymousParticipations();

    // then
    expect(await remainsOf(migratedUser)).to.deep.equal({
      user: 0,
      campaignParticipation: 0,
      knowledgeElements: 0,
      knowledgeStates: 0,
      userCompetenceScores: 0,
      migration: 0,
    });
  });
});
