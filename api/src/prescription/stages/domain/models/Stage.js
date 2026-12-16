import { InvalidStageError } from '../errors.js';

const ZERO_STAGE_RANK = 0;
const FIRST_SKILL_STAGE_RANK = 1;
const OTHER_STAGE_RANK = 2;

class Stage {
  /**
   * @param {number} id
   * @param {string} title
   * @param {string} message
   * @param {number|undefined} threshold
   * @param {number|undefined} level
   * @param {string} prescriberTitle
   * @param {string} prescriberDescription
   * @param {number} targetProfileId
   * @param {boolean} isFirstSkill
   */
  constructor({
    id,
    isFirstSkill,
    level,
    message,
    prescriberDescription,
    prescriberTitle,
    targetProfileId,
    threshold,
    title,
  } = {}) {
    if (level != null && threshold != null) {
      throw new InvalidStageError('Un palier ne peut pas avoir à la fois un niveau et un seuil.');
    }

    this.id = id;
    this.isFirstSkill = isFirstSkill;
    this.level = level;
    this.message = message;
    this.prescriberDescription = prescriberDescription;
    this.prescriberTitle = prescriberTitle;
    this.targetProfileId = targetProfileId;
    this.threshold = threshold;
    this.title = title;
  }

  /**
   * @returns {boolean}
   */
  get isZeroStage() {
    return this.level === 0 || this.threshold === 0;
  }

  /**
   * Stage can be defined by stage or threshold.
   *
   * @returns {boolean}
   */
  get isLevelStage() {
    return Boolean(this.level);
  }

  /**
   * Stage is defined either by a level or by a threshold.
   *
   * @returns {number|null}
   */
  get levelOrThreshold() {
    return this.level ?? this.threshold ?? null;
  }

  /**
   * Position of the stage category when sorting stages:
   * zero stage first, then first skill stage, then other stages.
   *
   * @returns {number}
   */
  get rank() {
    if (this.levelOrThreshold === 0) return ZERO_STAGE_RANK;
    if (this.isFirstSkill) return FIRST_SKILL_STAGE_RANK;
    return OTHER_STAGE_RANK;
  }

  /**
   * Used to convert level into threshold.
   *
   * @param {number} value
   */
  setThreshold(value) {
    this.level = undefined;
    this.threshold = value;
  }
}

export { Stage };
