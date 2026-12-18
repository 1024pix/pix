import { expect } from 'chai';

import {
  expandEarlyStopGrid,
  summarizeConfigurationAtCapacity,
  toEarlyStopFeatures,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/early-stop-statistics.js';
import { EARLY_STOP_THRESHOLDS } from '../../../../../scripts/simulations/analyse-capacity-estimation/thresholds.js';

function buildAnswer(answerStatus, estimatedCapacity) {
  return { answerStatus, estimatedCapacity, errorRate: 0.4, challengeId: `challenge-${estimatedCapacity}` };
}

// four failures with a falling θ̂, then a success and a failure
const ANSWERS = [
  buildAnswer('ko', -1),
  buildAnswer('ko', -2),
  buildAnswer('ko', -3),
  buildAnswer('ko', -4),
  buildAnswer('ok', -3.6),
  buildAnswer('ko', -3.9),
];

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | early-stop-statistics', function () {
  describe('#expandEarlyStopGrid', function () {
    it('gives the 48 configurations of the family 3 grid, each with a stable key', function () {
      const configurations = expandEarlyStopGrid({
        earlyStopConsecutiveFailures: [3, 4, 5],
        earlyStopMinimumLength: [4, 6, 8, 10],
        earlyStopConfidence: [0.8, 0.9, 0.95, 0.99],
      });

      expect(configurations).to.have.lengthOf(48);
      expect(configurations[0]).to.deep.equal({
        configurationKey: 'earlyStopConfidence=0.8_earlyStopConsecutiveFailures=3_earlyStopMinimumLength=4',
        earlyStopConsecutiveFailures: 3,
        earlyStopMinimumLength: 4,
        earlyStopConfidence: 0.8,
      });
    });
  });

  describe('#toEarlyStopFeatures', function () {
    it('keeps, for each configuration, the stop step, the failures spared and the θ̂ lost', function () {
      const configurations = [
        { earlyStopConsecutiveFailures: 3, earlyStopMinimumLength: 3, earlyStopConfidence: 0.8 },
        { earlyStopConsecutiveFailures: 5, earlyStopMinimumLength: 3, earlyStopConfidence: 0.8 },
      ];

      const features = toEarlyStopFeatures(
        { cell: { capacity: -4, initialCapacity: -3 }, passationIndex: 7, answers: ANSWERS },
        { configurations, capacityThreshold: -1, maximumLength: 20 },
      );

      expect(features).to.deep.equal({
        cellKey: 'capacity=-4_initialCapacity=-3',
        settingKey: 'initialCapacity=-3_variationPercent=null',
        capacity: -4,
        passationIndex: 7,
        stopSteps: [3, null],
        sparedFailures: [2, 0],
        informationLosses: [-3 - -3.9, null],
      });
    });
  });

  describe('#summarizeConfigurationAtCapacity', function () {
    function buildFeatures(stopSteps) {
      return stopSteps.map((stopStep) => ({
        stopSteps: [stopStep],
        sparedFailures: [stopStep === null ? 0 : 3],
        informationLosses: [stopStep === null ? null : -0.2],
      }));
    }

    it('gives the stop rate with its one-sided bounds, the questions saved, the failures spared and the θ̂ lost', function () {
      const statistics = summarizeConfigurationAtCapacity({
        features: buildFeatures([5, 5, null, 10]),
        configurationIndex: 0,
        maximumLength: 20,
        thresholds: EARLY_STOP_THRESHOLDS,
      });

      expect(statistics).to.deep.include({ n: 4, stoppedCount: 3, stopRate: 0.75, meanSparedFailures: 2.25 });
      expect(statistics.meanSavedQuestions).to.equal((15 + 15 + 0 + 10) / 4);
      expect(statistics.stopRateLowerBound).to.be.below(0.75);
      expect(statistics.stopRateUpperBound).to.be.above(0.75);
      expect(statistics.informationLoss.mean).to.be.closeTo(-0.2, 1e-12);
      expect(statistics.informationLoss.median).to.be.closeTo(-0.2, 1e-12);
    });
  });
});
