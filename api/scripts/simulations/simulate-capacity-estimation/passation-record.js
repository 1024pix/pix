function toAnswerRecord(simulationStep) {
  const { challenge } = simulationStep;
  return {
    challengeId: challenge.id,
    skillId: challenge.skill.id,
    competenceId: challenge.skill.competenceId,
    difficulty: challenge.difficulty,
    discriminant: challenge.discriminant,
    answerStatus: simulationStep.answerStatus,
    estimatedCapacity: simulationStep.capacity,
    errorRate: simulationStep.errorRate,
    numberOfAvailableChallenges: simulationStep.numberOfAvailableChallenges,
  };
}

/**
 * Recorded format of one passation (one JSON line).
 * @param {object} params
 * @param {string} params.simulationId - UUID of the simulation run
 * @param {string} params.planName
 * @param {number} params.versionId
 * @param {object} params.cell
 * @param {number} params.passationIndex
 * @param {number} params.seed
 * @param {object[]} params.simulationReport - result of `simulateFlashAssessmentScenario`
 * @returns {object}
 */
export function toPassationRecord({ simulationId, planName, versionId, cell, passationIndex, seed, simulationReport }) {
  return {
    simulationId,
    planName,
    versionId,
    cell: { ...cell },
    passationIndex,
    seed,
    answers: simulationReport.map(toAnswerRecord),
  };
}
