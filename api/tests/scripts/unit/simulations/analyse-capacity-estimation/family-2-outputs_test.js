import { expect } from 'chai';

import {
  buildFamily2Results,
  buildReferenceCellsToComplete,
  groupCellsBySetting,
  summarizePairing,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/family-2-outputs.js';
import { buildFamily2CellStatistics as buildCellStatistics } from '../helpers/family-2-fixtures.js';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | family-2-outputs', function () {
  describe('#buildReferenceCellsToComplete', function () {
    it('lists the family 1 twins of the undecided cells still below the target count', function () {
      const referenceCellsToComplete = buildReferenceCellsToComplete({
        cellStatistics: [
          buildCellStatistics({ capacity: 0, undecided: true }),
          buildCellStatistics({ capacity: 1, undecided: true }),
          buildCellStatistics({ capacity: 2 }),
        ],
        referenceCountsByCellKey: new Map([
          ['capacity=0_initialCapacity=-3_variationPercent=0.5', 200],
          ['capacity=1_initialCapacity=-3_variationPercent=0.5', 500],
        ]),
        targetCount: 500,
      });

      expect(referenceCellsToComplete).to.deep.equal({
        targetCount: 500,
        cellKeys: ['capacity=0_initialCapacity=-3_variationPercent=0.5'],
        cells: [
          { cellKey: 'capacity=0_initialCapacity=-3_variationPercent=0.5', numberOfPassations: 200 },
          { cellKey: 'capacity=1_initialCapacity=-3_variationPercent=0.5', numberOfPassations: 500 },
        ],
      });
    });
  });

  describe('#summarizePairing', function () {
    it('adds up pairs and anomalies, and names the cells with an anomaly', function () {
      const pairing = summarizePairing([
        buildCellStatistics({ capacity: 0 }),
        buildCellStatistics({ capacity: 1, unpairedIndexes: [3], seedMismatchIndexes: [2] }),
      ]);

      expect(pairing).to.deep.equal({
        numberOfPairs: 6,
        unpairedPassations: 1,
        seedMismatches: 1,
        cellKeysWithAnomaly: ['capacity=1_initialCapacity=-3_targetProfileId=<profil>_variationPercent=0.5'],
      });
    });
  });

  describe('#groupCellsBySetting', function () {
    it('groups the cells of a profile by setting, starts in increasing order', function () {
      const groups = groupCellsBySetting([
        buildCellStatistics({ capacity: 0, initialCapacity: 3 }),
        buildCellStatistics({ capacity: 0, initialCapacity: -3 }),
        buildCellStatistics({ capacity: 1, initialCapacity: 3 }),
      ]);

      expect(groups.map((cells) => cells.map(({ cell }) => [cell.initialCapacity, cell.capacity]))).to.deep.equal([
        [[-3, 0]],
        [
          [3, 0],
          [3, 1],
        ],
      ]);
    });
  });

  describe('#buildFamily2Results', function () {
    it('decides each profile for each setting, on the family 1 band of that setting', function () {
      const results = buildFamily2Results({
        manifest: { analysisId: 'ana-2', links: { simulationIds: ['sim-2'], referenceAnalysisId: 'ana-1' } },
        runs: { planName: 'famille-2', planHash: 'hash', versionId: 23 },
        plan: { targetProfiles: [{ id: '<profil>', skillIds: ['skill-1', 'skill-2'] }] },
        configuration: { fixed: { questionNumberToPickFromSkillList: [4] } },
        thresholds: {},
        cellStatistics: [0, 3].flatMap((initialCapacity) =>
          [-1, 0].map((capacity) => buildCellStatistics({ capacity, initialCapacity })),
        ),
        referenceResults: {
          settings: [
            { setting: { initialCapacity: -3, variationPercent: 0.5 }, heldRange: [-6, 6] },
            { setting: { initialCapacity: 0, variationPercent: 0.5 }, heldRange: [-2, 2] },
          ],
        },
      });

      expect(
        results.profiles.map(({ targetProfileId, setting, acceptable, referenceRange, numberOfSkills }) => ({
          targetProfileId,
          setting,
          acceptable,
          referenceRange,
          numberOfSkills,
        })),
      ).to.deep.equal([
        {
          targetProfileId: '<profil>',
          setting: { initialCapacity: 0, variationPercent: 0.5 },
          acceptable: true,
          referenceRange: [-2, 2],
          numberOfSkills: 2,
        },
        // start 3 untested in family 1: no band, not acceptable
        {
          targetProfileId: '<profil>',
          setting: { initialCapacity: 3, variationPercent: 0.5 },
          acceptable: false,
          referenceRange: null,
          numberOfSkills: 2,
        },
      ]);
    });
  });
});
