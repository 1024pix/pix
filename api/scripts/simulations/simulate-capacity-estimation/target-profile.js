/**
 * Skills given to the algorithm for a cell: those of the cell target profile, or none (family 1).
 * @param {object} params
 * @param {{ id: string, skillIds: string[] }[]} [params.targetProfiles] - target profiles of the plan
 * @param {{ targetProfileId?: string }} params.cell
 * @returns {string[]|null} skill ids of the profile, `null` when the cell has no target profile
 */
export function findTargetProfileSkillIds({ targetProfiles = [], cell }) {
  if (cell.targetProfileId === undefined) {
    return null;
  }
  const targetProfile = targetProfiles.find(({ id }) => id === cell.targetProfileId);
  if (!targetProfile) {
    throw new Error(`Unknown target profile: ${cell.targetProfileId}`);
  }
  return targetProfile.skillIds;
}

/**
 * Control of a target profile before simulating (step E2): number of its skills with at least one calibrated
 * challenge, logged and checked by `assertTargetProfilesInBank` (nothing is deposited on the bucket).
 * @param {object} params
 * @param {{ id: string, skillIds: string[] }} params.targetProfile
 * @param {object[]} params.challenges - calibrated challenges actually simulated
 * @returns {{ targetProfileId: string, numberOfSkills: number, numberOfSkillsInBank: number }}
 */
export function summarizeTargetProfile({ targetProfile, challenges }) {
  const profileSkillIds = new Set(targetProfile.skillIds);
  const skillIdsInBank = new Set(
    challenges.map((challenge) => challenge.skill.id).filter((skillId) => profileSkillIds.has(skillId)),
  );
  return {
    targetProfileId: targetProfile.id,
    numberOfSkills: targetProfile.skillIds.length,
    numberOfSkillsInBank: skillIdsInBank.size,
  };
}

/**
 * A profile without any calibrated challenge makes the imposed positions rule always fall back:
 * the simulation would show nothing, so the run stops before simulating.
 * @param {object[]} targetProfileSummaries - results of `summarizeTargetProfile`
 * @throws when a profile has no skill in the bank
 */
export function assertTargetProfilesInBank(targetProfileSummaries) {
  const profileIdsOutsideBank = targetProfileSummaries
    .filter(({ numberOfSkillsInBank }) => numberOfSkillsInBank === 0)
    .map(({ targetProfileId }) => targetProfileId);
  if (profileIdsOutsideBank.length > 0) {
    throw new Error(`Target profiles without any calibrated challenge: ${profileIdsOutsideBank.join(', ')}`);
  }
}

/**
 * @param {object} targetProfileSummary - result of `summarizeTargetProfile`
 * @returns {string} one log line
 */
export function describeTargetProfileSummary({ targetProfileId, numberOfSkills, numberOfSkillsInBank }) {
  return `Profil ${targetProfileId} : ${numberOfSkillsInBank}/${numberOfSkills} acquis avec des questions calibrées`;
}
