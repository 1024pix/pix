const DEFAULT_DIFFICULTY_BAND_WIDTH = 1;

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

/**
 * Lower bound of the difficulty band containing a difficulty.
 * @param {number} difficulty
 * @param {number} bandWidth
 * @returns {number}
 */
export function toDifficultyBandStart(difficulty, bandWidth) {
  return Math.floor(difficulty / bandWidth) * bandWidth;
}

function countBy(items, toKey) {
  return items.reduce((counts, item) => {
    const key = toKey(item);
    return counts.set(key, (counts.get(key) ?? 0) + 1);
  }, new Map());
}

function summarizeCompetence(competenceId, competenceChallenges, bandWidth) {
  const countsByBandStart = countBy(competenceChallenges, (challenge) =>
    toDifficultyBandStart(challenge.difficulty, bandWidth),
  );
  const difficultyBands = [...countsByBandStart.entries()]
    .toSorted(([firstBandStart], [secondBandStart]) => firstBandStart - secondBandStart)
    .map(([bandStart, count]) => ({ from: bandStart, to: bandStart + bandWidth, count }));
  return { competenceId, count: competenceChallenges.length, difficultyBands };
}

/**
 * Challenges by competence and by difficulty band (step E2).
 * @param {object[]} challenges - calibrated challenges
 * @param {{ bandWidth?: number }} [options]
 * @returns {{ totalChallenges: number, competences: object[] }}
 */
export function summarizeBank(challenges, { bandWidth = DEFAULT_DIFFICULTY_BAND_WIDTH } = {}) {
  const competenceIds = [...new Set(challenges.map((challenge) => challenge.skill.competenceId))].toSorted();
  const competences = competenceIds.map((competenceId) =>
    summarizeCompetence(
      competenceId,
      challenges.filter((challenge) => challenge.skill.competenceId === competenceId),
      bandWidth,
    ),
  );
  return { totalChallenges: challenges.length, competences };
}
