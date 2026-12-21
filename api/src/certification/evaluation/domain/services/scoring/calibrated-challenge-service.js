/**
 * @typedef {import('../../read-models/ChallengeCalibration.js').ChallengeCalibration} ChallengeCalibration
 * @typedef {import('../../models/CalibratedChallenge.js').CalibratedChallenge} CalibratedChallenge
 */
/**
 * @typedef {object} SelectCalibratedChallengesResult
 * @property {Array<CalibratedChallenge>} allChallenges - All calibrated challenges for the version no matter the locale
 * @property {Array<CalibratedChallenge>} askedChallengesWithoutLiveAlerts - Calibrated challenges presented to the candidate, excluding those with validated live alerts.
 * @property {Array<ChallengeCalibration>} challengeCalibrationsWithoutLiveAlerts - Calibrations of challenges presented to the candidate, excluding those with validated live alerts.
 */

/**
 * @param {object} params
 * @param {Array<CalibratedChallenge>} params.calibratedChallenges - All calibrated challenges of the certification version
 * @param {Array<ChallengeCalibration>} params.challengeCalibrations - Calibrations of the challenges presented to the candidate
 * @param {Array<string>} params.validatedLiveAlertChallengeIds - Ids of the challenges with a validated live alert
 * @returns {SelectCalibratedChallengesResult}
 */
export function selectCalibratedChallenges({
  calibratedChallenges,
  challengeCalibrations,
  validatedLiveAlertChallengeIds,
}) {
  const askedChallenges = calibratedChallenges.filter((challenge) => {
    return challengeCalibrations.find((calibration) => challenge.id === calibration.id);
  });

  const challengeCalibrationsWithoutLiveAlerts = challengeCalibrations.filter(
    (challengeCalibration) => !validatedLiveAlertChallengeIds.includes(challengeCalibration.id),
  );
  const askedChallengesWithoutLiveAlerts = askedChallenges.filter(
    (askedChallenge) => !validatedLiveAlertChallengeIds.includes(askedChallenge.id),
  );

  return {
    allChallenges: calibratedChallenges,
    askedChallengesWithoutLiveAlerts,
    challengeCalibrationsWithoutLiveAlerts,
  };
}
