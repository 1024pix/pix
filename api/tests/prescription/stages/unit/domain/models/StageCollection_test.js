import { expect } from 'chai';

import { StageCollection } from '../../../../../../src/prescription/stages/domain/models/StageCollection.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Domain | Models | StageCollection', function () {
  context('constructor', function () {
    it('sorts threshold stages as zero stage, first skill stage, then others by threshold', function () {
      // given
      const stages = [
        { id: 1, threshold: 80, level: null, isFirstSkill: false },
        { id: 2, threshold: null, level: null, isFirstSkill: true },
        { id: 3, threshold: 20, level: null, isFirstSkill: false },
        { id: 4, threshold: 0, level: null, isFirstSkill: false },
      ].map((stage) => domainBuilder.buildStage(stage));

      // when
      const stageCollection = new StageCollection({ stages });

      // then
      expect(stageCollection.stages.map(({ id }) => id)).to.deep.equal([4, 2, 3, 1]);
    });

    it('sorts level stages as zero stage, first skill stage, then others by level', function () {
      // given
      const stages = [
        { id: 1, threshold: null, level: 5, isFirstSkill: false },
        { id: 2, threshold: null, level: 2, isFirstSkill: false },
        { id: 3, threshold: null, level: null, isFirstSkill: true },
        { id: 4, threshold: null, level: 0, isFirstSkill: false },
      ].map((stage) => domainBuilder.buildStage(stage));

      // when
      const stageCollection = new StageCollection({ stages });

      // then
      expect(stageCollection.stages.map(({ id }) => id)).to.deep.equal([4, 3, 2, 1]);
    });

    it('sorts by level rather than by computed threshold when level is defined', function () {
      // given
      const stages = [
        { id: 1, threshold: 10, level: 3, isFirstSkill: false },
        { id: 2, threshold: 40, level: 1, isFirstSkill: false },
      ].map((stage) => domainBuilder.buildStage(stage));

      // when
      const stageCollection = new StageCollection({ stages });

      // then
      expect(stageCollection.stages.map(({ id }) => id)).to.deep.equal([2, 1]);
    });

    it('sorts stages with same level or threshold by targetProfileId', function () {
      // given
      const stages = [
        { id: 1, threshold: 50, level: null, isFirstSkill: false, targetProfileId: 2 },
        { id: 2, threshold: 50, level: null, isFirstSkill: false, targetProfileId: 1 },
      ].map((stage) => domainBuilder.buildStage(stage));

      // when
      const stageCollection = new StageCollection({ stages });

      // then
      expect(stageCollection.stages.map(({ id }) => id)).to.deep.equal([2, 1]);
    });

    it('does not mutate given stages', function () {
      // given
      const stages = [
        { id: 1, threshold: 80 },
        { id: 2, threshold: 0 },
      ].map((stage) => domainBuilder.buildStage(stage));

      // when
      new StageCollection({ stages });

      // then
      expect(stages.map(({ id }) => id)).to.deep.equal([1, 2]);
    });
  });

  context('getReachedStageIndex', function () {
    context('When stage collection has no first skill stage', function () {
      let stageCollection;

      beforeEach(function () {
        const campaignId = 18;
        const stages = [
          {
            id: 0,
            threshold: 0,
            title: 'Palier 0',
            message: 'Message palier 0',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 1,
            threshold: 50,
            title: 'Palier 1',
            message: 'Message palier 1',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 2,
            threshold: 80,
            title: 'Palier 2',
            message: 'Message palier 2',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
        ].map((stage) => domainBuilder.buildStage(stage));

        stageCollection = new StageCollection({ id: campaignId, stages });
      });

      it('should return reached first stage', function () {
        //given
        const masteryPercentage = 0;
        const validatedSkillCount = 0;
        // when
        const reachedStageIndex = stageCollection.getReachedStageIndex(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStageIndex).to.equal(0);
      });

      it('should return reached second stage', function () {
        //given
        const masteryPercentage = 50;
        const validatedSkillCount = 9;
        // when
        const reachedStageIndex = stageCollection.getReachedStageIndex(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStageIndex).to.equal(1);
      });

      it('should return reached third stage', function () {
        //given
        const masteryPercentage = 95;
        const validatedSkillCount = 28;
        // when
        const reachedStageIndex = stageCollection.getReachedStageIndex(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStageIndex).to.equal(2);
      });
    });

    context('When stage collection has first skill stage', function () {
      let stageCollection;

      beforeEach(function () {
        const campaignId = 18;
        const stages = [
          {
            id: 0,
            threshold: 0,
            isFirstSkill: false,
            title: 'Palier 0',
            message: 'Message palier 0',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 2,
            threshold: 50,
            isFirstSkill: false,
            title: 'Palier 1',
            message: 'Message palier 1',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 3,
            threshold: 80,
            isFirstSkill: false,
            title: 'Palier 2',
            message: 'Message palier 2',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 1,
            threshold: null,
            isFirstSkill: true,
            title: 'Palier 1er Acquis',
            message: 'Message palier 1er Acquis',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
        ].map((stage) => domainBuilder.buildStage(stage));

        stageCollection = new StageCollection({ id: campaignId, stages });
      });

      it('should return reached first stage', function () {
        //given
        const masteryPercentage = 0;
        const validatedSkillCount = 0;
        // when
        const reachedStageIndex = stageCollection.getReachedStageIndex(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStageIndex).to.equal(0);
      });

      it('should return reached first skill stage (which is second stage)', function () {
        //given
        const masteryPercentage = 25;
        const validatedSkillCount = 2;
        // when
        const reachedStageIndex = stageCollection.getReachedStageIndex(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStageIndex).to.equal(1);
      });

      it('should return reached third stage', function () {
        //given
        const masteryPercentage = 50;
        const validatedSkillCount = 9;
        // when
        const reachedStageIndex = stageCollection.getReachedStageIndex(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStageIndex).to.equal(2);
      });

      it('should return reached fourth stage', function () {
        //given
        const masteryPercentage = 95;
        const validatedSkillCount = 28;
        // when
        const reachedStageIndex = stageCollection.getReachedStageIndex(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStageIndex).to.equal(3);
      });
    });
  });

  context('getReachedStage', function () {
    context('When stage collection has no first skill stage', function () {
      let stageCollection;

      beforeEach(function () {
        const campaignId = 18;
        const stages = [
          {
            id: 0,
            threshold: 0,
            title: 'Palier 0',
            message: 'Message palier 0',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 1,
            threshold: 50,
            title: 'Palier 1',
            message: 'Message palier 1',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 2,
            threshold: 80,
            title: 'Palier 2',
            message: 'Message palier 2',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
        ].map((stage) => domainBuilder.buildStage(stage));

        stageCollection = new StageCollection({ id: campaignId, stages });
      });

      it('should return reached first stage', function () {
        //given
        const masteryPercentage = 0;
        const validatedSkillCount = 0;
        // when
        const reachedStage = stageCollection.getReachedStage(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStage).to.deep.equal({
          id: 0,
          title: 'Palier 0',
          message: 'Message palier 0',
          prescriberDescription: 'yolo',
          prescriberTitle: 'coucou',
          totalStage: 3,
          reachedStage: 1,
        });
      });

      it('should return reached second stage', function () {
        //given
        const masteryPercentage = 50;
        const validatedSkillCount = 9;
        // when
        const reachedStage = stageCollection.getReachedStage(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStage).to.deep.equal({
          id: 1,
          title: 'Palier 1',
          message: 'Message palier 1',
          prescriberDescription: 'yolo',
          prescriberTitle: 'coucou',
          totalStage: 3,
          reachedStage: 2,
        });
      });

      it('should return reached third stage', function () {
        //given
        const masteryPercentage = 95;
        const validatedSkillCount = 28;
        // when
        const reachedStage = stageCollection.getReachedStage(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStage).to.deep.equal({
          id: 2,
          title: 'Palier 2',
          message: 'Message palier 2',
          prescriberDescription: 'yolo',
          prescriberTitle: 'coucou',
          totalStage: 3,
          reachedStage: 3,
        });
      });
    });

    context('When stage collection has first skill stage', function () {
      let stageCollection;

      beforeEach(function () {
        const campaignId = 18;
        const stages = [
          {
            id: 0,
            threshold: 0,
            isFirstSkill: false,
            title: 'Palier 0',
            message: 'Message palier 0',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 2,
            threshold: 50,
            isFirstSkill: false,
            title: 'Palier 1',
            message: 'Message palier 1',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 3,
            threshold: 80,
            isFirstSkill: false,
            title: 'Palier 2',
            message: 'Message palier 2',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
          {
            id: 1,
            threshold: null,
            isFirstSkill: true,
            title: 'Palier 1er Acquis',
            message: 'Message palier 1er Acquis',
            prescriberDescription: 'yolo',
            prescriberTitle: 'coucou',
          },
        ].map((stage) => domainBuilder.buildStage(stage));

        stageCollection = new StageCollection({ id: campaignId, stages });
      });

      it('should return reached first stage', function () {
        //given
        const masteryPercentage = 0;
        const validatedSkillCount = 0;
        // when
        const reachedStage = stageCollection.getReachedStage(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStage).to.deep.equal({
          id: 0,
          title: 'Palier 0',
          message: 'Message palier 0',
          prescriberDescription: 'yolo',
          prescriberTitle: 'coucou',
          totalStage: 4,
          reachedStage: 1,
        });
      });

      it('should return reached first skill stage (which is second stage)', function () {
        //given
        const masteryPercentage = 25;
        const validatedSkillCount = 2;
        // when
        const reachedStage = stageCollection.getReachedStage(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStage).to.deep.equal({
          id: 1,
          title: 'Palier 1er Acquis',
          message: 'Message palier 1er Acquis',
          prescriberDescription: 'yolo',
          prescriberTitle: 'coucou',
          totalStage: 4,
          reachedStage: 2,
        });
      });

      it('should return reached third stage', function () {
        //given
        const masteryPercentage = 50;
        const validatedSkillCount = 9;
        // when
        const reachedStage = stageCollection.getReachedStage(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStage).to.deep.equal({
          id: 2,
          title: 'Palier 1',
          message: 'Message palier 1',
          prescriberDescription: 'yolo',
          prescriberTitle: 'coucou',
          totalStage: 4,
          reachedStage: 3,
        });
      });

      it('should return reached fourth stage', function () {
        //given
        const masteryPercentage = 95;
        const validatedSkillCount = 28;
        // when
        const reachedStage = stageCollection.getReachedStage(validatedSkillCount, masteryPercentage);
        //then
        expect(reachedStage).to.deep.equal({
          id: 3,
          title: 'Palier 2',
          message: 'Message palier 2',
          prescriberDescription: 'yolo',
          prescriberTitle: 'coucou',
          totalStage: 4,
          reachedStage: 4,
        });
      });
    });
  });
});
