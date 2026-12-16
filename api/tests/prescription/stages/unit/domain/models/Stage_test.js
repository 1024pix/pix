import { expect } from 'chai';

import { InvalidStageError } from '../../../../../../src/prescription/stages/domain/errors.js';
import { Stage } from '../../../../../../src/prescription/stages/domain/models/Stage.js';
import { catchErrSync } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | Domain | Models | Stage', function () {
  describe('#constructor', function () {
    it('throws an InvalidStageError when both level and threshold are defined', function () {
      // when
      const error = catchErrSync(() => new Stage({ level: 3, threshold: 45 }))();

      // then
      expect(error).to.be.instanceOf(InvalidStageError);
      expect(error.message).to.equal('Un palier ne peut pas avoir à la fois un niveau et un seuil.');
    });
  });

  describe('#isZeroStage', function () {
    it('returns true when level is 0', function () {
      const stage = new Stage({ level: 0, threshold: null });

      expect(stage.isZeroStage).to.be.true;
    });

    it('returns true when threshold is 0', function () {
      const stage = new Stage({ level: null, threshold: 0 });

      expect(stage.isZeroStage).to.be.true;
    });

    it('returns false when neither level nor threshold is 0', function () {
      const stage = new Stage({ level: 2, threshold: null });

      expect(stage.isZeroStage).to.be.false;
    });
  });

  describe('#isLevelStage', function () {
    it('returns true when level is defined', function () {
      const stage = new Stage({ level: 3, threshold: null });

      expect(stage.isLevelStage).to.be.true;
    });

    it('returns false when level is not defined', function () {
      const stage = new Stage({ level: null, threshold: 30 });

      expect(stage.isLevelStage).to.be.false;
    });
  });

  describe('#levelOrThreshold', function () {
    it('returns level when level is defined', function () {
      const stage = new Stage({ level: 3, threshold: null });

      expect(stage.levelOrThreshold).to.equal(3);
    });

    it('returns threshold when level is not defined', function () {
      const stage = new Stage({ level: null, threshold: 45 });

      expect(stage.levelOrThreshold).to.equal(45);
    });

    it('returns null when neither level nor threshold is defined', function () {
      const stage = new Stage({ level: null, threshold: null, isFirstSkill: true });

      expect(stage.levelOrThreshold).to.be.null;
    });
  });

  describe('#rank', function () {
    it('returns 0 for a zero stage defined by threshold', function () {
      const stage = new Stage({ level: null, threshold: 0, isFirstSkill: false });

      expect(stage.rank).to.equal(0);
    });

    it('returns 0 for a zero stage defined by level', function () {
      const stage = new Stage({ level: 0, threshold: null, isFirstSkill: false });

      expect(stage.rank).to.equal(0);
    });

    it('returns 1 for a first skill stage', function () {
      const stage = new Stage({ level: null, threshold: null, isFirstSkill: true });

      expect(stage.rank).to.equal(1);
    });

    it('returns 2 for a stage defined by threshold', function () {
      const stage = new Stage({ level: null, threshold: 50, isFirstSkill: false });

      expect(stage.rank).to.equal(2);
    });

    it('returns 2 for a stage defined by level', function () {
      const stage = new Stage({ level: 3, threshold: null, isFirstSkill: false });

      expect(stage.rank).to.equal(2);
    });
  });

  describe('#setThreshold', function () {
    it('converts a level stage into a threshold stage', function () {
      const stage = new Stage({ level: 3, threshold: null });

      stage.setThreshold(40);

      expect(stage.level).to.be.undefined;
      expect(stage.threshold).to.equal(40);
      expect(stage.isLevelStage).to.be.false;
    });
  });
});
