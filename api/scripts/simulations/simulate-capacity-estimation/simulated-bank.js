/**
 * One entry of `banque.json`: calibrated difficulty and discriminant, skill, competence, tube.
 * The skill level is deliberately left out (C21 bis).
 * @param {object} challenge - calibrated challenge
 * @returns {object}
 */
export function toBankEntry(challenge) {
  return {
    challengeId: challenge.id,
    difficulty: challenge.difficulty,
    discriminant: challenge.discriminant,
    skillId: challenge.skill.id,
    competenceId: challenge.skill.competenceId,
    tubeId: challenge.skill.tubeId,
  };
}

/**
 * Challenges the simulation actually draws from: only the accessible ones when an accessibility adjustment
 * is needed, like `simulateFlashAssessmentScenario`.
 * @param {object[]} challenges - calibrated challenges
 * @param {{ accessibilityAdjustmentNeeded?: boolean }} options
 * @returns {object[]}
 */
export function selectSimulatedChallenges(challenges, { accessibilityAdjustmentNeeded = false }) {
  return accessibilityAdjustmentNeeded ? challenges.filter((challenge) => challenge.isAccessible) : challenges;
}
