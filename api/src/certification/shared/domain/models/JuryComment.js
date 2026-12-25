import { assertEnumValue } from '../../../../shared/domain/models/asserts.js';

/**
 * @typedef {string} JuryCommentContext
 * @readonly
 * @enum {JuryCommentContext}
 */
const JuryCommentContexts = Object.freeze({
  CANDIDATE: 'candidate',
  ORGANIZATION: 'organization',
});

/**
 * @typedef {string} AutoJuryCommentKey
 * @readonly
 * @enum {AutoJuryCommentKey}
 */
const AutoJuryCommentKeys = Object.freeze({
  FRAUD: 'FRAUD',
  CANCELLED_DUE_TO_NEUTRALIZATION: 'CANCELLED_DUE_TO_NEUTRALIZATION',
  CANCELLED_BY_JURY: 'CANCELLED_BY_JURY',
  REJECTED_DUE_TO_LACK_OF_ANSWERS: 'REJECTED_DUE_TO_LACK_OF_ANSWERS',
  REJECTED_DUE_TO_INSUFFICIENT_CORRECT_ANSWERS: 'REJECTED_DUE_TO_INSUFFICIENT_CORRECT_ANSWERS',
  REJECTED_DUE_TO_ZERO_PIX_SCORE: 'REJECTED_DUE_TO_ZERO_PIX_SCORE',
  CANCELLED_DUE_TO_LACK_OF_ANSWERS_FOR_TECHNICAL_REASON: 'CANCELLED_DUE_TO_LACK_OF_ANSWERS_FOR_TECHNICAL_REASON',
  LOWER_LEVEL_COMPLEMENTARY_CERTIFICATION_ACQUIRED: 'LOWER_LEVEL_COMPLEMENTARY_CERTIFICATION_ACQUIRED',
  REJECTED_EDU_NOT_ELIGIBLE: 'REJECTED_EDU_NOT_ELIGIBLE',
  REJECTED_PIX_PLUS_NOT_OBTAINED: 'REJECTED_PIX_PLUS_NOT_OBTAINED',
});

class JuryComment {
  /**
   * @param {object} props
   * @param {AutoJuryCommentKey} [props.commentByAutoJury]
   * @param {string | null} [props.fallbackComment]
   * @param {JuryCommentContext} props.context mandatory if AutoJuryCommentKeys given
   */
  constructor({ commentByAutoJury, fallbackComment, context }) {
    this.commentByAutoJury = AutoJuryCommentKeys[commentByAutoJury];

    if (this.commentByAutoJury) {
      assertEnumValue(JuryCommentContexts, context);
      this.context = context;
    }

    this.fallbackComment = fallbackComment;
  }

  /**
   * @param {(key: string) => string} translate
   * @returns {string | undefined}
   */
  getComment(translate) {
    return this.#shouldBeTranslated() ? translate(this.#getKeyToTranslate()) : this.fallbackComment;
  }

  clone() {
    return new JuryComment({
      commentByAutoJury: this.commentByAutoJury,
      fallbackComment: this.fallbackComment,
      context: this.context,
    });
  }

  #getKeyToTranslate() {
    return `jury.comment.${this.commentByAutoJury}.${this.context}`;
  }

  #shouldBeTranslated() {
    return !!this.commentByAutoJury;
  }
}

export { AutoJuryCommentKeys, JuryComment, JuryCommentContexts };
