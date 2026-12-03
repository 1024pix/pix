import { expect } from 'chai';

import {
  buildHypothesisDefinitions,
  buildResultsPageData,
  findCapacityStep,
  findUndecidedFailures,
  summarizeByFailureCount,
  toCapacityRanges,
  toPageCells,
  toPageConfiguration,
  toPageDepartureSpreads,
  toPageExposure,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/results-page.js';
import { THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';

function buildCellStatistics({ initialCapacity, capacity, n = 200, failedHypotheses = [], undecidedHypotheses = [] }) {
  const cell = { initialCapacity, variationPercent: 0.5, capacity };
  return {
    cellKey: `capacity=${capacity}_initialCapacity=${initialCapacity}_variationPercent=0.5`,
    cell,
    n,
    bias: 0.01,
    passed: failedHypotheses.length === 0,
    failedHypotheses,
    undecidedHypotheses,
    verdicts: {
      'H1.1': !failedHypotheses.includes('H1.1'),
      'H1.2': !failedHypotheses.includes('H1.2'),
      'H1.3': !failedHypotheses.includes('H1.3'),
      'H1.5': null,
    },
  };
}

const CELL_STATISTICS = [
  buildCellStatistics({ initialCapacity: -3, capacity: 0 }),
  buildCellStatistics({
    initialCapacity: -3,
    capacity: 0.5,
    n: 500,
    failedHypotheses: ['H1.3'],
    undecidedHypotheses: ['H1.3'],
  }),
  buildCellStatistics({ initialCapacity: 0, capacity: 0 }),
  buildCellStatistics({
    initialCapacity: 0,
    capacity: 0.5,
    failedHypotheses: ['H1.1', 'H1.3'],
    undecidedHypotheses: ['H1.3'],
  }),
];

const DEPARTURE_SPREADS = [
  { groupKey: 'capacity=0_variationPercent=0.5', capacity: 0, spread: 0.02, withinThreshold: true },
  { groupKey: 'capacity=0.5_variationPercent=0.5', capacity: 0.5, spread: 0.3, withinThreshold: false },
];

const RESULTS = {
  analysisId: 'ana-1',
  simulationIds: ['sim-1', 'sim-2'],
  planName: 'famille-1',
  planHash: 'hash-1',
  planKeys: ['plans/20261202/famille-1.json'],
  versionId: 23,
  thresholds: THRESHOLDS,
  retained: {
    settingKey: 'initialCapacity=-3_variationPercent=0.5',
    ruleStep: 1,
    reason: 'Plus grande bande de validité',
  },
  settings: [
    {
      settingKey: 'initialCapacity=-3_variationPercent=0.5',
      setting: { initialCapacity: -3, variationPercent: 0.5 },
      isCurrent: true,
      heldRange: [0, 0],
    },
  ],
  departureSpreads: DEPARTURE_SPREADS,
  cells: CELL_STATISTICS,
};

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | results-page', function () {
  describe('#buildHypothesisDefinitions', function () {
    it('states the five hypotheses with the thresholds used', function () {
      const definitions = buildHypothesisDefinitions(THRESHOLDS);

      expect(definitions.map(({ id, role }) => `${id}:${role}`)).to.deep.equal([
        'H1.1:décisive',
        'H1.2:décisive',
        'H1.3:décisive',
        'H1.4:informative',
        'H1.5:informative',
      ]);
      expect(definitions[2].validation).to.contain('90 %').and.to.contain('98 %');
    });
  });

  describe('#toPageCells', function () {
    it('flattens the cell parameters and adds the H1.4 verdict from the departure spread', function () {
      const [firstCell, , , lastCell] = toPageCells(CELL_STATISTICS, DEPARTURE_SPREADS);

      expect(firstCell).to.deep.include({
        initialCapacity: -3,
        variationPercent: 0.5,
        capacity: 0,
        departureSpread: 0.02,
      });
      expect(firstCell.verdicts['H1.4']).to.be.true;
      expect(firstCell).not.to.have.property('cell');
      expect(lastCell.verdicts['H1.4']).to.be.false;
    });
  });

  describe('#toPageDepartureSpreads', function () {
    it('gives one spread per θ and variationPercent', function () {
      expect(toPageDepartureSpreads(toPageCells(CELL_STATISTICS, DEPARTURE_SPREADS))).to.deep.equal([
        { capacity: 0, variationPercent: 0.5, spread: 0.02 },
        { capacity: 0.5, variationPercent: 0.5, spread: 0.3 },
      ]);
    });
  });

  describe('#toCapacityRanges', function () {
    it('merges consecutive capacities into ranges', function () {
      expect(toCapacityRanges([1, -6.5, -7, -6], 0.5)).to.deep.equal([
        [-7, -6],
        [1, 1],
      ]);
    });
  });

  describe('#findCapacityStep', function () {
    it('finds the smallest gap of the grid', function () {
      expect(findCapacityStep([0, 0.5, 0, 2])).to.equal(0.5);
      expect(findCapacityStep([0])).to.equal(1);
    });
  });

  describe('#summarizeByFailureCount', function () {
    it('groups the cells by number of failed hypotheses, informative ones included', function () {
      const summary = summarizeByFailureCount(toPageCells(CELL_STATISTICS, DEPARTURE_SPREADS));

      expect(summary.map(({ failureCount, cellCount }) => `${failureCount}:${cellCount}`)).to.deep.equal([
        '0:2',
        '2:1',
        '3:1',
      ]);
      expect(summary[1].groups[0].failedHypotheses).to.deep.equal(['H1.3', 'H1.4']);
      expect(summary[0].groups[0].settings[0].capacityRanges).to.deep.equal([[0, 0]]);
    });
  });

  describe('#findUndecidedFailures', function () {
    it('keeps the failed cells whose failed hypotheses are all undecided', function () {
      const undecidedFailures = findUndecidedFailures(toPageCells(CELL_STATISTICS, DEPARTURE_SPREADS));

      expect(undecidedFailures.map((cell) => cell.cellKey)).to.deep.equal([
        'capacity=0.5_initialCapacity=-3_variationPercent=0.5',
      ]);
    });
  });

  describe('#buildResultsPageData', function () {
    it('gathers what the page shows, without modifying the results', function () {
      const results = structuredClone(RESULTS);
      const preliminaryChecks = { numberOfPassations: 900 };

      const pageData = buildResultsPageData({ results, preliminaryChecks, generatedAt: '2026-12-03T10:00:00.000Z' });

      expect(pageData).to.deep.include({
        analysisId: 'ana-1',
        versionId: 23,
        planKeys: ['plans/20261202/famille-1.json'],
        passationsPerCell: { minimum: 200, maximum: 500 },
        capacityDomain: [0, 0.5],
        retained: {
          key: 'initialCapacity=-3_variationPercent=0.5',
          ruleStep: 1,
          reason: 'Plus grande bande de validité',
        },
        preliminaryChecks: { numberOfPassations: 900 },
      });
      expect(pageData.settings[0]).to.deep.include({
        key: 'initialCapacity=-3_variationPercent=0.5',
        initialCapacity: -3,
      });
      expect(pageData.undecidedFailures).to.deep.equal({
        cellCount: 1,
        failedCellCount: 2,
        byHypotheses: [{ hypotheses: 'H1.3', cellCount: 1 }],
      });
      expect(results).to.deep.equal(RESULTS);
    });
  });

  describe('#toPageExposure', function () {
    it('keeps the competences labelled by index and flattens the cells and settings', function () {
      const exposure = {
        competences: [
          { competenceId: 'recA', label: '1.1' },
          { competenceId: 'recB', label: '1.2' },
        ],
        settings: [
          {
            settingKey: 'initialCapacity=-3_variationPercent=0.5',
            setting: { initialCapacity: -3, variationPercent: 0.5 },
            distinctChallenges: 9,
          },
        ],
        cells: [
          {
            cellKey: 'k',
            cell: { initialCapacity: -3, variationPercent: 0.5, capacity: 0 },
            meanCompetenceCounts: [1, 2],
          },
        ],
      };

      expect(toPageExposure(exposure)).to.deep.equal({
        competences: [
          { competenceId: 'recA', label: '1.1' },
          { competenceId: 'recB', label: '1.2' },
        ],
        settings: [
          {
            key: 'initialCapacity=-3_variationPercent=0.5',
            initialCapacity: -3,
            variationPercent: 0.5,
            distinctChallenges: 9,
          },
        ],
        cells: [
          { cellKey: 'k', initialCapacity: -3, variationPercent: 0.5, capacity: 0, meanCompetenceCounts: [1, 2] },
        ],
      });
    });

    it('gives null for results computed before the exposure existed', function () {
      expect(toPageExposure(undefined)).to.be.null;
    });
  });

  describe('#toPageConfiguration', function () {
    it('labels the fixed settings, length and passage by all competences first, and describes the varying ones', function () {
      const configuration = {
        locale: 'fr-fr',
        accessibilityAdjustmentNeeded: false,
        fixed: {
          challengesBetweenSameCompetence: 6,
          enablePassageByAllCompetences: false,
          maximumAssessmentLength: 20,
          earlyStopConfidence: null,
        },
        grid: { initialCapacity: [-6, -3], variationPercent: [0.5, 0], capacity: { from: -7, to: 7, step: 0.5 } },
      };

      const pageConfiguration = toPageConfiguration(configuration);

      expect(pageConfiguration.fixed.map(({ name, value }) => `${name}=${value}`)).to.deep.equal([
        'maximumAssessmentLength=20',
        'enablePassageByAllCompetences=non',
        'challengesBetweenSameCompetence=6',
        'earlyStopConfidence=non utilisé',
        'locale=fr-fr',
        'accessibilityAdjustmentNeeded=non',
      ]);
      expect(pageConfiguration.fixed[0].label).to.equal('Longueur du test (questions)');
      expect(pageConfiguration.varying).to.deep.equal([
        { name: 'initialCapacity', label: 'Capacité de départ', text: '-6 ; -3', count: 2 },
        {
          name: 'variationPercent',
          label: 'Variation maximale de la capacité (variationPercent)',
          text: '0,5 ; 0',
          count: 2,
        },
        { name: 'capacity', label: 'Capacité réelle simulée (θ)', text: 'de -7 à 7, pas de 0,5', count: 29 },
      ]);
      expect(pageConfiguration.numberOfCells).to.equal(116);
    });

    it('gives null when the configuration is unknown', function () {
      expect(toPageConfiguration(null)).to.be.null;
    });
  });
});
