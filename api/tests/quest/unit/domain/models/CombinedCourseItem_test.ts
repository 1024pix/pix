import { expect } from 'chai';

import { COMBINED_COURSE_ITEM_TYPES } from '../../../../../src/quest/domain/constants.js';
import {
  CampaignCombinedCourseItem,
  ModuleCombinedCourseItem,
  TrainingCombinedCourseItem,
} from '../../../../../src/quest/domain/models/combined-course-participations/value-objects/CombinedCourseItem.ts';

describe('Quest | Unit | Domain | Models | CombinedCourseItem', function () {
  describe('TrainingCombinedCourseItem', function () {
    it('should return a model with the given parameters', function () {
      // when
      const item = new TrainingCombinedCourseItem({
        id: 1,
        title: 'title',
        reference: 'reference',
        participationStatus: 'STARTED',
        duration: 10,
        image: 'image',
        isLocked: false,
      });

      // then
      expect(item.id).to.equal(1);
      expect(item.title).to.equal('title');
      expect(item.reference).to.equal('reference');
      expect(item.type).to.equal(COMBINED_COURSE_ITEM_TYPES.FORMATION);
      expect(item.participationStatus).to.equal('STARTED');
      expect(item.duration).to.equal(10);
      expect(item.image).to.equal('image');
      expect(item.isLocked).to.equal(false);
    });
  });

  describe('CampaignCombinedCourseItem', function () {
    it('should apply default values for isLocked, masteryRate, totalStagesCount, isDiagnostic and validatedStagesCount', function () {
      // when
      const item = new CampaignCombinedCourseItem({
        id: 1,
        reference: 1,
      });

      // then
      expect(item.isLocked).to.equal(true);
      expect(item.masteryRate).to.equal(null);
      expect(item.totalStagesCount).to.equal(null);
      expect(item.validatedStagesCount).to.equal(null);
      expect(item.isDiagnostic).to.equal(false);
      expect(item.type).to.equal(COMBINED_COURSE_ITEM_TYPES.CAMPAIGN);
    });
  });
  describe('ModuleCombinedCourseItem', function () {
    it('should set shortId and type at MODULE', function () {
      // when
      const item = new ModuleCombinedCourseItem({
        id: 1,
        reference: 'module-id-1',
        shortId: 'short-1',
        level: 'novice',
        description: 'description',
        objectives: ['objective1'],
        combinedCourseCode: 'combined-code',
      });

      // then
      expect(item.shortId).to.equal('short-1');
      expect(item.type).to.equal(COMBINED_COURSE_ITEM_TYPES.MODULE);
      expect(item.combinedCourseCode).to.equal('combined-code');
    });
  });
});
