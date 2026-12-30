import Model, { attr, hasMany } from '@warp-drive/legacy/model';

export default class Correction extends Model {
  // attributes
  @attr('string') solution;
  @attr('string') solutionToDisplay;
  @attr('string') hint;
  @attr('array') answersEvaluation;
  @attr('array') solutionsWithoutGoodAnswers;

  // includes
  @hasMany('tutorial', { async: false, inverse: null }) tutorials;
  @hasMany('tutorial', { async: false, inverse: null }) learningMoreTutorials; // Traduction: TutoSavoirPlus

  // methods
  get hasNoHints() {
    return !this.hint;
  }
  get hasNoTutorials() {
    return !(this.tutorials?.length > 0);
  }
  get hasNoLearningMoreTutorials() {
    return !(this.learningMoreTutorials?.length > 0);
  }
  get noHintsNorTutorialsAtAll() {
    return this.hasNoHints && this.hasNoTutorials && this.hasNoLearningMoreTutorials;
  }
}
