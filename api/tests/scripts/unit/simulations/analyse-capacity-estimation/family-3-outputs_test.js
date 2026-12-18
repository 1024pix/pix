import { expect } from 'chai';

import {
  buildFamily3StageOutputs,
  buildStopCurve,
  checkDisjointSeries,
  checkEarlyStopThreshold,
  isStopCurveDecreasing,
  judgeConfigurations,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/family-3-outputs.js';
import { EARLY_STOP_THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';
import { buildJudgedConfiguration, EARLY_STOP_THRESHOLD } from '../helpers/family-3-fixtures.js';

// one configuration: a passation stops at stopStep, or never (null)
function buildFeatures(stopSteps) {
  return stopSteps.map((stopStep) => ({
    stopSteps: [stopStep],
    sparedFailures: [stopStep === null ? 0 : 4],
    informationLosses: [stopStep === null ? null : -0.3],
  }));
}

function repeat(stopStep, count) {
  return Array.from({ length: count }, () => stopStep);
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | family-3-outputs', function () {
  describe('#buildStopCurve and #isStopCurveDecreasing', function () {
    it('gives the stop rate along θ, and tells whether it never rises', function () {
      const featuresByCapacity = new Map([
        [0, buildFeatures([null, null, null, 6])],
        [-2, buildFeatures([6, 6, null, null])],
        [-4, buildFeatures([5, 5, 5, null])],
      ]);

      const stopCurve = buildStopCurve({ featuresByCapacity, configurationIndex: 0 });

      expect(stopCurve).to.deep.equal([
        { capacity: -4, n: 4, stopRate: 0.75 },
        { capacity: -2, n: 4, stopRate: 0.5 },
        { capacity: 0, n: 4, stopRate: 0.25 },
      ]);
      expect(isStopCurveDecreasing(stopCurve)).to.be.true;
      expect(isStopCurveDecreasing([{ stopRate: 0.2 }, { stopRate: 0.3 }])).to.be.false;
    });
  });

  describe('#checkEarlyStopThreshold', function () {
    it('finds the θ_seuil recorded by the run when recomputed on its bank', function () {
      const check = checkEarlyStopThreshold({
        recorded: { thetaThreshold: -2.4567 },
        recomputed: { thetaThreshold: -2.4567, numberOfEasiestChallenges: 40, highestEasiestDifficulty: -3.1 },
      });

      expect(check).to.deep.equal({
        recordedThetaThreshold: -2.4567,
        recomputedThetaThreshold: -2.4567,
        consistent: true,
        numberOfEasiestChallenges: 40,
        highestEasiestDifficulty: -3.1,
      });
      expect(
        checkEarlyStopThreshold({ recorded: { thetaThreshold: -2.4 }, recomputed: { thetaThreshold: -2.5 } })
          .consistent,
      ).to.be.false;
    });
  });

  describe('#checkDisjointSeries', function () {
    it('accepts new passation numbers, and refuses an overlap with the tuning series', function () {
      const tuningRanges = [{ from: 0, to: 2000 }];

      expect(checkDisjointSeries({ tuningRanges, validationRanges: [{ from: 2000, to: 4000 }] }).disjoint).to.be.true;
      expect(checkDisjointSeries({ tuningRanges, validationRanges: [{ from: 1999, to: 4000 }] }).disjoint).to.be.false;
    });
  });

  describe('#judgeConfigurations', function () {
    it('judges each configuration at θ_seuil − δ and θ_seuil + δ of its series, with its stop curve', function () {
      const [below, threshold, above] = EARLY_STOP_THRESHOLD.capacities;
      const seriesFeaturesByCapacity = new Map([
        [below, buildFeatures([...repeat(5, 1900), ...repeat(null, 100)])],
        [threshold, buildFeatures([...repeat(8, 1000), ...repeat(null, 1000)])],
        [above, buildFeatures([...repeat(10, 5), ...repeat(null, 1995)])],
      ]);
      const configuration = {
        configurationKey: 'k3',
        earlyStopConsecutiveFailures: 3,
        earlyStopMinimumLength: 4,
        earlyStopConfidence: 0.9,
      };

      const [judged] = judgeConfigurations({
        configurations: [configuration],
        seriesFeaturesByCapacity,
        curveFeaturesByCapacity: seriesFeaturesByCapacity,
        capacities: EARLY_STOP_THRESHOLD.capacities,
        maximumLength: 20,
        thresholds: EARLY_STOP_THRESHOLDS,
      });

      expect(judged.statisticsBelow).to.deep.include({ n: 2000, stoppedCount: 1900, stopRate: 0.95 });
      expect(judged.statisticsAbove).to.deep.include({ stoppedCount: 5 });
      expect(judged.verdicts).to.deep.equal({ 'H3.1': true, 'H3.2': true });
      expect(judged.stopCurve.map(({ stopRate }) => stopRate)).to.deep.equal([0.95, 0.5, 0.0025]);
      expect(judged.decreasingStopCurve).to.be.true;
    });
  });

  describe('#buildFamily3StageOutputs', function () {
    const START_MINUS_3 = { initialCapacity: -3, variationPercent: 0.5 };
    const START_0 = { initialCapacity: 0, variationPercent: 0.5 };
    const START_3 = { initialCapacity: 3, variationPercent: 0.5 };
    const MANIFEST = {
      analysisId: 'ana-3',
      links: { simulationIds: ['sim-reglage'], referenceAnalysisId: 'ana-2', tuningAnalysisId: null },
    };
    const RUNS = { planName: 'famille-3', planHash: 'hash', versionId: 23 };
    const PRELIMINARY_CHECKS = {
      numberOfSeriesPassations: 6000,
      numberOfBasePassations: 5000,
      earlyStopThreshold: { recordedThetaThreshold: -2.4567, recomputedThetaThreshold: -2.4567, consistent: true },
      disjointSeries: null,
    };

    it('retains the configuration sparing the most failures at the tuning stage', function () {
      const { files, pages, summary } = buildFamily3StageOutputs({
        stage: 'reglage',
        manifest: MANIFEST,
        runs: RUNS,
        earlyStopThreshold: EARLY_STOP_THRESHOLD,
        preliminaryChecks: PRELIMINARY_CHECKS,
        judgedSettings: [
          {
            setting: START_MINUS_3,
            judgedConfigurations: [
              buildJudgedConfiguration({ k: 3, meanSparedFailures: 3 }),
              buildJudgedConfiguration({ k: 4, meanSparedFailures: 5 }),
              buildJudgedConfiguration({ k: 5, passes: false, meanSparedFailures: 9 }),
            ],
          },
          // each start its own choice: here the start 0 keeps k = 3
          {
            setting: START_0,
            judgedConfigurations: [
              buildJudgedConfiguration({ k: 3, meanSparedFailures: 6 }),
              buildJudgedConfiguration({ k: 4, meanSparedFailures: 5 }),
            ],
          },
          { setting: START_3, judgedConfigurations: [buildJudgedConfiguration({ k: 3, passes: false })] },
        ],
        thresholds: EARLY_STOP_THRESHOLDS,
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(files.map(({ key }) => key)).to.deep.equal([
        'analyses/ana-3/controles-prealables.json',
        'analyses/ana-3/resultats.json',
      ]);
      expect(pages.map(({ key }) => key)).to.deep.equal(['analyses/ana-3/rapport.html']);
      expect(summary).to.deep.equal({
        stage: 'reglage',
        thetaThreshold: -2.4567,
        settings: [
          {
            setting: START_MINUS_3,
            numberOfConfigurations: 3,
            passingConfigurations: 2,
            // k = 5 fails with observed stop rates holding the thresholds: undecided for lack of passations
            undecidedConfigurations: 1,
            retainedConfigurationKey:
              'earlyStopConfidence=0.95_earlyStopConsecutiveFailures=4_earlyStopMinimumLength=6',
            validationPassed: null,
          },
          {
            setting: START_0,
            numberOfConfigurations: 2,
            passingConfigurations: 2,
            undecidedConfigurations: 0,
            retainedConfigurationKey:
              'earlyStopConfidence=0.95_earlyStopConsecutiveFailures=3_earlyStopMinimumLength=6',
            validationPassed: null,
          },
          {
            setting: START_3,
            numberOfConfigurations: 1,
            passingConfigurations: 0,
            undecidedConfigurations: 1,
            retainedConfigurationKey: null,
            validationPassed: null,
          },
        ],
        retainedConfigurationKeys: [
          'earlyStopConfidence=0.95_earlyStopConsecutiveFailures=4_earlyStopMinimumLength=6',
          'earlyStopConfidence=0.95_earlyStopConsecutiveFailures=3_earlyStopMinimumLength=6',
        ],
      });
      expect(files[1].value.settings.map(({ setting }) => setting)).to.deep.equal([START_MINUS_3, START_0, START_3]);
      expect(files[1].value).to.deep.include({ family: 'famille-3', stage: 'reglage', referenceAnalysisId: 'ana-2' });
    });

    it('checks the configuration retained for each start on new passations at the validation stage (H3.3)', function () {
      const { summary } = buildFamily3StageOutputs({
        stage: 'validation',
        manifest: { ...MANIFEST, links: { ...MANIFEST.links, tuningAnalysisId: 'ana-3-reglage' } },
        runs: RUNS,
        earlyStopThreshold: EARLY_STOP_THRESHOLD,
        preliminaryChecks: { ...PRELIMINARY_CHECKS, disjointSeries: { disjoint: true } },
        judgedSettings: [
          { setting: START_MINUS_3, judgedConfigurations: [buildJudgedConfiguration({ k: 4, passes: false })] },
          { setting: START_0, judgedConfigurations: [buildJudgedConfiguration({ k: 3 })] },
          // no configuration retained for this start at the tuning: nothing validated
          { setting: START_3, judgedConfigurations: [] },
        ],
        thresholds: EARLY_STOP_THRESHOLDS,
        generatedAt: '2026-12-11T10:00:00.000Z',
      });

      expect(summary.stage).to.equal('validation');
      expect(summary.settings.map(({ validationPassed }) => validationPassed)).to.deep.equal([false, true, null]);
      expect(summary.settings.map(({ numberOfConfigurations }) => numberOfConfigurations)).to.deep.equal([1, 1, 0]);
    });
  });
});
