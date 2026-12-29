import Model, { attr, belongsTo, hasMany } from '@warp-drive/legacy/model';
import ENV from 'mon-pix/config/environment';

export const assessmentStates = {
  COMPLETED: 'completed',
  STARTED: 'started',
  ABORTED: 'aborted',
  ENDED_BY_INVIGILATOR: 'endedByInvigilator',
  ENDED_DUE_TO_FINALIZATION: 'endedDueToFinalization',
  ENDED_DUE_TO_DURATION_EXCEEDED: 'endedDueToDurationExceeded',
};
export default class Assessment extends Model {
  // attributes
  @attr('date') createdAt;
  @attr('string') certificationNumber;
  @attr('string') codeCampaign;
  @attr('string') state;
  @attr('string') title;
  @attr('string') type;
  @attr('string') lastQuestionState;
  @attr('string') method;
  @attr('boolean', { defaultValue: false }) hasOngoingChallengeLiveAlert;
  @attr('boolean') hasOngoingCompanionLiveAlert;
  @attr('boolean') hasCheckpoints;
  @attr('boolean') showChallengeStepper;
  @attr('boolean') showGlobalProgression;
  @attr('boolean') showLevelup;
  @attr('boolean') showQuestionCounter;
  @attr('number') globalProgression;
  // eslint-disable-next-line ember/no-empty-attrs
  @attr orderedChallengeIdsAnswered;

  // references
  @attr('string') competenceId;

  // includes
  @hasMany('answer', { async: true, inverse: 'assessment' }) answers;
  @belongsTo('certification-course', { async: true, inverse: 'assessment' }) certificationCourse;
  @belongsTo('course', { async: true, inverse: null }) course;
  @belongsTo('progression', { async: true, inverse: null }) progression;
  @belongsTo('challenge', { async: false, inverse: null }) nextChallenge;
  @belongsTo('campaign', { async: true, inverse: null }) campaign;

  get answersSinceLastCheckpoints() {
    const howManyAnswersSinceTheLastCheckpoint =
      this.currentChallengeNumber % ENV.APP.NUMBER_OF_CHALLENGES_BETWEEN_TWO_CHECKPOINTS;
    const sliceAnswersFrom =
      howManyAnswersSinceTheLastCheckpoint === 0
        ? -ENV.APP.NUMBER_OF_CHALLENGES_BETWEEN_TWO_CHECKPOINTS
        : -howManyAnswersSinceTheLastCheckpoint;
    return this.hasMany('answers').value().slice(sliceAnswersFrom);
  }

  get currentChallengeNumber() {
    return this.orderedChallengeIdsAnswered.length;
  }
  // methods
  get isCertification() {
    return this.type === 'CERTIFICATION';
  }
  get isCompetenceEvaluation() {
    return this.type === 'COMPETENCE_EVALUATION';
  }
  get isDemo() {
    return this.type === 'DEMO';
  }
  get isPreview() {
    return this.type === 'PREVIEW';
  }
  get isForCampaign() {
    return this.type === 'CAMPAIGN';
  }
  get isAborted() {
    return this.state === 'aborted';
  }
  get isCompleted() {
    return this.state === 'completed';
  }
  get isStarted() {
    return this.state === 'started';
  }
  get hasTimeoutChallenge() {
    return this.lastQuestionState === 'timeout';
  }
  get hasFocusedOutChallenge() {
    return this.lastQuestionState === 'focusedout';
  }
}
