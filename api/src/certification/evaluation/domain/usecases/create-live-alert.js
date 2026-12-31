import { ChallengeAlreadyAnsweredError } from '../../../../shared/domain/errors.js';
import { CertificationChallengeLiveAlert } from '../../../shared/domain/models/CertificationChallengeLiveAlert.js'; // todo me déplacer

export async function createLiveAlert({
  assessmentId,
  challengeId,
  certificationChallengeLiveAlertRepository,
  answerRepository,
  sharedChallengeRepository,
  supervisingEventsRepository,
}) {
  const unhandledCertificationChallengeLiveAlert =
    await certificationChallengeLiveAlertRepository.getOngoingByChallengeIdAndAssessmentId({
      challengeId,
      assessmentId,
    });

  if (unhandledCertificationChallengeLiveAlert) {
    return;
  }

  const answers = await answerRepository.findByAssessment(assessmentId);

  const isCurrentChallengeAlreadyAnswered = Boolean(
    answers.find(({ challengeId: currentChallengeId }) => currentChallengeId === challengeId),
  );

  if (isCurrentChallengeAlreadyAnswered) {
    throw new ChallengeAlreadyAnsweredError();
  }

  const questionNumber = _getCurrentQuestionNumber(answers);

  const { attachments, embedUrl, illustrationUrl, focused } = await sharedChallengeRepository.get(challengeId);

  const certificationChallengeLiveAlert = new CertificationChallengeLiveAlert({
    assessmentId,
    challengeId,
    questionNumber,
    hasAttachment: attachments?.length > 0,
    hasImage: illustrationUrl?.length > 0,
    hasEmbed: embedUrl?.length > 0,
    isFocus: focused,
  });

  await certificationChallengeLiveAlertRepository.save({ certificationChallengeLiveAlert });
  await supervisingEventsRepository.notifyAssessmentChanged({ assessmentId });
}

function _getCurrentQuestionNumber(answers) {
  return answers.length + 1;
}
