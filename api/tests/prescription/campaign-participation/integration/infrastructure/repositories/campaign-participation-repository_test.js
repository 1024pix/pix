import { expect } from 'chai';
import _ from 'lodash';
import sinon from 'sinon';

import { config } from '../../../../../../config/config.js';
import { CampaignParticipationInfo } from '../../../../../../src/prescription/campaign/domain/read-models/CampaignParticipationInfo.js';
import { CampaignParticipation } from '../../../../../../src/prescription/campaign-participation/domain/models/CampaignParticipation.js';
import { AvailableCampaignParticipation } from '../../../../../../src/prescription/campaign-participation/domain/read-models/AvailableCampaignParticipation.js';
import { OrganizationLearnerCampaignParticipation } from '../../../../../../src/prescription/campaign-participation/domain/read-models/OrganizationLearnerCampaignParticipation.js';
import * as campaignParticipationRepository from '../../../../../../src/prescription/campaign-participation/infrastructure/repositories/campaign-participation-repository.js';
import {
  CampaignParticipationStatuses,
  CampaignTypes,
} from '../../../../../../src/prescription/shared/domain/constants.ts';
import { KnowledgeElementCollection } from '../../../../../../src/prescription/shared/domain/models/KnowledgeElementCollection.js';
import {
  ORGANIZATION_LEARNER_PARTICIPATION_STATUSES,
  ORGANIZATION_LEARNER_PARTICIPATION_TYPES,
} from '../../../../../../src/quest/domain/constants.js';
import { CombinedCourseBlueprint } from '../../../../../../src/quest/domain/models/combined-course-blueprints/entities/CombinedCourseBlueprint.js';
import { DomainTransaction, withTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { databaseBuilder, knex } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const { STARTED, SHARED } = CampaignParticipationStatuses;

describe('Integration | Repository | Campaign Participation', function () {
  describe('#updateWithSnapshot', function () {
    context('when campaign is of type ASSESSMENT', function () {
      let campaignParticipation;
      let ke;
      const frozenTime = new Date('1987-09-01T00:00:00Z');

      beforeEach(async function () {
        const campaignId = databaseBuilder.factory.buildCampaign({
          type: CampaignTypes.ASSESSMENT,
        }).id;
        campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          status: STARTED,
          sharedAt: null,
          participantExternalId: 'participantExternalId',
        });

        ke = databaseBuilder.factory.buildKnowledgeElement({
          userId: campaignParticipation.userId,
          createdAt: new Date('1985-09-01T00:00:00Z'),
        });
        sinon.useFakeTimers({ now: frozenTime, toFake: ['Date'] });

        await databaseBuilder.commit();
      });

      it('persists the campaign-participation changes shared status and date only', async function () {
        // given
        campaignParticipation.campaign = {};
        campaignParticipation.assessments = [];
        campaignParticipation.user = {};
        campaignParticipation.assessmentId = {};
        campaignParticipation.isShared = true;
        campaignParticipation.sharedAt = new Date('2020-01-02');
        campaignParticipation.status = SHARED;
        campaignParticipation.participantExternalId = 'Laura';

        // when
        await DomainTransaction.execute(async () => {
          await campaignParticipationRepository.updateWithSnapshot(campaignParticipation);
        });

        const updatedCampaignParticipation = await knex('campaign-participations')
          .where({ id: campaignParticipation.id })
          .first();
        // then
        expect(updatedCampaignParticipation.status).to.equals(SHARED);
        expect(updatedCampaignParticipation.sharedAt).to.deep.equals(campaignParticipation.sharedAt);
        expect(updatedCampaignParticipation.participantExternalId).to.equals('participantExternalId');
      });

      it('should save a snapshot', async function () {
        // given
        campaignParticipation.sharedAt = new Date();

        // when
        await DomainTransaction.execute(async () => {
          await campaignParticipationRepository.updateWithSnapshot(campaignParticipation);
        });

        // then
        const snapshotInDB = await knex.pluck('snapshot').from('knowledge-element-snapshots');
        expect(snapshotInDB).to.have.lengthOf(1);
        expect(snapshotInDB).to.deep.equal([
          [
            {
              competenceId: ke.competenceId,
              createdAt: ke.createdAt.toISOString(),
              earnedPix: 2,
              skillId: ke.skillId,
              source: ke.source,
              status: ke.status,
            },
          ],
        ]);
      });

      context('when there is a transaction', function () {
        it('should save a snapshot using a transaction', async function () {
          campaignParticipation.sharedAt = new Date();

          await withTransaction(async () =>
            campaignParticipationRepository.updateWithSnapshot(campaignParticipation),
          )();

          const snapshotInDB = await knex.select('id').from('knowledge-element-snapshots');
          expect(snapshotInDB).to.have.lengthOf(1);
        });

        it('does not save a snapshot when there is an error', async function () {
          campaignParticipation.sharedAt = new Date();

          try {
            await withTransaction(async () => {
              await campaignParticipationRepository.updateWithSnapshot(campaignParticipation);
              throw new Error();
            })();
            // eslint-disable-next-line no-empty
          } catch {}

          const snapshotInDB = await knex.select('id').from('knowledge-element-snapshots');
          const participations = await knex.select('sharedAt').from('campaign-participations');
          expect(participations.sharedAt).to.be.undefined;
          expect(snapshotInDB).to.be.empty;
        });
      });

      context('when the user is migrated to knowledge states', function () {
        it('should save the knowledge of a level on the version the campaign targets', async function () {
          // given: the campaign targets level 2 of web, archived since a new version was published
          const buildWebSkill = (id, level, status, version = 1) =>
            databaseBuilder.factory.learningContent.buildSkill({
              id,
              status,
              version,
              tubeId: 'tube_web',
              competenceId: 'competence_web',
              level,
              pixValue: level,
            });
          buildWebSkill('web_1', 1, 'actif');
          buildWebSkill('web_2_v1', 2, 'archivé');
          buildWebSkill('web_2_v2', 2, 'actif', 2);
          const userId = databaseBuilder.factory.buildUser().id;
          const campaignId = databaseBuilder.factory.buildCampaign({ type: CampaignTypes.ASSESSMENT }).id;
          ['web_1', 'web_2_v1'].forEach((skillId) =>
            databaseBuilder.factory.buildCampaignSkill({ campaignId, skillId }),
          );
          const migratedUserParticipation = databaseBuilder.factory.buildCampaignParticipation({
            campaignId,
            userId,
            status: STARTED,
            sharedAt: null,
          });
          databaseBuilder.factory.buildKnowledgeState({
            userId,
            tubeId: 'tube_web',
            floor: 2,
            directLevels: [2],
            updatedAt: new Date('1986-01-01'),
          });
          databaseBuilder.factory.buildKnowledgeStateMigration({ userId });
          await databaseBuilder.commit();
          migratedUserParticipation.sharedAt = new Date();

          // when
          await DomainTransaction.execute(async () => {
            await campaignParticipationRepository.updateWithSnapshot(migratedUserParticipation);
          });

          // then
          const [snapshot] = await knex
            .pluck('snapshot')
            .from('knowledge-element-snapshots')
            .where({ campaignParticipationId: migratedUserParticipation.id });
          expect(snapshot.map(({ skillId, status }) => ({ skillId, status }))).to.have.deep.members([
            { skillId: 'web_1', status: 'validated' },
            { skillId: 'web_2_v1', status: 'validated' },
          ]);
        });
      });
    });

    context('when campaign is of type EXAM', function () {
      let campaignParticipation;

      beforeEach(async function () {
        const userId = databaseBuilder.factory.buildUser().id;
        const campaignId = databaseBuilder.factory.buildCampaign({
          type: CampaignTypes.EXAM,
        }).id;
        campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          userId,
          status: STARTED,
          sharedAt: null,
          participantExternalId: 'participantExternalId',
        });
        const knowledgeElement1 = domainBuilder.buildKnowledgeElement({
          userId,
          createdAt: new Date('2019-03-01'),
          skillId: 'acquis1',
        });
        const knowledgeElement2 = domainBuilder.buildKnowledgeElement({
          userId,
          createdAt: new Date('2019-03-01'),
          skillId: 'acquis2',
        });
        const knowledgeElementsBefore = new KnowledgeElementCollection([knowledgeElement1, knowledgeElement2]);
        databaseBuilder.factory.buildKnowledgeElementSnapshot({
          campaignParticipationId: campaignParticipation.id,
          snapshot: knowledgeElementsBefore.toSnapshot(),
        });
        await databaseBuilder.commit();
      });

      it('persists the campaign-participation changes', async function () {
        // given
        campaignParticipation.campaign = {};
        campaignParticipation.assessments = [];
        campaignParticipation.user = {};
        campaignParticipation.assessmentId = {};
        campaignParticipation.isShared = true;
        campaignParticipation.sharedAt = new Date('2020-01-02');
        campaignParticipation.status = SHARED;

        // when
        await campaignParticipationRepository.updateWithSnapshot(campaignParticipation);

        // then
        const updatedCampaignParticipation = await knex('campaign-participations')
          .where({ id: campaignParticipation.id })
          .first();

        expect(updatedCampaignParticipation.status).to.equals(SHARED);
        expect(updatedCampaignParticipation.sharedAt).to.deep.equals(campaignParticipation.sharedAt);
        expect(updatedCampaignParticipation.participantExternalId).to.equals('participantExternalId');
      });

      it('should left existing snapshot untouched', async function () {
        // given
        campaignParticipation.sharedAt = new Date();
        const snapshotBefore = await knex('knowledge-element-snapshots')
          .select('snapshot')
          .where('campaignParticipationId', campaignParticipation.id);

        // when
        await campaignParticipationRepository.updateWithSnapshot(campaignParticipation);

        // then
        const snapshotAfter = await knex('knowledge-element-snapshots')
          .select('snapshot')
          .where('campaignParticipationId', campaignParticipation.id);
        expect(snapshotBefore).to.deepEqualInstance(snapshotAfter);
      });
    });
  });

  describe('#get', function () {
    let campaignId;
    let campaignParticipationId, campaignParticipationNotSharedId;
    let campaignParticipationAssessments;

    beforeEach(async function () {
      campaignId = databaseBuilder.factory.buildCampaign({}).id;
      campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        validatedSkillsCount: 12,
        masteryRate: 0.75,
      }).id;
      campaignParticipationNotSharedId = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        status: STARTED,
        sharedAt: null,
      }).id;

      const assessment1 = databaseBuilder.factory.buildAssessment({
        type: 'CAMPAIGN',
        campaignParticipationId,
        createdAt: new Date('2000-01-01T10:00:00Z'),
      });

      const assessment2 = databaseBuilder.factory.buildAssessment({
        type: 'CAMPAIGN',
        campaignParticipationId,
        createdAt: new Date('2000-03-01T10:00:00Z'),
      });

      databaseBuilder.factory.buildAssessment({
        type: 'CAMPAIGN',
        campaignParticipationId: campaignParticipationNotSharedId,
        createdAt: new Date('2000-02-01T10:00:00Z'),
      });

      campaignParticipationAssessments = [assessment1, assessment2];

      await databaseBuilder.commit();
    });

    it('should return a campaign participation object', async function () {
      // when
      const foundCampaignParticipation = await DomainTransaction.execute(async () => {
        return campaignParticipationRepository.get(campaignParticipationId);
      });

      // then
      expect(foundCampaignParticipation.id).to.equal(campaignParticipationId);
      expect(foundCampaignParticipation.validatedSkillsCount).to.equal(12);
      expect(foundCampaignParticipation.masteryRate).to.equal(0.75);
    });

    it('should return a null object for sharedAt when the campaign-participation is not shared', async function () {
      // when
      const foundCampaignParticipation = await DomainTransaction.execute(async () => {
        return campaignParticipationRepository.get(campaignParticipationNotSharedId);
      });

      // then
      expect(foundCampaignParticipation.sharedAt).to.be.null;
    });

    it('returns the assessments of campaignParticipation', async function () {
      //given
      const expectedAssessmentIds = campaignParticipationAssessments.map(({ id }) => id);

      // when
      const foundCampaignParticipation = await DomainTransaction.execute(async () => {
        return campaignParticipationRepository.get(campaignParticipationId);
      });

      const assessmentIds = foundCampaignParticipation.assessments.map(({ id }) => id);

      // then
      expect(assessmentIds).to.exactlyContain(expectedAssessmentIds);
    });

    it('returns the campaign of campaignParticipation', async function () {
      // when
      const foundCampaignParticipation = await DomainTransaction.execute(async () => {
        return campaignParticipationRepository.get(campaignParticipationId);
      });

      // then
      expect(foundCampaignParticipation.campaign.id).to.equal(campaignId);
    });

    it('returns the assessments of campaignParticipation using the transaction', async function () {
      //given
      const expectedAssessmentIds = campaignParticipationAssessments.map(({ id }) => id);

      // when
      const foundCampaignParticipation = await DomainTransaction.execute(() => {
        return campaignParticipationRepository.get(campaignParticipationId);
      });

      const assessmentIds = foundCampaignParticipation.assessments.map(({ id }) => id);

      // then
      expect(assessmentIds).to.exactlyContain(expectedAssessmentIds);
    });
  });

  describe('#getLocked', function () {
    let campaignId;
    let assessment;
    let participation;

    beforeEach(async function () {
      campaignId = databaseBuilder.factory.buildCampaign({}).id;
      participation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        validatedSkillsCount: 12,
      });
      assessment = databaseBuilder.factory.buildAssessment({
        type: 'CAMPAIGN',
        campaignParticipationId: participation.id,
        createdAt: new Date('2000-01-01T10:00:00Z'),
      });
      await databaseBuilder.commit();
    });

    it('should return a campaign participation object', async function () {
      // when
      const foundCampaignParticipation = await DomainTransaction.execute(async () => {
        return campaignParticipationRepository.getLocked(participation.id);
      });

      // then
      expect(foundCampaignParticipation.id).to.equal(participation.id);
      expect(foundCampaignParticipation.validatedSkillsCount).to.equal(12);
    });

    it('returns the campaign of campaignParticipation', async function () {
      // when
      const foundCampaignParticipation = await DomainTransaction.execute(async () => {
        return campaignParticipationRepository.getLocked(participation.id);
      });

      // then
      expect(foundCampaignParticipation.campaign.id).to.equal(campaignId);
    });

    it('returns the assessments of campaignParticipation', async function () {
      // when
      const foundCampaignParticipation = await DomainTransaction.execute(async () => {
        return campaignParticipationRepository.getLocked(participation.id);
      });

      const assessmentIds = foundCampaignParticipation.assessments.map(({ id }) => id);

      // then
      expect(assessmentIds).to.exactlyContain([assessment.id]);
    });

    it('should lock table for update', async function () {
      const error = await catchErr(DomainTransaction.execute)(async () => {
        await campaignParticipationRepository.getLocked(participation.id);
        // we mimick a concurrent call on the campaign-participations table on the same row
        return knex('campaign-participations').where({ id: participation.id }).first().forUpdate().timeout(100, {
          cancel: true,
        });
      });
      expect(error).instanceOf(Error);
      expect(error.message).to.equal('Defined query timeout of 100ms exceeded when running query.');
    });

    it('should not lock table for update', async function () {
      const campaignParticipationNotSharedId = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        status: STARTED,
        sharedAt: null,
      }).id;
      await databaseBuilder.commit();

      const notLockedParticipation = await DomainTransaction.execute(async () => {
        await campaignParticipationRepository.getLocked(participation.id);
        // we mimick a concurrent call on the campaign-participations table on another row
        return knex('campaign-participations')
          .where({ id: campaignParticipationNotSharedId })
          .first()
          .forUpdate()
          .timeout(100);
      });
      expect(notLockedParticipation.id).to.equal(campaignParticipationNotSharedId);
    });
  });

  describe('#getByCampaignIds', function () {
    let firstCampaignParticipationToUpdate, secondCampaignParticipationToUpdate, deletedParticipation;
    beforeEach(async function () {
      // given
      databaseBuilder.factory.buildCampaignParticipation();
      firstCampaignParticipationToUpdate = databaseBuilder.factory.buildCampaignParticipation({
        deletedAt: null,
        deletedBy: null,
      });
      secondCampaignParticipationToUpdate = databaseBuilder.factory.buildCampaignParticipation({
        deletedAt: null,
        deletedBy: null,
      });

      await databaseBuilder.commit();
    });

    it('should return participations', async function () {
      // when
      const participations = await campaignParticipationRepository.getByCampaignIds([
        firstCampaignParticipationToUpdate.campaignId,
        secondCampaignParticipationToUpdate.campaignId,
      ]);

      // then
      expect(participations).to.be.deep.equal([
        new CampaignParticipation(firstCampaignParticipationToUpdate),
        new CampaignParticipation(secondCampaignParticipationToUpdate),
      ]);
    });

    describe('deletedParticipations', function () {
      beforeEach(async function () {
        const userId = databaseBuilder.factory.buildUser().id;
        deletedParticipation = databaseBuilder.factory.buildCampaignParticipation({
          deletedAt: new Date(),
          deletedBy: userId,
        });
        await databaseBuilder.commit();
      });

      it('should return all participations even deleted one on flag to true', async function () {
        // when
        const participations = await campaignParticipationRepository.getByCampaignIds(
          [
            firstCampaignParticipationToUpdate.campaignId,
            secondCampaignParticipationToUpdate.campaignId,
            deletedParticipation.campaignId,
          ],
          { withDeletedParticipation: true },
        );

        // then
        expect(participations).to.be.deep.equal([
          new CampaignParticipation(firstCampaignParticipationToUpdate),
          new CampaignParticipation(secondCampaignParticipationToUpdate),
          new CampaignParticipation(deletedParticipation),
        ]);
      });

      it('should not return deleted participations', async function () {
        // when
        const participations = await campaignParticipationRepository.getByCampaignIds([
          deletedParticipation.campaignId,
        ]);

        // then
        expect(participations).to.have.lengthOf(0);
      });
    });
  });

  describe('#findByOrganizationLearnerIds', function () {
    it('should return empty array when organizationLearner has no participations', async function () {
      // given
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      await databaseBuilder.commit();

      // when
      const results = await campaignParticipationRepository.findByOrganizationLearnerIds({
        organizationLearnerIds: [organizationLearnerId],
      });

      // then
      expect(results).to.deep.equal([]);
    });

    it('should return participations with all expected fields', async function () {
      // given
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      const targetProfileId = databaseBuilder.factory.buildTargetProfile().id;
      const otherTargetProfileId = databaseBuilder.factory.buildTargetProfile().id;
      const { id: campaignId } = databaseBuilder.factory.buildCampaign({ targetProfileId });
      const otherCampaign = databaseBuilder.factory.buildCampaign({ targetProfileId: otherTargetProfileId });
      const { id: participationId } = databaseBuilder.factory.buildCampaignParticipation({
        organizationLearnerId,
        campaignId,
        status: SHARED,
        masteryRate: '0.80',
      });
      const { id: participation2Id } = databaseBuilder.factory.buildCampaignParticipation({
        organizationLearnerId,
        campaignId: otherCampaign.id,
        status: SHARED,
        masteryRate: '0.80',
      });
      await databaseBuilder.commit();

      // when
      const results = await campaignParticipationRepository.findByOrganizationLearnerIds({
        organizationLearnerIds: [organizationLearnerId],
      });

      // then
      expect(results).to.have.lengthOf(2);
      expect(results[0]).to.deep.equal({
        id: participationId,
        campaignId,
        targetProfileId,
        organizationLearnerId,
        status: SHARED,
        masteryRate: 0.8,
        validatedSkillsCount: null,
        totalStagesCount: null,
        validatedStagesCount: null,
      });
      expect(results[1]).to.deep.equal({
        id: participation2Id,
        campaignId: otherCampaign.id,
        targetProfileId: otherTargetProfileId,
        organizationLearnerId,
        status: SHARED,
        masteryRate: 0.8,
        validatedSkillsCount: null,
        totalStagesCount: null,
        validatedStagesCount: null,
      });
    });

    it('should return participation for the exact learners in list', async function () {
      const { id: participation1Id, organizationLearnerId: organizationLearner1Id } =
        databaseBuilder.factory.buildCampaignParticipation();
      const { id: participation2Id, organizationLearnerId: organizationLearner2Id } =
        databaseBuilder.factory.buildCampaignParticipation();
      databaseBuilder.factory.buildCampaignParticipation();
      await databaseBuilder.commit();

      // when
      const results = await campaignParticipationRepository.findByOrganizationLearnerIds({
        organizationLearnerIds: [organizationLearner1Id, organizationLearner2Id],
      });

      // then
      expect(results[0]).to.be.instanceOf(OrganizationLearnerCampaignParticipation);
      expect(results[1]).to.be.instanceOf(OrganizationLearnerCampaignParticipation);
      expect(results[0].id).to.equal(participation1Id);
      expect(results[1].id).to.equal(participation2Id);
      expect(results).to.have.lengthOf(2);
    });

    it('should return null for totalStagesCount and validatedStagesCount when no stages configured', async function () {
      // given
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      const { id: campaignId } = databaseBuilder.factory.buildCampaign();
      databaseBuilder.factory.buildCampaignParticipation({ organizationLearnerId, campaignId });
      await databaseBuilder.commit();

      // when
      const results = await campaignParticipationRepository.findByOrganizationLearnerIds({
        organizationLearnerIds: [organizationLearnerId],
      });

      // then
      expect(results[0].totalStagesCount).to.be.null;
      expect(results[0].validatedStagesCount).to.be.null;
    });

    it('should return stage counts when stages are configured', async function () {
      // given
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      const targetProfileId = databaseBuilder.factory.buildTargetProfile().id;
      const { id: campaignId } = databaseBuilder.factory.buildCampaign({ targetProfileId });
      const { id: participationId } = databaseBuilder.factory.buildCampaignParticipation({
        organizationLearnerId,
        campaignId,
      });
      databaseBuilder.factory.buildStage({ targetProfileId });
      const stage = databaseBuilder.factory.buildStage({ targetProfileId });
      databaseBuilder.factory.buildStageAcquisition({ stageId: stage.id, campaignParticipationId: participationId });
      await databaseBuilder.commit();

      // when
      const results = await campaignParticipationRepository.findByOrganizationLearnerIds({
        organizationLearnerIds: [organizationLearnerId],
      });

      // then
      expect(results[0].totalStagesCount).to.equal(2);
      expect(results[0].validatedStagesCount).to.equal(1);
    });

    it('should not return deleted participations', async function () {
      // given
      const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
      databaseBuilder.factory.buildCampaignParticipation({ organizationLearnerId, deletedAt: new Date() });
      await databaseBuilder.commit();

      // when
      const results = await campaignParticipationRepository.findByOrganizationLearnerIds({
        organizationLearnerIds: [organizationLearnerId],
      });

      // then
      expect(results).to.deep.equal([]);
    });
  });

  describe('#getCampaignParticipationsCountByUserId', function () {
    it('should return participations number', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildCampaignParticipation({
        userId,
      });
      databaseBuilder.factory.buildCampaignParticipation({
        userId,
      });
      const otherUserId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildCampaignParticipation({
        userId: otherUserId,
      });
      await databaseBuilder.commit();

      // when
      const participations = await campaignParticipationRepository.getCampaignParticipationsCountByUserId({ userId });

      // then
      expect(participations).to.equal(2);
    });

    it('returns 0', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const otherUserId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildCampaignParticipation({
        userId: otherUserId,
      });
      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.getCampaignParticipationsCountByUserId({ userId });

      // then
      expect(result).to.equal(0);
    });
  });

  describe('#updateInBatchByIds', function () {
    it('should mark as deleted given participation', async function () {
      const ownerId = databaseBuilder.factory.buildUser().id;
      const participantUserId = databaseBuilder.factory.buildUser().id;
      const { id: campaignId } = databaseBuilder.factory.buildCampaign({ ownerId });
      const { id: otherCampaignId } = databaseBuilder.factory.buildCampaign({ ownerId });

      const campaignParticipationToDelete = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        deletedAt: null,
        deletedBy: null,
        userId: participantUserId,
        participantExternalId: 'ollalalalal',
      });
      const campaignParticipationStillActive = databaseBuilder.factory.buildCampaignParticipation({
        campaignId: otherCampaignId,
        deletedAt: null,
        deletedBy: null,
        userId: participantUserId,
        participantExternalId: 'ollalalalal',
      });

      await databaseBuilder.commit();

      const deletedAt = new Date('2022-11-01T23:00:00Z');

      await campaignParticipationRepository.updateInBatchByIds([
        {
          id: campaignParticipationToDelete.id,
          deletedAt,
          deletedBy: ownerId,
        },
      ]);

      const deletedCampaignParticipation = await knex('campaign-participations').whereNotNull('deletedAt').first();

      expect(deletedCampaignParticipation.id).to.be.equal(campaignParticipationToDelete.id);

      const activeCampaignParticipation = await knex('campaign-participations').whereNull('deletedAt').first();

      expect(activeCampaignParticipation.id).to.be.equal(campaignParticipationStillActive.id);
    });

    it('should update the campaign-participations with deletedAt and deletedBy attributes', async function () {
      const ownerId = databaseBuilder.factory.buildUser().id;
      const participantUserId = databaseBuilder.factory.buildUser().id;
      const { id: campaignId } = databaseBuilder.factory.buildCampaign({ ownerId });
      const campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        deletedAt: null,
        deletedBy: null,
        userId: participantUserId,
        participantExternalId: 'ollalalalal',
      });

      await databaseBuilder.commit();

      const deletedAt = new Date('2022-11-01T23:00:00Z');

      await campaignParticipationRepository.updateInBatchByIds([
        {
          id: campaignParticipation.id,
          participantExternalId: null,
          userId: null,
          deletedAt,
          deletedBy: ownerId,
        },
      ]);

      const deletedCampaignParticipation = await knex('campaign-participations').first();

      expect(deletedCampaignParticipation.participantExternalId).to.be.null;
      expect(deletedCampaignParticipation.userId).to.be.null;
      expect(deletedCampaignParticipation.deletedAt).to.deep.equal(new Date('2022-11-01T23:00:00Z'));
      expect(deletedCampaignParticipation.deletedBy).to.deep.equal(ownerId);
    });
  });

  describe('#getAllCampaignParticipationsInCampaignForASameLearner', function () {
    let campaignId;
    let organizationLearnerId;
    let organizationId;

    beforeEach(async function () {
      organizationId = databaseBuilder.factory.buildOrganization().id;
      campaignId = databaseBuilder.factory.buildCampaign({ organizationId }).id;
      organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ organizationId }).id;
    });

    context('When the participation is not from the given campaignId', function () {
      it('should return an error 400', async function () {
        const otherCampaignId = databaseBuilder.factory.buildCampaign({ organizationId }).id;
        const campaignParticipationToDelete = databaseBuilder.factory.buildCampaignParticipation({
          campaignId: otherCampaignId,
          organizationLearnerId,
          status: SHARED,
          isImproved: false,
        });

        await databaseBuilder.commit();

        const error = await catchErr(async function () {
          await DomainTransaction.execute(async () => {
            await campaignParticipationRepository.getAllCampaignParticipationsInCampaignForASameLearner({
              campaignId,
              campaignParticipationId: campaignParticipationToDelete.id,
            });
          });
        })();
        expect(error).to.be.instanceOf(NotFoundError);
      });
    });

    context('When the participant only has participations for the same campaign', function () {
      it('should return all participations for the given campaign', async function () {
        const campaignParticipationImproved = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
          status: SHARED,
          isImproved: true,
        });
        const campaignParticipationToDelete = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
          status: SHARED,
          isImproved: false,
        });
        databaseBuilder.factory.buildCampaignParticipation({ campaignId });

        await databaseBuilder.commit();

        const participations = await DomainTransaction.execute(() => {
          return campaignParticipationRepository.getAllCampaignParticipationsInCampaignForASameLearner({
            campaignId,
            campaignParticipationId: campaignParticipationToDelete.id,
          });
        });

        expect(participations[0]).to.be.instanceOf(CampaignParticipation);
        expect(participations[1]).to.be.instanceOf(CampaignParticipation);
        expect(participations.map((participation) => participation.id)).to.have.members([
          campaignParticipationImproved.id,
          campaignParticipationToDelete.id,
        ]);
      });
    });

    context('When the participant has deleted participations for the same campaigns', function () {
      it('should return only participations which are not deleted', async function () {
        const userId = databaseBuilder.factory.buildUser().id;
        const campaignParticipationToDelete = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
        });
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
          deletedBy: userId,
          deletedAt: new Date('2021-06-07'),
        });

        await databaseBuilder.commit();

        const participations = await DomainTransaction.execute(() => {
          return campaignParticipationRepository.getAllCampaignParticipationsInCampaignForASameLearner({
            campaignId,
            campaignParticipationId: campaignParticipationToDelete.id,
          });
        });

        expect(participations.map((participation) => participation.id)).to.deep.equal([
          campaignParticipationToDelete.id,
        ]);
      });

      it('should return all deleted participations given options to true', async function () {
        const userId = databaseBuilder.factory.buildUser().id;
        const campaignParticipationToDelete = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
        });
        const deletedParticipation = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
          deletedBy: userId,
          deletedAt: new Date('2021-06-07'),
        });

        await databaseBuilder.commit();

        const participations = await DomainTransaction.execute(() => {
          return campaignParticipationRepository.getAllCampaignParticipationsInCampaignForASameLearner({
            campaignId,
            campaignParticipationId: campaignParticipationToDelete.id,
            keepPreviousDeleted: true,
          });
        });

        expect(participations.map((participation) => participation.id)).to.deep.members([deletedParticipation.id]);
      });
    });

    context('When the participant has participations for differents campaigns', function () {
      it('should return only participations for the given campaign', async function () {
        const otherOrganizationLearnerId = databaseBuilder.factory.buildOrganizationLearner().id;
        const otherCampaignId = databaseBuilder.factory.buildCampaign().id;
        const campaignParticipationToDelete = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
        });
        databaseBuilder.factory.buildCampaignParticipation({
          organizationLearnerId: otherOrganizationLearnerId,
          campaignId,
        });

        databaseBuilder.factory.buildCampaignParticipation({
          organizationLearnerId,
          campaignId: otherCampaignId,
        });

        await databaseBuilder.commit();

        const participations = await DomainTransaction.execute(() => {
          return campaignParticipationRepository.getAllCampaignParticipationsInCampaignForASameLearner({
            campaignId,
            campaignParticipationId: campaignParticipationToDelete.id,
          });
        });

        expect(participations.map((participation) => participation.id)).to.deep.equal([
          campaignParticipationToDelete.id,
        ]);
      });
    });
  });

  describe('#getCampaignParticipationsForOrganizationLearner', function () {
    let campaignId;
    let organizationLearnerId;
    let organizationId;

    beforeEach(async function () {
      organizationId = databaseBuilder.factory.buildOrganization().id;
      campaignId = databaseBuilder.factory.buildCampaign({ organizationId }).id;
      organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ organizationId }).id;
    });

    context('should return empty participations', function () {
      it('When campaign participation are deleted', async function () {
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
          deletedAt: new Date('2022-05-01'),
        });
        // add a particpation from another user
        databaseBuilder.factory.buildCampaignParticipation({ campaignId });

        await databaseBuilder.commit();

        const participations = await campaignParticipationRepository.getCampaignParticipationsForOrganizationLearner({
          campaignId,
          organizationLearnerId,
        });

        expect(participations).lengthOf(0);
      });

      it('If no participation found', async function () {
        // add a particpation from another user
        databaseBuilder.factory.buildCampaignParticipation({ campaignId });

        await databaseBuilder.commit();

        const participations = await campaignParticipationRepository.getCampaignParticipationsForOrganizationLearner({
          campaignId,
          organizationLearnerId,
        });

        expect(participations).to.lengthOf(0);
      });
    });

    it('should return by descendant ordered all participations for the given campaign', async function () {
      const campaignParticipationImproved1 = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        organizationLearnerId,
        createdAt: new Date('2022-05-01'),
        status: SHARED,
        isImproved: true,
      });
      const campaignParticipationImproved2 = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        organizationLearnerId,
        status: SHARED,
        createdAt: new Date('2023-05-01'),
        isImproved: true,
      });
      const lastCampaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        organizationLearnerId,
        status: SHARED,
        createdAt: new Date('2024-05-01'),
        isImproved: false,
      });
      // add a participation from another user
      databaseBuilder.factory.buildCampaignParticipation({ campaignId });

      await databaseBuilder.commit();

      const participations = await campaignParticipationRepository.getCampaignParticipationsForOrganizationLearner({
        campaignId,
        organizationLearnerId,
      });

      expect(participations.map((participation) => participation.id)).to.have.deep.equals([
        lastCampaignParticipation.id,
        campaignParticipationImproved2.id,
        campaignParticipationImproved1.id,
      ]);
    });

    it('should return AvailableCampaignParticipation objects', async function () {
      const lastCampaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        organizationLearnerId,
        status: SHARED,
        isImproved: false,
      });

      await databaseBuilder.commit();

      const participations = await campaignParticipationRepository.getCampaignParticipationsForOrganizationLearner({
        campaignId,
        organizationLearnerId,
      });

      expect(participations[0]).instanceOf(AvailableCampaignParticipation);
      expect(participations[0]).to.deep.equal({
        id: lastCampaignParticipation.id,
        sharedAt: lastCampaignParticipation.sharedAt,
        status: 'SHARED',
      });
    });
  });

  describe('#getAllCampaignParticipationsForOrganizationLearnerIds', function () {
    let organizationLearnerId;
    let organizationId;

    beforeEach(async function () {
      organizationId = databaseBuilder.factory.buildOrganization().id;
      organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ organizationId }).id;
    });

    context('should return empty participations', function () {
      it('When campaign participation are deleted', async function () {
        databaseBuilder.factory.buildCampaignParticipation({
          organizationLearnerId,
          deletedAt: new Date('2022-05-01'),
        });
        // add a participation from another user
        databaseBuilder.factory.buildCampaignParticipation();

        await databaseBuilder.commit();

        const participations =
          await campaignParticipationRepository.getAllCampaignParticipationsForOrganizationLearnerIds({
            organizationLearnerIds: [organizationLearnerId],
          });

        expect(participations).lengthOf(0);
      });

      it('If no participation found', async function () {
        // add a participation from another user
        databaseBuilder.factory.buildCampaignParticipation();

        await databaseBuilder.commit();

        const participations =
          await campaignParticipationRepository.getAllCampaignParticipationsForOrganizationLearnerIds({
            organizationLearnerIds: [organizationLearnerId],
          });

        expect(participations).to.lengthOf(0);
      });
    });

    it('should return CampaignParticipation objects', async function () {
      const lastCampaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
        organizationLearnerId,
        status: SHARED,
        isImproved: false,
      });

      await databaseBuilder.commit();

      const participations =
        await campaignParticipationRepository.getAllCampaignParticipationsForOrganizationLearnerIds({
          organizationLearnerIds: [organizationLearnerId],
        });

      expect(participations[0]).instanceOf(CampaignParticipation);
      const { id, sharedAt, status } = participations[0];
      expect({ id, sharedAt, status }).to.deep.equal({
        id: lastCampaignParticipation.id,
        sharedAt: lastCampaignParticipation.sharedAt,
        status: SHARED,
      });
    });

    it('returns deleted participation when options set to true', async function () {
      databaseBuilder.factory.buildCampaignParticipation({
        organizationLearnerId,
        deletedAt: new Date('2022-05-01'),
      });

      await databaseBuilder.commit();

      const participations =
        await campaignParticipationRepository.getAllCampaignParticipationsForOrganizationLearnerIds({
          organizationLearnerIds: [organizationLearnerId],
          withDeletedParticipation: true,
        });

      expect(participations).lengthOf(1);
    });
  });

  describe('#findAllByUserId', function () {
    it('returns all campaign participations of the user, including deleted ones', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      const participation = databaseBuilder.factory.buildCampaignParticipation({ userId });
      const deletedParticipation = databaseBuilder.factory.buildCampaignParticipation({
        userId,
        deletedAt: new Date('2022-05-01'),
      });
      databaseBuilder.factory.buildCampaignParticipation();
      await databaseBuilder.commit();

      // when
      const participations = await campaignParticipationRepository.findAllByUserId({ userId });

      // then
      expect(participations).to.have.lengthOf(2);
      expect(participations[0]).to.be.instanceOf(CampaignParticipation);
      expect(participations.map(({ id }) => id)).to.have.members([participation.id, deletedParticipation.id]);
    });

    it('returns an empty array when the user has no participation', async function () {
      // given
      const userId = databaseBuilder.factory.buildUser().id;
      databaseBuilder.factory.buildCampaignParticipation();
      await databaseBuilder.commit();

      // when
      const participations = await campaignParticipationRepository.findAllByUserId({ userId });

      // then
      expect(participations).to.deep.equal([]);
    });
  });

  describe('#findInfoByCampaignId', function () {
    let campaign1;
    let campaign2;
    let campaignParticipation1;
    let organizationLearner1;
    let organizationId;

    beforeEach(async function () {
      organizationId = databaseBuilder.factory.buildOrganization().id;
      campaign1 = databaseBuilder.factory.buildCampaign({ organizationId, type: CampaignTypes.PROFILES_COLLECTION });
      campaign2 = databaseBuilder.factory.buildCampaign({ organizationId, type: CampaignTypes.PROFILES_COLLECTION });
      organizationLearner1 = {
        organizationId,
        firstName: 'Hubert',
        lastName: 'Parterre',
        division: '6emeD',
        group: null,
        attributes: { hobby: 'Genky' },
        studentNumber: '1002',
      };
      campaignParticipation1 = databaseBuilder.factory.buildCampaignParticipationWithOrganizationLearner(
        organizationLearner1,
        {
          campaignId: campaign1.id,
          createdAt: new Date('2017-03-15T14:59:35Z'),
          sharedAt: new Date('2017-03-16T14:59:35Z'),
          validatedSkillsCount: 10,
          pixScore: 10,
          masteryRate: null,
        },
      );
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign2.id,
      });
      await databaseBuilder.commit();
    });

    it('should return the campaign-participation linked to the given campaign', async function () {
      // given
      const campaignId = campaign1.id;

      // when
      const { models: participationResultDatas } = await campaignParticipationRepository.findInfoByCampaignId({
        campaignId,
      });

      // then
      expect(participationResultDatas).lengthOf(1);
      expect(participationResultDatas[0]).to.be.instanceOf(CampaignParticipationInfo);
      expect(participationResultDatas[0]).to.deep.equal({
        isCompleted: false,
        sharedAt: campaignParticipation1.sharedAt,
        participantExternalId: campaignParticipation1.participantExternalId,
        userId: campaignParticipation1.userId,
        participantFirstName: organizationLearner1.firstName,
        participantLastName: organizationLearner1.lastName,
        division: organizationLearner1.division,
        additionalInfos: organizationLearner1.attributes,
        status: campaignParticipation1.status,
        pixScore: campaignParticipation1.pixScore,
        validatedSkillsCount: campaignParticipation1.validatedSkillsCount,
        createdAt: campaignParticipation1.createdAt,
        studentNumber: organizationLearner1.studentNumber,
        campaignParticipationId: campaignParticipation1.id,
        masteryRate: campaignParticipation1.masteryRate,
        group: organizationLearner1.group,
      });
    });

    it('should not return the deleted campaign-participation linked to the given campaign', async function () {
      // given
      const campaignId = campaign1.id;
      databaseBuilder.factory.buildCampaignParticipationWithOrganizationLearner(
        { organizationId, firstName: 'Piere', lastName: 'Pi air', division: '6emeD' },
        {
          campaignId: campaign1.id,
          createdAt: new Date('2017-03-15T14:59:35Z'),
          deletedAt: new Date(),
        },
      );
      await databaseBuilder.commit();

      // when
      const { models: participationResultDatas } = await campaignParticipationRepository.findInfoByCampaignId({
        campaignId,
      });

      // then
      const attributes = participationResultDatas.map((participationResultData) =>
        _.pick(participationResultData, ['id', 'isShared', 'sharedAt', 'participantExternalId', 'userId']),
      );
      expect(attributes).to.deep.equal([
        {
          id: campaignParticipation1.id,
          isShared: true,
          sharedAt: campaignParticipation1.sharedAt,
          participantExternalId: campaignParticipation1.participantExternalId,
          userId: campaignParticipation1.userId,
        },
      ]);
    });

    it('should return the campaign participation with firstName and lastName from the organization learner', async function () {
      // given
      const campaignId = campaign1.id;

      // when
      const { models: participationResultDatas } = await campaignParticipationRepository.findInfoByCampaignId({
        campaignId,
      });

      // then
      const attributes = participationResultDatas.map((participationResultData) =>
        _.pick(participationResultData, ['participantFirstName', 'participantLastName', 'division']),
      );
      expect(attributes).to.deep.equal([
        {
          participantFirstName: 'Hubert',
          participantLastName: 'Parterre',
          division: '6emeD',
        },
      ]);
    });

    context('when a participant has several organization-learners for different organizations', function () {
      let campaign;
      let otherCampaign;

      beforeEach(async function () {
        const organizationId = databaseBuilder.factory.buildOrganization().id;
        const otherOrganizationId = databaseBuilder.factory.buildOrganization().id;
        campaign = databaseBuilder.factory.buildCampaign({ organizationId });
        otherCampaign = databaseBuilder.factory.buildCampaign({ organizationId });
        const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
          organizationId,
          division: '3eme',
        }).id;
        const otherOrganizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
          organizationId: otherOrganizationId,
          division: '2nd',
        }).id;
        databaseBuilder.factory.buildCampaignParticipation({ campaignId: campaign.id, organizationLearnerId });
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId: otherCampaign.id,
          organizationLearnerId,
        });
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId: otherCampaign.id,
          organizationLearnerId: otherOrganizationLearnerId,
        });

        await databaseBuilder.commit();
      });

      it('should return the division of the school registration linked to the campaign', async function () {
        // given & when
        const { models: campaignParticipationInfos } = await campaignParticipationRepository.findInfoByCampaignId({
          campaignId: campaign.id,
        });

        // then
        expect(campaignParticipationInfos).to.have.lengthOf(1);
        expect(campaignParticipationInfos[0].division).to.equal('3eme');
      });
    });

    context('When the participant has improved its participation', function () {
      it('should return all campaign-participation', async function () {
        // given
        const campaignId = databaseBuilder.factory.buildCampaign({
          type: CampaignTypes.PROFILES_COLLECTION,
          multipleSendings: true,
        }).id;

        const campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
          campaignId: campaignId,
          createdAt: new Date('2016-01-15T14:50:35Z'),
          isImproved: true,
        });
        const improvedCampaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
          campaignId: campaignId,
          createdAt: new Date('2016-07-15T14:59:35Z'),
          isImproved: false,
        });
        await databaseBuilder.commit();

        // when
        const { models: participationResultDatas } = await campaignParticipationRepository.findInfoByCampaignId({
          campaignId,
        });

        // then
        expect(participationResultDatas).to.lengthOf(2);
        expect(participationResultDatas[0].id).to.eq(improvedCampaignParticipation.id);
        expect(participationResultDatas[1].id).to.eq(campaignParticipation.id);
      });
    });

    context('When sharedAt is null', function () {
      it('Should return null as shared date', async function () {
        // given
        const campaign = databaseBuilder.factory.buildCampaign({ sharedAt: null });
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId: campaign.id,
          status: STARTED,
          sharedAt: null,
        });

        await databaseBuilder.commit();

        // when
        const { models: participationResultDatas } = await campaignParticipationRepository.findInfoByCampaignId({
          campaignId: campaign.id,
        });

        // then
        expect(participationResultDatas[0].sharedAt).to.equal(null);
      });
    });

    context('filters', function () {
      context('pagination', function () {
        it('should use given page and return pagination metadata', async function () {
          // given
          const campaignId = campaign1.id;
          const page = { number: 2, size: 10 };

          // when
          const { models: participationResultDatas, meta } = await campaignParticipationRepository.findInfoByCampaignId(
            {
              campaignId,
              page,
            },
          );

          // then
          expect(participationResultDatas).lengthOf(0);
          expect(meta).to.deep.equal({
            page: 2,
            pageCount: 1,
            pageSize: 10,
            rowCount: 1,
          });
        });
      });

      context('since', function () {
        it('should return created and updated campaign-participations after a given date', async function () {
          // given
          const campaignId = databaseBuilder.factory.buildCampaign().id;
          const since = new Date('2025-01-02').getTime();
          databaseBuilder.factory.buildCampaignParticipation({
            campaignId,
            status: CampaignParticipationStatuses.STARTED,
            participantExternalId: 'started before 1',
            createdAt: new Date('2025-01-01'),
          });
          const participationCreatedAfterDate = databaseBuilder.factory.buildCampaignParticipation({
            campaignId,
            status: CampaignParticipationStatuses.STARTED,
            participantExternalId: 'started after 1',
            createdAt: new Date('2025-01-03'),
          });

          databaseBuilder.factory.buildCampaignParticipation({
            campaignId,
            status: CampaignParticipationStatuses.SHARED,
            masteryRate: 0.1,
            validatedSkillsCount: 10,
            participantExternalId: 'shared before 1',
            createdAt: new Date('2025-01-01'),
            sharedAt: new Date('2025-01-01'),
          });

          const participationSharedAfterDate = databaseBuilder.factory.buildCampaignParticipation({
            campaignId,
            status: CampaignParticipationStatuses.SHARED,
            masteryRate: 0.1,
            validatedSkillsCount: 10,
            participantExternalId: 'shared after 1',
            createdAt: new Date('2025-01-01'),
            sharedAt: new Date('2025-01-03'),
          });

          databaseBuilder.factory.buildCampaignParticipation({
            status: CampaignParticipationStatuses.STARTED,
            participantExternalId: 'started after 1 but in another campaign',
            createdAt: new Date('2025-01-03'),
          });

          databaseBuilder.factory.buildCampaignParticipation({
            campaignId,
            status: CampaignParticipationStatuses.SHARED,
            masteryRate: 0.1,
            validatedSkillsCount: 10,
            participantExternalId: 'deleted external id 1',
            createdAt: new Date('2024-01-02'),
            sharedAt: new Date('2024-01-03'),
            deletedAt: new Date('2025-01-04'),
          });
          await databaseBuilder.commit();

          // when
          const { models: participationResultData } = await campaignParticipationRepository.findInfoByCampaignId({
            campaignId,
            since,
          });

          // then
          expect(participationResultData).lengthOf(2);
          expect(participationResultData.map(({ id }) => id)).to.deep.members([
            participationCreatedAfterDate.id,
            participationSharedAfterDate.id,
          ]);
        });
      });
    });

    context('sort', function () {
      let campaignId;

      beforeEach(async function () {
        // given
        campaignId = campaign1.id;

        const organizationLearner2 = {
          organizationId,
          firstName: 'Jean',
          lastName: 'Bart',
          division: '6emeA',
          group: null,
          attributes: { hobby: 'Genky' },
          studentNumber: '1003',
        };
        databaseBuilder.factory.buildCampaignParticipationWithOrganizationLearner(organizationLearner2, {
          campaignId,
          createdAt: new Date('2018-03-15T14:59:35Z'),
          sharedAt: new Date('2018-03-16T14:59:35Z'),
          validatedSkillsCount: 10,
          pixScore: 10,
          masteryRate: null,
        });

        const organizationLearner1Namesake = {
          organizationId,
          firstName: 'Hubert',
          lastName: 'Parterre',
          division: '6emeB',
          group: null,
          attributes: { hobby: 'Genky' },
          studentNumber: '1004',
        };
        databaseBuilder.factory.buildCampaignParticipationWithOrganizationLearner(organizationLearner1Namesake, {
          campaignId,
          createdAt: new Date('2021-03-15T14:59:35Z'),
          sharedAt: new Date('2021-03-16T14:59:35Z'),
          validatedSkillsCount: 10,
          pixScore: 10,
          masteryRate: null,
        });

        await databaseBuilder.commit();
      });
      it('should order by lastName, firstName and createdAt by default', async function () {
        // when
        const { models: participationResultDatas } = await campaignParticipationRepository.findInfoByCampaignId({
          campaignId,
        });

        // then
        const attributes = participationResultDatas.map((participationResultData) =>
          _.pick(participationResultData, ['participantFirstName', 'participantLastName', 'createdAt']),
        );

        expect(attributes).to.deep.equal([
          {
            createdAt: new Date('2018-03-15T14:59:35Z'),
            participantFirstName: 'Jean',
            participantLastName: 'Bart',
          },
          {
            createdAt: new Date('2021-03-15T14:59:35Z'),
            participantFirstName: 'Hubert',
            participantLastName: 'Parterre',
          },
          {
            createdAt: campaignParticipation1.createdAt,
            participantFirstName: 'Hubert',
            participantLastName: 'Parterre',
          },
        ]);
      });

      it('should order by given sort', async function () {
        // when
        const { models: participationResultDatas } = await campaignParticipationRepository.findInfoByCampaignId({
          campaignId,
          sort: [
            { value: 'createdAt', type: 'asc' },
            { value: 'lastName', type: 'asc' },
            { value: 'firstName', type: 'asc' },
          ],
        });

        // then
        const attributes = participationResultDatas.map((participationResultData) =>
          _.pick(participationResultData, ['participantFirstName', 'participantLastName', 'createdAt']),
        );
        expect(attributes).to.deep.equal([
          {
            createdAt: campaignParticipation1.createdAt,
            participantFirstName: 'Hubert',
            participantLastName: 'Parterre',
          },
          {
            createdAt: new Date('2018-03-15T14:59:35Z'),
            participantFirstName: 'Jean',
            participantLastName: 'Bart',
          },
          {
            createdAt: new Date('2021-03-15T14:59:35Z'),
            participantFirstName: 'Hubert',
            participantLastName: 'Parterre',
          },
        ]);
      });
    });
  });

  describe('#findOneByCampaignIdAndUserId', function () {
    let userId;
    let campaignId;

    beforeEach(async function () {
      userId = databaseBuilder.factory.buildUser().id;
      const otherUserId = databaseBuilder.factory.buildUser().id;

      campaignId = databaseBuilder.factory.buildCampaign().id;
      const otherCampaignId = databaseBuilder.factory.buildCampaign().id;

      databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        userId: otherUserId,
      });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: otherCampaignId,
        userId,
      });
      await databaseBuilder.commit();
    });

    it('should return the campaign participation found', async function () {
      // given
      const campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        userId,
      });
      await databaseBuilder.commit();

      // when
      const response = await campaignParticipationRepository.findOneByCampaignIdAndUserId({ campaignId, userId });

      // then
      expect(response).to.be.instanceOf(CampaignParticipation);
      expect(response.id).to.equal(campaignParticipation.id);
    });

    it('should return the non improved campaign participation found', async function () {
      // given
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        userId,
        isImproved: true,
      });
      const campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        userId,
      });

      await databaseBuilder.commit();

      // when
      const response = await campaignParticipationRepository.findOneByCampaignIdAndUserId({ campaignId, userId });

      // then
      expect(response).to.be.instanceOf(CampaignParticipation);
      expect(response.id).to.equal(campaignParticipation.id);
    });

    it('should include assessments found too', async function () {
      // given
      const campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId,
        userId,
      });
      const assessment = databaseBuilder.factory.buildAssessment({ campaignParticipationId: campaignParticipation.id });
      await databaseBuilder.commit();

      // when
      const response = await campaignParticipationRepository.findOneByCampaignIdAndUserId({ campaignId, userId });

      // then
      expect(response.assessments).to.have.lengthOf(1);
      expect(response.assessments[0]).to.be.instanceOf(Assessment);
      expect(response.assessments[0].id).to.equal(assessment.id);
    });

    it('should return no campaign participation', async function () {
      // when
      const response = await campaignParticipationRepository.findOneByCampaignIdAndUserId({ campaignId, userId });

      // then
      expect(response).to.equal(null);
    });
  });

  describe('#hasAssessmentParticipations', function () {
    let userId, organizationLearnerId, organizationId;

    beforeEach(async function () {
      userId = databaseBuilder.factory.buildUser().id;
      organizationId = databaseBuilder.factory.buildOrganization().id;
      organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ userId, organizationId }).id;
      await databaseBuilder.commit();
    });

    it('should return true if the user has participations to campaigns of type assement', async function () {
      // given
      const campaign = databaseBuilder.factory.buildCampaign({ type: CampaignTypes.ASSESSMENT });
      const participation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId,
        organizationLearnerId,
      });
      databaseBuilder.factory.buildAssessment({
        campaignParticipationId: participation.id,
        type: Assessment.types.CAMPAIGN,
        createdAt: participation.createdAt,
        userId,
      });
      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.equal(true);
    });

    it('should return true if the user has participations to campaigns of type exam', async function () {
      // given
      const campaign = databaseBuilder.factory.buildCampaign({ type: CampaignTypes.EXAM });
      const participation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        organizationLearnerId,
        userId,
      });
      databaseBuilder.factory.buildAssessment({
        campaignParticipationId: participation.id,
        type: Assessment.types.CAMPAIGN,
        createdAt: participation.createdAt,
        userId,
      });
      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.equal(true);
    });

    it('should return false if the user does not have participations', async function () {
      // given
      const otherUser = databaseBuilder.factory.buildUser();
      const campaign = databaseBuilder.factory.buildCampaign({ type: CampaignTypes.ASSESSMENT });
      const participation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        userId: otherUser.id,
      });
      databaseBuilder.factory.buildAssessment({
        campaignParticipationId: participation.id,
        createdAt: participation.createdAt,
        userId: otherUser.id,
        type: Assessment.types.CAMPAIGN,
      });
      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.equal(false);
    });

    it('should return false if the user does not have participations to campaigns of type assement', async function () {
      // given
      const campaign = databaseBuilder.factory.buildCampaign({ type: CampaignTypes.PROFILES_COLLECTION });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        organizationLearnerId,
        userId,
      });
      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.equal(false);
    });

    it('should return false if the user only have autonomouse-course participations', async function () {
      // given
      const organization = databaseBuilder.factory.buildOrganization({
        id: config.autonomousCourse.autonomousCoursesOrganizationId,
      });
      const otherOrganizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({
        userId,
        organizationId: organization.id,
      }).id;
      const campaign = databaseBuilder.factory.buildCampaign({
        organizationId: organization.id,
        type: CampaignTypes.ASSESSMENT,
      });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        organizationLearnerId: otherOrganizationLearnerId,
        userId,
      });
      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.equal(false);
    });

    it('should return true if the user has only anonymised participations', async function () {
      // given
      databaseBuilder.factory.campaignParticipationOverviewFactory.buildDeletedAndAnonymised({
        userId,
        organizationLearnerId,
        createdAt: new Date('2020-02-19'),
        assessmentCreatedAt: new Date('2020-02-19'),
        campaignSkills: [],
      });
      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.equal(true);
    });

    it('should return false user linked to a passage', async function () {
      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId,
        moduleId: 'azef-666',
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.PASSAGE,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      });

      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.be.false;
    });

    it('should return true user linked to a combined course', async function () {
      const campaignInCombinedCourse = databaseBuilder.factory.buildCampaign({ organizationId });

      const { id: questId } = databaseBuilder.factory.buildQuest({
        successRequirements: [
          CombinedCourseBlueprint.buildRequirementForCombinedCourse({
            campaignId: campaignInCombinedCourse.id,
          }).toDTO(),
          CombinedCourseBlueprint.buildRequirementForCombinedCourse({
            moduleId: 'eeeb4951-6f38-4467-a4ba-0c85ed71321a',
          }).toDTO(),
        ],
      });
      const combinedCourse = databaseBuilder.factory.buildCombinedCourse({
        name: 'Combinix',
        code: 'COMBINIX1',
        organizationId,
        questId,
      });
      databaseBuilder.factory.buildOrganizationLearnerParticipation({
        organizationLearnerId,
        combinedCourseId: combinedCourse.id,
        type: ORGANIZATION_LEARNER_PARTICIPATION_TYPES.COMBINED_COURSE,
        status: ORGANIZATION_LEARNER_PARTICIPATION_STATUSES.STARTED,
      });

      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.be.true;
    });

    it('should return true if at least one assessment is not linked to a combined course', async function () {
      const campaign = databaseBuilder.factory.buildCampaign({ organizationId });

      const campaignInCombinedCourse = databaseBuilder.factory.buildCampaign({ organizationId });

      const participation = databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        organizationLearnerId,
        userId,
      });
      const { id: questId2 } = databaseBuilder.factory.buildQuest({
        successRequirements: [
          CombinedCourseBlueprint.buildRequirementForCombinedCourse({
            campaignId: campaignInCombinedCourse.id,
          }).toDTO(),
        ],
      });
      databaseBuilder.factory.buildCombinedCourse({
        organizationId,
        questId: questId2,
      });

      databaseBuilder.factory.buildAssessment({
        campaignParticipationId: participation.id,
        type: Assessment.types.CAMPAIGN,
        createdAt: participation.createdAt,
        userId,
      });

      await databaseBuilder.commit();

      // when
      const result = await campaignParticipationRepository.hasAssessmentParticipations(userId);

      // then
      expect(result).to.be.true;
    });
  });

  describe('#getCodeOfLastParticipationToProfilesCollectionCampaignForUser', function () {
    let userId;
    const expectedCode = 'GOOD';

    beforeEach(async function () {
      userId = databaseBuilder.factory.buildUser().id;
      await databaseBuilder.commit();
    });

    it('should return null if there is no participations', async function () {
      // when
      const code =
        await campaignParticipationRepository.getCodeOfLastParticipationToProfilesCollectionCampaignForUser(userId);

      // then
      expect(code).to.equal(null);
    });

    it('should return null if there is no participations to share', async function () {
      // given
      const campaign = databaseBuilder.factory.buildCampaign({ type: 'PROFILES_COLLECTION' });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        status: SHARED,
        userId,
      });
      await databaseBuilder.commit();

      // when
      const code =
        await campaignParticipationRepository.getCodeOfLastParticipationToProfilesCollectionCampaignForUser(userId);

      // then
      expect(code).to.equal(null);
    });

    it('should return null if participations are deleted', async function () {
      // given
      const campaign = databaseBuilder.factory.buildCampaign({ type: 'PROFILES_COLLECTION' });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        status: STARTED,
        deletedAt: new Date(),
        userId,
      });
      await databaseBuilder.commit();

      // when
      const code =
        await campaignParticipationRepository.getCodeOfLastParticipationToProfilesCollectionCampaignForUser(userId);

      // then
      expect(code).to.equal(null);
    });

    it('should return null if there is no campaigns of type profiles collection', async function () {
      const campaign = databaseBuilder.factory.buildCampaign({ type: 'ASSESSMENT' });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        status: STARTED,
        userId,
      });
      await databaseBuilder.commit();

      // when
      const code =
        await campaignParticipationRepository.getCodeOfLastParticipationToProfilesCollectionCampaignForUser(userId);

      // then
      expect(code).to.equal(null);
    });

    it('should return null if there is no participations for the user', async function () {
      const otherUser = databaseBuilder.factory.buildUser();
      const campaign = databaseBuilder.factory.buildCampaign({ type: 'PROFILES_COLLECTION' });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        status: STARTED,
        userId: otherUser.id,
      });
      await databaseBuilder.commit();

      // when
      const code =
        await campaignParticipationRepository.getCodeOfLastParticipationToProfilesCollectionCampaignForUser(userId);

      // then
      expect(code).to.equal(null);
    });

    it('should return null if campaign is archived', async function () {
      // given
      const campaign = databaseBuilder.factory.buildCampaign({ type: 'PROFILES_COLLECTION', archivedAt: new Date() });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        status: STARTED,
        userId,
        createdAt: new Date(),
      });
      await databaseBuilder.commit();

      // when
      const code =
        await campaignParticipationRepository.getCodeOfLastParticipationToProfilesCollectionCampaignForUser(userId);

      // then
      expect(code).to.equal(null);
    });

    it('should return code of the last participation to a campaign of type PROFILES_COLLECTION for the user', async function () {
      // given
      const campaign = databaseBuilder.factory.buildCampaign({ type: 'PROFILES_COLLECTION', code: expectedCode });
      const secondCampaign = databaseBuilder.factory.buildCampaign({ type: 'PROFILES_COLLECTION', code: 'BAD' });
      const thirdCampaign = databaseBuilder.factory.buildCampaign({ type: 'PROFILES_COLLECTION', code: 'BADTOO' });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: secondCampaign.id,
        status: STARTED,
        createdAt: new Date(Date.parse('10/11/2011')),
        userId,
      });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: thirdCampaign.id,
        status: STARTED,
        userId,
        createdAt: new Date(Date.parse('11/11/2011')),
      });
      databaseBuilder.factory.buildCampaignParticipation({
        campaignId: campaign.id,
        status: STARTED,
        userId,
        createdAt: new Date(Date.parse('12/11/2011')),
      });
      await databaseBuilder.commit();

      // when
      const code =
        await campaignParticipationRepository.getCodeOfLastParticipationToProfilesCollectionCampaignForUser(userId);

      // then
      expect(code).to.equal(expectedCode);
    });
  });

  describe('#isRetrying', function () {
    let campaignId;
    let campaignParticipationId;
    let organizationId;
    let userId;

    beforeEach(async function () {
      const campaign = databaseBuilder.factory.buildCampaign();
      userId = databaseBuilder.factory.buildUser().id;
      campaignId = campaign.id;
      organizationId = campaign.organizationId;

      await databaseBuilder.commit();
    });

    context('When the user has just one participation shared', function () {
      beforeEach(async function () {
        const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ organizationId, userId }).id;
        campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          userId,
          organizationLearnerId,
          isImproved: false,
          sharedAt: new Date('2002-10-10'),
        }).id;
        await databaseBuilder.commit();
      });

      it('returns false', async function () {
        const result = await campaignParticipationRepository.isRetrying({ campaignParticipationId });
        expect(result).to.be.false;
      });
    });

    context('When the user has just one participation not shared', function () {
      beforeEach(async function () {
        const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ organizationId, userId }).id;
        campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
          userId,
          isImproved: false,
          sharedAt: null,
        }).id;
        await databaseBuilder.commit();
      });

      it('returns false', async function () {
        const result = await campaignParticipationRepository.isRetrying({ campaignParticipationId });
        expect(result).to.be.false;
      });
    });

    context('When the user has several participations but all shared', function () {
      beforeEach(async function () {
        const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ organizationId, userId }).id;
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
          userId,
          isImproved: true,
          sharedAt: new Date('2002-10-10'),
        });
        campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          organizationLearnerId,
          userId,
          isImproved: false,
          sharedAt: new Date('2002-10-10'),
        }).id;
        await databaseBuilder.commit();
      });

      it('returns false', async function () {
        const result = await campaignParticipationRepository.isRetrying({ campaignParticipationId });
        expect(result).to.be.false;
      });
    });

    context('When the user has several participations but not in the same campaign', function () {
      beforeEach(async function () {
        const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ organizationId, userId }).id;
        const otherCampaignId = databaseBuilder.factory.buildCampaign({ organizationId }).id;
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId: otherCampaignId,
          userId,
          organizationLearnerId,
          isImproved: true,
          sharedAt: new Date('2002-10-10'),
        });
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId: otherCampaignId,
          organizationLearnerId,
          userId,
          isImproved: false,
          sharedAt: null,
        });
        campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          userId,
          organizationLearnerId,
          isImproved: false,
          sharedAt: null,
        }).id;
        await databaseBuilder.commit();
      });

      it('returns false', async function () {
        const result = await campaignParticipationRepository.isRetrying({ campaignParticipationId });
        expect(result).to.be.false;
      });
    });

    context('When the user is retrying the campaign', function () {
      beforeEach(async function () {
        const organizationLearnerId = databaseBuilder.factory.buildOrganizationLearner({ organizationId, userId }).id;
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          userId,
          organizationLearnerId,
          isImproved: true,
          sharedAt: new Date('2002-10-10'),
        });
        campaignParticipationId = databaseBuilder.factory.buildCampaignParticipation({
          campaignId,
          userId,
          organizationLearnerId,
          isImproved: false,
          sharedAt: null,
        }).id;
        await databaseBuilder.commit();
      });

      it('returns true', async function () {
        const result = await campaignParticipationRepository.isRetrying({ campaignParticipationId });
        expect(result).to.be.true;
      });
    });
  });

  describe('#getSharedParticipationIds', function () {
    context('no shared participation', function () {
      it('should return an empty array', async function () {
        // given
        const participation = databaseBuilder.factory.buildCampaignParticipation({
          status: CampaignParticipationStatuses.STARTED,
        });
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId: participation.campaignId,
          status: CampaignParticipationStatuses.STARTED,
        });
        await databaseBuilder.commit();
        // given
        // when
        const result = await campaignParticipationRepository.getSharedParticipationIds(participation.campaignId);

        // then
        expect(result).to.be.empty;
      });
    });

    context('with participation in another campaign', function () {
      it('should return an empty array', async function () {
        // given
        const campaign1 = databaseBuilder.factory.buildCampaign();
        const campaign2 = databaseBuilder.factory.buildCampaign();
        databaseBuilder.factory.buildCampaignParticipation({
          campaignId: campaign1.id,
          status: CampaignParticipationStatuses.SHARED,
        });

        await databaseBuilder.commit();
        // given
        // when
        const result = await campaignParticipationRepository.getSharedParticipationIds(campaign2.id);

        // then
        expect(result).to.be.empty;
      });
    });

    context('with improved shared participation', function () {
      it('should return only not improved participation ', async function () {
        // given
        const improvedParticipation = databaseBuilder.factory.buildCampaignParticipation({
          status: CampaignParticipationStatuses.SHARED,
          isImproved: true,
        });
        const participation = databaseBuilder.factory.buildCampaignParticipation({
          campaignId: improvedParticipation.campaignId,
          status: CampaignParticipationStatuses.SHARED,
          userId: improvedParticipation.userId,
          organizationLearnerId: improvedParticipation.organizationLearnerId,
        });
        await databaseBuilder.commit();
        // when
        const result = await campaignParticipationRepository.getSharedParticipationIds(participation.campaignId);

        // then
        expect(result).lengthOf(1);
        expect(result[0]).equal(participation.id);
      });
    });
  });
});
