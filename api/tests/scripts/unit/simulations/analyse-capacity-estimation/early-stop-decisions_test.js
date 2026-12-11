import { expect } from 'chai';

import {
  chooseEarlyStopConfiguration,
  judgeEarlyStopConfiguration,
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
});
