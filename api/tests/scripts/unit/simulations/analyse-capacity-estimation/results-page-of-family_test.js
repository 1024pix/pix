import { expect } from 'chai';

import { renderResultsPageOfFamily } from '../../../../../scripts/simulations/analyse-capacity-estimation/results-page-of-family.js';
import {
  EARLY_STOP_THRESHOLDS,
  FAMILY_2_THRESHOLDS,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';
import { buildFamily2CellStatistics } from '../helpers/family-2-fixtures.js';
import { buildJudgedConfiguration, EARLY_STOP_THRESHOLD } from '../helpers/family-3-fixtures.js';

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | results-page-of-family', function () {
  describe('#renderResultsPageOfFamily', function () {
    it('renders the family 2 page for family 2 results', function () {
      const html = renderResultsPageOfFamily({
        results: {
          family: 'famille-2',
          analysisId: 'ana-2',
          planName: 'famille-2',
          versionId: 23,
          positions: [4],
          referenceAnalysisId: 'ana-1',
          referenceSimulationIds: [],
          simulationIds: ['sim-2'],
          thresholds: FAMILY_2_THRESHOLDS,
          profiles: [
            {
              targetProfileId: 'profil-1',
              numberOfSkills: 3,
              acceptable: true,
              heldRange: [0, 0],
              referenceRange: [0, 0],
              failures: [],
            },
          ],
          cells: [buildFamily2CellStatistics({ capacity: 0 })],
        },
        preliminaryChecks: {
          numberOfPassations: 4,
          shortPassations: { share: 0 },
          competenceGap: { share: 0 },
          pairing: { numberOfPairs: 4, unpairedPassations: 0, seedMismatches: 0, cellKeysWithAnomaly: [] },
        },
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html).to.contain('<title>Famille 2 : résultats</title>');
    });

    it('renders the family 3 page for family 3 results', function () {
      const html = renderResultsPageOfFamily({
        results: {
          family: 'famille-3',
          analysisId: 'ana-3',
          stage: 'reglage',
          planName: 'famille-3',
          versionId: 23,
          simulationIds: ['sim-3'],
          referenceAnalysisId: 'ana-2',
          tuningAnalysisId: null,
          thresholds: EARLY_STOP_THRESHOLDS,
          earlyStopThreshold: EARLY_STOP_THRESHOLD,
          settings: [
            {
              setting: { initialCapacity: -3, variationPercent: 0.5 },
              retainedConfigurationKey: null,
              validationPassed: null,
              configurations: [buildJudgedConfiguration({ k: 3 })],
            },
          ],
        },
        preliminaryChecks: {
          numberOfSeriesPassations: 6000,
          numberOfBasePassations: 5000,
          earlyStopThreshold: { recordedThetaThreshold: -2.4, recomputedThetaThreshold: -2.4, consistent: true },
          disjointSeries: null,
        },
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(html).to.contain('<title>Famille 3 : arrêt anticipé</title>');
    });
  });
});
