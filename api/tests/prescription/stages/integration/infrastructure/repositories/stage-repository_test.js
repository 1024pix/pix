import { expect } from 'chai';

import { Stage } from '../../../../../../src/prescription/stages/domain/models/Stage.js';
import { StageCollection } from '../../../../../../src/prescription/stages/domain/models/StageCollection.js';
import {
  get,
  getByCampaignId,
  getByCampaignIds,
  getByCampaignParticipationId,
  getByTargetProfileIds,
  saveAll,
  update,
} from '../../../../../../src/prescription/stages/infrastructure/repositories/stage-repository.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Integration | Repository | Stage Acquisition', function () {
  describe('get', function () {
    it('returns a stage for a given id', async function () {
      // given
      const stage1 = databaseBuilder.factory.buildStage({ id: 1 });
      databaseBuilder.factory.buildStage({ id: 2 });
      await databaseBuilder.commit();

      // when
      const stage = await get(1);

      // then
      expect(stage).to.be.instanceOf(Stage);
      expect(stage).to.deep.equal(stage1);
    });

    context('when the stage does not exist', function () {
      it('throws a not found message error', async function () {
        // given
        databaseBuilder.factory.buildStage({ id: 1 });
        await databaseBuilder.commit();

        // when
        const notExistingStageId = 9999;
        const error = await catchErr(get)(notExistingStageId);

        // then
        expect(error).to.be.instanceOf(NotFoundError);
        expect(error.message).to.equal('Erreur, palier introuvable');
      });
    });
  });

  describe('getByCampaignIds', function () {
    let campaigns;
    let stages;

    beforeEach(async function () {
      campaigns = [databaseBuilder.factory.buildCampaign(), databaseBuilder.factory.buildCampaign()];
      stages = [
        databaseBuilder.factory.buildStage({ targetProfileId: campaigns[0].targetProfileId, threshold: 10 }),
        databaseBuilder.factory.buildStage({ targetProfileId: campaigns[0].targetProfileId, threshold: 0 }),
        databaseBuilder.factory.buildStage({ targetProfileId: campaigns[1].targetProfileId, threshold: 20 }),
        databaseBuilder.factory.buildStage({ targetProfileId: campaigns[1].targetProfileId, threshold: 10 }),
        databaseBuilder.factory.buildStage({ targetProfileId: campaigns[1].targetProfileId, threshold: 0 }),
      ];

      await databaseBuilder.commit();
    });

    it('returns a StageCollection', async function () {
      const result = await getByCampaignIds(campaigns.map((campaign) => campaign.id));
      expect(result).to.be.instanceof(StageCollection);
    });

    it('returns the expected stages', async function () {
      const result = await getByCampaignIds(campaigns.map((campaign) => campaign.id));
      expect(result.totalStages).to.equal(5);
    });

    it('sorts stages by threshold', async function () {
      const result = await getByCampaignIds(campaigns.map((campaign) => campaign.id));
      expect(result.stages[4].id).to.deep.equal(stages[2].id);
    });

    it('sorts stages by threshold ordered as zero stage, first skill stage, then others', async function () {
      // given
      const firstSkillStage = databaseBuilder.factory.buildStage.firstSkill({
        targetProfileId: campaigns[1].targetProfileId,
      });
      await databaseBuilder.commit();

      // when
      const result = await getByCampaignIds(campaigns.map((campaign) => campaign.id));

      // then
      expect(result.stages[0].id).to.deep.equal(stages[1].id);
      expect(result.stages[1].id).to.deep.equal(stages[4].id);
      expect(result.stages[2].id).to.deep.equal(firstSkillStage.id);
      expect(result.stages[3].id).to.deep.equal(stages[0].id);
      expect(result.stages[4].id).to.deep.equal(stages[3].id);
      expect(result.stages[5].id).to.deep.equal(stages[2].id);
    });
  });

  describe('getByCampaignId', function () {
    let campaign;
    let zeroStage, firstSkillStage, level1Stage, level2Stage;

    beforeEach(async function () {
      campaign = databaseBuilder.factory.buildCampaign();

      level1Stage = databaseBuilder.factory.buildStage({ targetProfileId: campaign.targetProfileId, level: 1 });
      level2Stage = databaseBuilder.factory.buildStage({ targetProfileId: campaign.targetProfileId, level: 2 });
      zeroStage = databaseBuilder.factory.buildStage.withLevel.zero({ targetProfileId: campaign.targetProfileId });
      await databaseBuilder.commit();
    });

    it('returns a StageCollection', async function () {
      const result = await getByCampaignId(campaign.id);
      expect(result).to.be.instanceof(StageCollection);
    });

    it('returns the expected stages', async function () {
      const result = await getByCampaignId(campaign.id);
      expect(result.totalStages).to.equal(3);
    });

    it('sorts stages by level ordered as zero stage, first skill stage, then others', async function () {
      // given
      firstSkillStage = databaseBuilder.factory.buildStage.firstSkill({ targetProfileId: campaign.targetProfileId });
      await databaseBuilder.commit();

      // when
      const result = await getByCampaignId(campaign.id);

      // then
      expect(result.stages[0].id).to.deep.equal(zeroStage.id);
      expect(result.stages[1].id).to.deep.equal(firstSkillStage.id);
      expect(result.stages[2].id).to.deep.equal(level1Stage.id);
      expect(result.stages[3].id).to.deep.equal(level2Stage.id);
    });
  });

  describe('getByCampaignParticipationId', function () {
    let campaign;
    let stages;
    let campaignParticipation;

    beforeEach(async function () {
      campaign = databaseBuilder.factory.buildCampaign();
      stages = [
        databaseBuilder.factory.buildStage({ targetProfileId: campaign.targetProfileId, threshold: 40 }),
        databaseBuilder.factory.buildStage({ targetProfileId: campaign.targetProfileId, threshold: 0 }),
        databaseBuilder.factory.buildStage({ targetProfileId: campaign.targetProfileId, threshold: 20 }),
      ];
      campaignParticipation = databaseBuilder.factory.buildCampaignParticipation({ campaignId: campaign.id });

      await databaseBuilder.commit();
    });

    it('returns a StageCollection', async function () {
      const result = await getByCampaignParticipationId(campaignParticipation.id);
      expect(result).to.be.instanceof(StageCollection);
    });

    it('returns the expected stages', async function () {
      const result = await getByCampaignParticipationId(campaignParticipation.id);
      expect(result.stages).to.have.deep.members(stages);
    });

    it('sorts stages by threshold', async function () {
      const result = await getByCampaignParticipationId(campaignParticipation.id);
      expect(result.stages[0].id).to.equal(stages[1].id);
    });

    it('sorts stages by threshold ordered as zero stage, first skill stage, then others', async function () {
      // given
      const firstSkillStage = databaseBuilder.factory.buildStage.firstSkill({
        targetProfileId: campaign.targetProfileId,
      });
      await databaseBuilder.commit();

      // when
      const result = await getByCampaignParticipationId(campaignParticipation.id);

      // then
      expect(result.stages[0].id).to.deep.equal(stages[1].id);
      expect(result.stages[1].id).to.deep.equal(firstSkillStage.id);
      expect(result.stages[2].id).to.deep.equal(stages[2].id);
      expect(result.stages[3].id).to.deep.equal(stages[0].id);
    });
  });

  describe('getByTargetProfileIds', function () {
    let targetProfile1;
    let targetProfile2;
    let stages;

    beforeEach(async function () {
      targetProfile1 = databaseBuilder.factory.buildTargetProfile();
      targetProfile2 = databaseBuilder.factory.buildTargetProfile();

      stages = [
        databaseBuilder.factory.buildStage({ targetProfileId: targetProfile1.id, threshold: 40 }),
        databaseBuilder.factory.buildStage({ targetProfileId: targetProfile1.id, threshold: 0 }),

        databaseBuilder.factory.buildStage({ targetProfileId: targetProfile2.id, threshold: 0 }),
        databaseBuilder.factory.buildStage({ targetProfileId: targetProfile2.id, threshold: 30 }),
        databaseBuilder.factory.buildStage({ targetProfileId: targetProfile2.id, threshold: 40 }),
      ];

      await databaseBuilder.commit();
    });

    it('returns a StageCollection', async function () {
      const result = await getByTargetProfileIds([targetProfile1.id, targetProfile2.id]);
      expect(result).to.be.instanceof(StageCollection);
    });

    it('returns the expected stages', async function () {
      const result = await getByTargetProfileIds([targetProfile1.id, targetProfile2.id]);
      expect(result.stages).to.have.deep.members(stages);
    });
  });

  describe('update', function () {
    it('updates the stage', async function () {
      // given
      const stage = databaseBuilder.factory.buildStage({
        level: 1,
        title: 'Initial title',
        message: 'Initial message',
        prescriberTitle: 'Initial prescriber title',
        prescriberDescription: 'Initial prescriber description',
      });
      const anotherStage = databaseBuilder.factory.buildStage();

      await databaseBuilder.commit();

      const payload = {
        id: stage.id,
        attributesToUpdate: {
          level: 3,
          title: 'New title',
          message: 'New message',
          prescriberTitle: 'New prescriber title',
          prescriberDescription: 'New prescriber description',
        },
      };

      // when
      const updatedStage = await update(payload);

      // then
      expect(updatedStage).to.be.instanceOf(Stage);
      expect(updatedStage.level).equal(payload.attributesToUpdate.level);
      expect(updatedStage.title).equal(payload.attributesToUpdate.title);
      expect(updatedStage.message).equal(payload.attributesToUpdate.message);
      expect(updatedStage.prescriberTitle).equal(payload.attributesToUpdate.prescriberTitle);
      expect(updatedStage.prescriberDescription).equal(payload.attributesToUpdate.prescriberDescription);
      expect(anotherStage.title).to.not.equal(payload.attributesToUpdate.title);
    });
  });

  describe('saveAll', function () {
    it('saves all stages', async function () {
      // given
      const { id: targetProfileId } = databaseBuilder.factory.buildTargetProfile();
      const { id: secondTargetProfileId } = databaseBuilder.factory.buildTargetProfile();
      await databaseBuilder.commit();

      const stagesToSave = [
        domainBuilder.buildStage({ id: 1, title: 'Stage 1', targetProfileId }),
        domainBuilder.buildStage({ id: 2, title: 'Stage 2', targetProfileId }),
        domainBuilder.buildStage({ id: 3, title: 'Stage 2', targetProfileId: secondTargetProfileId }),
      ];

      // when
      const savedStages = await saveAll(stagesToSave);

      // then
      expect(savedStages).to.be.instanceOf(StageCollection);
      expect(savedStages.stages[0]).to.be.instanceOf(Stage);
      expect(savedStages.totalStages).to.equal(3);
    });
  });
});
