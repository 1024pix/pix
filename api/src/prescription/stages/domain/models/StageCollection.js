/**
 * Stages are sorted as:
 * 1. zero stage (level or threshold equal to 0)
 * 2. first skill stage
 * 3. other stages, by level or threshold ascending, then by targetProfileId
 *
 * @param {Stage} a
 * @param {Stage} b
 * @returns {number}
 */
const compareStages = (a, b) => {
  const rankDifference = a.rank - b.rank;
  if (rankDifference !== 0) return rankDifference;

  const levelOrThresholdDifference = a.levelOrThreshold - b.levelOrThreshold;
  if (levelOrThresholdDifference !== 0) return levelOrThresholdDifference;

  return a.targetProfileId - b.targetProfileId;
};

class StageCollection {
  constructor({ campaignId, stages }) {
    this._id = campaignId;

    this._stages = stages.toSorted(compareStages);
    this._totalStages = this._stages.length;
  }

  get hasStage() {
    return this._totalStages > 0;
  }

  get stages() {
    return this._stages;
  }

  get totalStages() {
    return this._totalStages;
  }

  getReachedStageIndex(validatedSkillCount, masteryPercentage) {
    let reachedStageIndex;
    if (validatedSkillCount === 0) {
      return 0;
    } else {
      this._stages.forEach(({ threshold, isFirstSkill }, index) => {
        if (isFirstSkill || threshold <= masteryPercentage) {
          reachedStageIndex = index;
        }
      });
    }
    return reachedStageIndex;
  }

  getReachedStage(validatedSkillCount, masteryPercentage) {
    if (!this.hasStage)
      return {
        id: null,
        totalStage: null,
        reachedStage: null,
        prescriberTitle: null,
        prescriberDescription: null,
      };

    const reachedStageIndex = this.getReachedStageIndex(validatedSkillCount, masteryPercentage);
    const reachedStage = this._stages[reachedStageIndex];

    return {
      id: reachedStage.id,
      title: reachedStage.title,
      message: reachedStage.message,
      prescriberTitle: reachedStage.prescriberTitle,
      prescriberDescription: reachedStage.prescriberDescription,
      totalStage: this._totalStages,
      reachedStage: reachedStageIndex + 1,
    };
  }
}
export { StageCollection };
