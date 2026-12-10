import { expect } from 'chai';

import {
  compareCompetenceIndexes,
  countCompetences,
  createChallengeExposureCollector,
  orderCompetences,
  summarizeExposure,
  toSettingKeyOfCell,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/exposure.js';

const CELL_AT_0 = { initialCapacity: -3, variationPercent: 0.5, capacity: 0 };
const CELL_AT_1 = { initialCapacity: -3, variationPercent: 0.5, capacity: 1 };

function buildRecord(cell, challengeIds) {
  return { cell, answers: challengeIds.map((challengeId) => ({ challengeId })) };
}

function buildFeatures(cell, competenceCounts) {
  return {
    cellKey: `capacity=${cell.capacity}_initialCapacity=${cell.initialCapacity}_variationPercent=${cell.variationPercent}`,
    cell,
    competenceCounts,
  };
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | exposure', function () {
  describe('#countCompetences', function () {
    it('counts the answers of each competence', function () {
      expect(countCompetences(['c2', 'c1', 'c2'])).to.deep.equal({ c1: 1, c2: 2 });
      expect(countCompetences([])).to.deep.equal({});
    });
  });

  describe('#toSettingKeyOfCell', function () {
    it('keeps every cell parameter except the true capacity', function () {
      expect(toSettingKeyOfCell(CELL_AT_0)).to.equal('initialCapacity=-3_variationPercent=0.5');
    });
  });

  describe('#createChallengeExposureCollector', function () {
    it('counts the distinct challenges by cell and by setting, over every true capacity', function () {
      const collector = createChallengeExposureCollector();
      collector.add(buildRecord(CELL_AT_0, ['a', 'b']));
      collector.add(buildRecord(CELL_AT_0, ['b', 'c']));
      collector.add(buildRecord(CELL_AT_1, ['c', 'd']));

      expect(Object.fromEntries(collector.countByCell())).to.deep.equal({
        'capacity=0_initialCapacity=-3_variationPercent=0.5': 3,
        'capacity=1_initialCapacity=-3_variationPercent=0.5': 2,
      });
      expect(Object.fromEntries(collector.countBySetting())).to.deep.equal({
        'initialCapacity=-3_variationPercent=0.5': 4,
      });
    });
  });

  describe('#compareCompetenceIndexes', function () {
    it('compares the indexes part by part, as numbers', function () {
      expect(['2.1', '1.10', '1.2', '5.2'].toSorted(compareCompetenceIndexes)).to.deep.equal([
        '1.2',
        '1.10',
        '2.1',
        '5.2',
      ]);
    });
  });

  describe('#orderCompetences', function () {
    it('labels the competences by index in ascending order, unknown ones last by id', function () {
      const indexByCompetenceId = new Map([
        ['recZ', '1.1'],
        ['recA', '3.2'],
        ['recM', '1.3'],
      ]);

      expect(orderCompetences(['recA', 'recUnknown', 'recM', 'recZ'], indexByCompetenceId)).to.deep.equal([
        { competenceId: 'recZ', label: '1.1' },
        { competenceId: 'recM', label: '1.3' },
        { competenceId: 'recA', label: '3.2' },
        { competenceId: 'recUnknown', label: 'recUnknown' },
      ]);
    });
  });

  describe('#summarizeExposure', function () {
    it('gives, per cell, the distinct competences and the mean answers per competence, in sorted competence order', function () {
      const passationFeatures = [
        buildFeatures(CELL_AT_0, { c2: 3, c1: 1 }),
        buildFeatures(CELL_AT_0, { c1: 2, c3: 2 }),
        buildFeatures(CELL_AT_1, { c3: 4 }),
      ];

      const exposure = summarizeExposure({
        passationFeatures,
        distinctChallengesByCell: new Map([['capacity=0_initialCapacity=-3_variationPercent=0.5', 7]]),
        distinctChallengesBySetting: new Map([['initialCapacity=-3_variationPercent=0.5', 9]]),
        indexByCompetenceId: new Map([
          ['c1', '1.1'],
          ['c2', '1.2'],
          ['c3', '2.1'],
        ]),
      });

      expect(exposure.competences).to.deep.equal([
        { competenceId: 'c1', label: '1.1' },
        { competenceId: 'c2', label: '1.2' },
        { competenceId: 'c3', label: '2.1' },
      ]);
      expect(exposure.settings).to.deep.equal([
        {
          settingKey: 'initialCapacity=-3_variationPercent=0.5',
          setting: { initialCapacity: -3, variationPercent: 0.5 },
          distinctChallenges: 9,
        },
      ]);
      expect(exposure.cells).to.deep.equal([
        {
          cellKey: 'capacity=0_initialCapacity=-3_variationPercent=0.5',
          cell: CELL_AT_0,
          n: 2,
          distinctChallenges: 7,
          meanDistinctCompetences: 2,
          minDistinctCompetences: 2,
          meanCompetenceCounts: [1.5, 1.5, 1],
        },
        {
          cellKey: 'capacity=1_initialCapacity=-3_variationPercent=0.5',
          cell: CELL_AT_1,
          n: 1,
          distinctChallenges: 0,
          meanDistinctCompetences: 1,
          minDistinctCompetences: 1,
          meanCompetenceCounts: [0, 0, 4],
        },
      ]);
    });
  });
});
