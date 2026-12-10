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
