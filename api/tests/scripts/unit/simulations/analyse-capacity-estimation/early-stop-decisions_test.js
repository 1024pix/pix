import { expect } from 'chai';

import {
  chooseEarlyStopConfiguration,
  computeMaximumFalseStops,
  computeMinimumUsefulStops,
  estimateRequiredPassations,
  judgeEarlyStopConfiguration,
  listUndecidedConfigurations,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/early-stop-decisions.js';
import { EARLY_STOP_THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';

function buildStatistics({
  n = 2000,
  stopRateUpperBound = 0,
  stopRateLowerBound = 0,
  stopRate = 0,
  meanSparedFailures = 0,
}) {
  return { n, stopRateUpperBound, stopRateLowerBound, stopRate, meanSparedFailures };
}

function buildJudged({ configurationKey, passes = true, meanSparedFailures, falseStopRate }) {
  return {
    configurationKey,
    verdicts: { 'H3.1': passes, 'H3.2': passes },
    statisticsBelow: buildStatistics({ meanSparedFailures }),
    statisticsAbove: buildStatistics({ stopRate: falseStopRate }),
  };
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | early-stop-decisions', function () {
  describe('#judgeEarlyStopConfiguration', function () {
    it('passes H3.1 with an upper bound of the false stops at most 1 %, H3.2 with a lower bound of the stops at least 80 %', function () {
      const verdicts = judgeEarlyStopConfiguration({
        statisticsAbove: buildStatistics({ stopRateUpperBound: 0.0097 }),
        statisticsBelow: buildStatistics({ stopRateLowerBound: 0.8001 }),
        thresholds: EARLY_STOP_THRESHOLDS,
      });
      const failedVerdicts = judgeEarlyStopConfiguration({
        statisticsAbove: buildStatistics({ stopRateUpperBound: 0.0103 }),
        statisticsBelow: buildStatistics({ stopRateLowerBound: 0.7996 }),
        thresholds: EARLY_STOP_THRESHOLDS,
      });

      expect(verdicts).to.deep.equal({ 'H3.1': true, 'H3.2': true });
      expect(failedVerdicts).to.deep.equal({ 'H3.1': false, 'H3.2': false });
    });

    it('fails both without passations at the capacities of the criteria', function () {
      const verdicts = judgeEarlyStopConfiguration({
        statisticsAbove: buildStatistics({ n: 0 }),
        statisticsBelow: buildStatistics({ n: 0, stopRateLowerBound: 1 }),
        thresholds: EARLY_STOP_THRESHOLDS,
      });

      expect(verdicts).to.deep.equal({ 'H3.1': false, 'H3.2': false });
    });
  });

  describe('#chooseEarlyStopConfiguration', function () {
    it('retains the passing configuration sparing the most failures, then the one with the fewest false stops', function () {
      const retained = chooseEarlyStopConfiguration([
        buildJudged({ configurationKey: 'k3', meanSparedFailures: 5, falseStopRate: 0.004 }),
        buildJudged({ configurationKey: 'k4', meanSparedFailures: 5, falseStopRate: 0.001 }),
        buildJudged({ configurationKey: 'k5', meanSparedFailures: 3, falseStopRate: 0 }),
        buildJudged({ configurationKey: 'failing', passes: false, meanSparedFailures: 9, falseStopRate: 0 }),
      ]);

      expect(retained).to.equal('k4');
    });

    it('retains nothing when no configuration passes', function () {
      expect(chooseEarlyStopConfiguration([buildJudged({ configurationKey: 'k3', passes: false })])).to.be.null;
    });
  });

  describe('#computeMaximumFalseStops and #computeMinimumUsefulStops', function () {
    it('gives the counts holding H3.1 and H3.2 for a number of passations', function () {
      expect(computeMaximumFalseStops({ numberOfPassations: 2000, thresholds: EARLY_STOP_THRESHOLDS })).to.equal(12);
      expect(computeMinimumUsefulStops({ numberOfPassations: 2000, thresholds: EARLY_STOP_THRESHOLDS })).to.equal(1630);
      expect(computeMaximumFalseStops({ numberOfPassations: 100, thresholds: EARLY_STOP_THRESHOLDS })).to.be.null;
    });
  });

  describe('#estimateRequiredPassations', function () {
    it('finds the passations per capacity concluding with the same observed stop rates, null beyond 50 000', function () {
      // k = 3, n_min = 10, 1 − α = 0.9 at the start −3 (tuning of 2026-12-12): 0.7 % false stops, 82.4 % useful stops
      expect(
        estimateRequiredPassations({
          stopRateBelow: 0.824,
          stopRateAbove: 0.007,
          fromPassations: 2000,
          thresholds: EARLY_STOP_THRESHOLDS,
        }),
      ).to.equal(3200);
      expect(
        estimateRequiredPassations({
          stopRateBelow: 0.8,
          stopRateAbove: 0.007,
          fromPassations: 2000,
          thresholds: EARLY_STOP_THRESHOLDS,
        }),
      ).to.be.null;
    });
  });

  describe('#listUndecidedConfigurations', function () {
    it('keeps the failing configurations whose observed stop rates hold the thresholds, fewest passations needed first', function () {
      const judge = ({ configurationKey, verdicts, stopRateBelow, stopRateAbove }) => ({
        configurationKey,
        verdicts,
        statisticsBelow: buildStatistics({ stopRate: stopRateBelow }),
        statisticsAbove: buildStatistics({ stopRate: stopRateAbove }),
      });

      const undecided = listUndecidedConfigurations({
        judgedConfigurations: [
          judge({
            configurationKey: 'far',
            verdicts: { 'H3.1': true, 'H3.2': false },
            stopRateBelow: 0.8065,
            stopRateAbove: 0.0045,
          }),
          judge({
            configurationKey: 'close',
            verdicts: { 'H3.1': false, 'H3.2': true },
            stopRateBelow: 0.824,
            stopRateAbove: 0.007,
          }),
          // observed false stops above 1 %: more passations would not help
          judge({
            configurationKey: 'too-many-false-stops',
            verdicts: { 'H3.1': false, 'H3.2': true },
            stopRateBelow: 0.827,
            stopRateAbove: 0.0105,
          }),
          judge({
            configurationKey: 'passing',
            verdicts: { 'H3.1': true, 'H3.2': true },
            stopRateBelow: 0.95,
            stopRateAbove: 0.001,
          }),
        ],
        thresholds: EARLY_STOP_THRESHOLDS,
      });

      expect(undecided).to.deep.equal([
        { configurationKey: 'close', failedHypotheses: ['H3.1'], requiredPassations: 3200 },
        { configurationKey: 'far', failedHypotheses: ['H3.2'], requiredPassations: 10400 },
      ]);
    });
  });
});
