// causes of an imposed position not served by the profile (family 2 sheet, I5), in the order of the algorithm rules
export const UNSERVED_CAUSES = Object.freeze({
  // every profile skill with challenges has already been answered (rule of non answered skills)
  EXHAUSTED_SKILLS: 'acquis-epuises',
  // profile skills remain, but only in competences of the last answers (gap between competences)
  GAP: 'ecart',
  // neither: to examine case by case
  OTHER: 'autre',
});

/**
 * Cause of an imposed position not served by the profile, rebuilt from the bank and the previous answers,
 * following the rules applied before the imposed positions one: skills not answered yet, then gap between
 * competences (which keeps every remaining challenge when none is outside the last competences).
 * @param {object} params
 * @param {{ skillId: string, competenceId: string }[]} params.previousAnswers - answers before the position
 * @param {Set<string>} params.profileSkillIds
 * @param {{ skillId: string, competenceId: string }[]} params.bankEntries - simulated bank (`banque.json`)
 * @param {number} params.competenceGap - challengesBetweenSameCompetence
 * @returns {string} one of UNSERVED_CAUSES
 */
export function findUnservedCause({ previousAnswers, profileSkillIds, bankEntries, competenceGap }) {
  const answeredSkillIds = new Set(previousAnswers.map(({ skillId }) => skillId));
  const remainingEntries = bankEntries.filter(({ skillId }) => !answeredSkillIds.has(skillId));
  const isProfileEntry = ({ skillId }) => profileSkillIds.has(skillId);
  if (!remainingEntries.some(isProfileEntry)) {
    return UNSERVED_CAUSES.EXHAUSTED_SKILLS;
  }
  const recentAnswers = competenceGap > 0 ? previousAnswers.slice(-competenceGap) : [];
  const recentCompetenceIds = new Set(recentAnswers.map(({ competenceId }) => competenceId));
  const entriesOutsideRecentCompetences = remainingEntries.filter(
    ({ competenceId }) => !recentCompetenceIds.has(competenceId),
  );
  if (entriesOutsideRecentCompetences.length > 0 && !entriesOutsideRecentCompetences.some(isProfileEntry)) {
    return UNSERVED_CAUSES.GAP;
  }
  return UNSERVED_CAUSES.OTHER;
}

/**
 * Imposed positions reached by a passation: served or not by the profile (I1), and why not (I5).
 * Positions are numbered from 1, like `questionNumberToPickFromSkillList`.
 * @param {object} params
 * @param {{ skillId: string, competenceId: string, difficulty: number }[]} params.answers - recorded answers, in order
 * @param {number[]} params.positions
 * @param {Set<string>} params.profileSkillIds
 * @param {object[]} params.bankEntries
 * @param {number} params.competenceGap
 * @returns {{ position: number, served: boolean, cause: string|null, difficulty: number }[]}
 */
export function describeImposedPositions({ answers, positions, profileSkillIds, bankEntries, competenceGap }) {
  return positions
    .filter((position) => position <= answers.length)
    .map((position) => {
      const answer = answers[position - 1];
      const served = profileSkillIds.has(answer.skillId);
      return {
        position,
        served,
        cause: served
          ? null
          : findUnservedCause({
              previousAnswers: answers.slice(0, position - 1),
              profileSkillIds,
              bankEntries,
              competenceGap,
            }),
        difficulty: answer.difficulty,
      };
    });
}

/**
 * I4: distinct profile skills seen during the passation, at imposed positions or not.
 * @param {{ answers: { skillId: string }[], profileSkillIds: Set<string> }} params
 * @returns {number}
 */
export function countProfileSkillsSeen({ answers, profileSkillIds }) {
  return new Set(answers.map(({ skillId }) => skillId).filter((skillId) => profileSkillIds.has(skillId))).size;
}

/**
 * Family 2 part of the features of one passation, kept in memory instead of the passation itself.
 * @param {{ answers: object[] }} passationRecord - one line of a passations file
 * @param {object} context
 * @param {number[]} context.positions - questionNumberToPickFromSkillList
 * @param {Set<string>} context.profileSkillIds - skills of the cell target profile
 * @param {object[]} context.bankEntries - simulated bank (`banque.json`)
 * @param {number} context.competenceGap
 * @returns {{ imposedPositions: object[], profileSkillsSeen: number }}
 */
export function toImposedPositionFeatures({ answers }, { positions, profileSkillIds, bankEntries, competenceGap }) {
  return {
    imposedPositions: describeImposedPositions({ answers, positions, profileSkillIds, bankEntries, competenceGap }),
    profileSkillsSeen: countProfileSkillsSeen({ answers, profileSkillIds }),
  };
}
