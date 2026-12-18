import { expect } from 'chai';

import { buildStageOutputs } from '../../../../../scripts/simulations/analyse-capacity-estimation/stage-outputs.js';
import {
  CURRENT_SETTING,
  RULES_VERSION,
  THRESHOLDS,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';

const MANIFEST = { analysisId: 'ana-1', links: { simulationIds: ['sim-1'] } };
const RUNS = { planName: 'famille-1', planHash: 'hash-1', versionId: 23 };
const PRELIMINARY_CHECKS = {
  numberOfPassations: 400,
  shortPassations: { share: 0 },
  competenceGap: { share: 0 },
};
// descriptive indicators, not read by the stage outputs
const DESCRIPTIVE_STATISTICS = {
  biasInterval: null,
  precisionShare: null,
  precisionLowerBound: null,
  precisionInterval: null,
  coverage: null,
  coverageInterval: null,
  slope: null,
  slopeInterval: null,
  sdEstimate: null,
  errorRateRatio: null,
  errorQuantiles: { q05: null, median: null, q95: null },
  meanDeltaByQuestion: [],
  meanAbsoluteErrorByQuestion: [],
};
const CELL_STATISTICS = [
  {
    ...DESCRIPTIVE_STATISTICS,
    cellKey: 'capacity=0_initialCapacity=-3_variationPercent=0.5',
    cell: { initialCapacity: -3, variationPercent: 0.5, capacity: 0 },
    passed: true,
    failedHypotheses: [],
    undecidedHypotheses: [],
    inSlopeZone: true,
    verdicts: { 'H1.5': true },
    meanSquaredError: 0.1,
    bias: 0,
  },
  {
    ...DESCRIPTIVE_STATISTICS,
    cellKey: 'capacity=1_initialCapacity=-3_variationPercent=0.5',
    cell: { initialCapacity: -3, variationPercent: 0.5, capacity: 1 },
    passed: false,
    failedHypotheses: ['H1.2'],
    undecidedHypotheses: ['H1.2'],
    inSlopeZone: true,
    verdicts: { 'H1.5': true },
    meanSquaredError: 0.1,
    bias: 0.05,
  },
];

function buildOutputs(stage) {
  return buildStageOutputs({
    stage,
    manifest: MANIFEST,
    runs: RUNS,
    preliminaryChecks: PRELIMINARY_CHECKS,
    cellStatistics: CELL_STATISTICS,
    thresholds: THRESHOLDS,
    currentSetting: CURRENT_SETTING,
    generatedAt: '2026-12-03T10:00:00.000Z',
    configuration: { locale: 'fr-fr', accessibilityAdjustmentNeeded: false, fixed: {}, grid: {} },
    exposure: { competences: [{ competenceId: 'c1', label: '1.1' }], settings: [], cells: [] },
  });
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | stage-outputs', function () {
  it('deposits preliminary checks and cells to complete at the intermediate stage', function () {
    const { files, pages, summary } = buildOutputs('intermediaire');

    expect(pages).to.be.empty;
    expect(files.map(({ key }) => key)).to.deep.equal([
      'analyses/ana-1/controles-prealables.json',
      'analyses/ana-1/cellules-a-completer.json',
    ]);
    expect(files[1].value.cellKeys).to.deep.equal(['capacity=1_initialCapacity=-3_variationPercent=0.5']);
    expect(summary).to.deep.equal({
      numberOfPassations: 400,
      shortPassationShare: 0,
      competenceGapViolationShare: 0,
      numberOfCells: 2,
      passedCells: 1,
      cellsToComplete: 1,
    });
  });

  it('deposits preliminary checks, results and the results page at the final stage', function () {
    const { files, pages, summary } = buildOutputs('finale');

    expect(pages.map(({ key }) => key)).to.deep.equal(['analyses/ana-1/rapport.html']);
    expect(pages[0].html).to.contain('<!doctype html>').and.to.contain('"analysisId":"ana-1"');
    expect(files.map(({ key }) => key)).to.deep.equal([
      'analyses/ana-1/controles-prealables.json',
      'analyses/ana-1/resultats.json',
    ]);
    const results = files[1].value;
    expect(results).to.deep.include({
      analysisId: 'ana-1',
      rulesVersion: RULES_VERSION,
      simulationIds: ['sim-1'],
      versionId: 23,
      planName: 'famille-1',
    });
    expect(pages[0].html).to.contain('"outdatedRules":null');
    expect(results.cells).to.have.lengthOf(2);
    expect(results.configuration).to.deep.include({ locale: 'fr-fr' });
    expect(results.exposure).to.deep.equal({
      competences: [{ competenceId: 'c1', label: '1.1' }],
      settings: [],
      cells: [],
    });
    expect(results.settings).to.have.lengthOf(1);
    // θ = 0 passes, θ = 1 fails: held range [0, 0], retained as the largest held range
    expect(results.retained).to.deep.include({ settingKey: 'initialCapacity=-3_variationPercent=0.5', ruleStep: 1 });
    expect(results.settings[0].heldRange).to.deep.equal([0, 0]);
    expect(summary).to.deep.include({ settingsHoldingZero: 1, passedCells: 1 });
  });
});
