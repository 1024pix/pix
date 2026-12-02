function round(value, decimals = 4) {
  return Number(value.toFixed(decimals));
}

function share(count, total) {
  return total === 0 ? 0 : round(count / total);
}

function sortedByCapacity(entries) {
  return entries.toSorted((first, second) => first.capacity - second.capacity);
}

function summarizeShortPassations(passationFeatures) {
  const shortPassations = passationFeatures.filter((features) => features.isShort);
  return {
    count: shortPassations.length,
    share: share(shortPassations.length, passationFeatures.length),
    cellKeys: [...new Set(shortPassations.map((features) => features.cellKey))].toSorted(),
  };
}

function summarizeCompetenceGap(passationFeatures) {
  const checkedPassations = passationFeatures.filter((features) => features.gapViolations !== null);
  const countAnswers = (passations) => passations.reduce((total, features) => total + features.length, 0);
  const countViolations = (passations) => passations.reduce((total, features) => total + features.gapViolations, 0);
  const passationsByCapacity = Map.groupBy(checkedPassations, (features) => features.cell.capacity);
  return {
    checkedAnswers: countAnswers(checkedPassations),
    violations: countViolations(checkedPassations),
    share: share(countViolations(checkedPassations), countAnswers(checkedPassations)),
    byCapacity: sortedByCapacity(
      [...passationsByCapacity.entries()].map(([capacity, passations]) => ({
        capacity,
        share: share(countViolations(passations), countAnswers(passations)),
      })),
    ),
  };
}

function summarizeAvailableChallenges(passationFeatures) {
  const passationsByCapacity = Map.groupBy(
    passationFeatures.filter((features) => features.minimumAvailableChallenges !== null),
    (features) => features.cell.capacity,
  );
  return sortedByCapacity(
    [...passationsByCapacity.entries()].map(([capacity, passations]) => ({
      capacity,
      minimum: Math.min(...passations.map((features) => features.minimumAvailableChallenges)),
    })),
  );
}

function summarizePassationsPerCell(passationFeatures) {
  const counts = [...Map.groupBy(passationFeatures, (features) => features.cellKey).values()].map(
    (passations) => passations.length,
  );
  return {
    numberOfCells: counts.length,
    minimum: counts.length === 0 ? 0 : Math.min(...counts),
    maximum: counts.length === 0 ? 0 : Math.max(...counts),
  };
}

/**
 * Preliminary checks of the analysis plan (section 2): an anomaly is reported, never corrected.
 * - length: share of passations shorter than expected (bank exhausted), expected 0;
 * - competence gap: share of answers whose competence is among the previous ones (rule lifted for lack of challenges);
 * - available challenges: minimum number of possible challenges, by true capacity;
 * - passations per cell: same count expected in every cell of a run.
 * @param {object[]} passationFeatures - see `toPassationFeatures`
 * @returns {object}
 */
export function summarizePreliminaryChecks(passationFeatures) {
  return {
    numberOfPassations: passationFeatures.length,
    passationsPerCell: summarizePassationsPerCell(passationFeatures),
    shortPassations: summarizeShortPassations(passationFeatures),
    competenceGap: summarizeCompetenceGap(passationFeatures),
    minimumAvailableChallengesByCapacity: summarizeAvailableChallenges(passationFeatures),
  };
}
