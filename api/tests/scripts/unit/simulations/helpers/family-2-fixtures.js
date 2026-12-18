/**
 * Statistics of a family 2 cell, as `summarizeImposedPositionsCell` rounds them, for the tests of the outputs and the page.
 * @param {{ capacity: number, initialCapacity?: number, undecided?: boolean, unpairedIndexes?: number[], seedMismatchIndexes?: number[] }} params
 * @returns {object}
 */
export function buildFamily2CellStatistics({
  capacity,
  initialCapacity = -3,
  undecided = false,
  unpairedIndexes = [],
  seedMismatchIndexes = [],
}) {
  return {
    cellKey: `capacity=${capacity}_initialCapacity=${initialCapacity}_targetProfileId=<profil>_variationPercent=0.5`,
    cell: { initialCapacity, variationPercent: 0.5, targetProfileId: '<profil>', capacity },
    n: 4,
    servedShare: 1,
    servedByPosition: [{ position: 4, reached: 4, served: 4, servedShare: 1 }],
    unservedByCause: { 'acquis-epuises': 0, ecart: 0, autre: 0 },
    meanImposedDifficulty: 0.2,
    pairing: {
      numberOfPairs: 4 - unpairedIndexes.length - seedMismatchIndexes.length,
      unpairedIndexes,
      seedMismatchIndexes,
    },
    meanCost: 0.01,
    costInterval: [-0.02, 0.04],
    coverage: 0.95,
    coverageInterval: [0.9, 0.99],
    profileSkillsSeen: { mean: 4, median: 4, q10: 3, q90: 5 },
    family2: { n: 4, bias: 0.01, precisionShare: 1, coverage: 1 },
    family1: { n: 4, bias: 0, precisionShare: 1, coverage: 0.75 },
    verdicts: { 'H2.1': true, 'H2.2': true, 'H2.3': true },
    passed: true,
    failedHypotheses: [],
    undecidedHypotheses: undecided ? ['H2.2'] : [],
  };
}
