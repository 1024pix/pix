import { expect } from 'chai';
import sinon from 'sinon';

import {
  findStopStep,
  summarizeStop,
  toAnswersForEarlyStop,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/early-stop-replay.js';
import {
  buildChallengesConfiguration,
  withChallengesConfiguration,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/configuration.js';
import { toPassationRecord } from '../../../../../scripts/simulations/simulate-capacity-estimation/passation-record.js';
import { simulatePassation } from '../../../../../scripts/simulations/simulate-capacity-estimation/simulate-passation.js';
import { buildChallengeBank, FAMILY_1_OVERRIDES, VERSION_CONFIGURATION } from '../helpers/simulation-fixtures.js';

const CONFIGURATION = Object.freeze({
  earlyStopConsecutiveFailures: 3,
  earlyStopMinimumLength: 4,
  earlyStopConfidence: 0.8,
});
const CAPACITY_THRESHOLD = -2;

function buildAnswer(answerStatus, estimatedCapacity, errorRate = 0.5) {
  return { answerStatus, estimatedCapacity, errorRate, challengeId: `challenge-${estimatedCapacity}` };
}

function findStop(answers, configuration = CONFIGURATION) {
  return findStopStep({
    answers,
    answersForEarlyStop: toAnswersForEarlyStop(answers),
    configuration,
    capacityThreshold: CAPACITY_THRESHOLD,
    maximumLength: 20,
  });
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | early-stop-replay', function () {
  describe('#findStopStep', function () {
    it('stops at the first step with k trailing failures and θ̂ probably below θ_seuil, once n_min is reached', function () {
      const answers = [
        buildAnswer('ko', -1),
        buildAnswer('ko', -2),
        buildAnswer('ko', -3),
        buildAnswer('ko', -4),
        buildAnswer('ko', -4.5),
      ];

      expect(findStop(answers)).to.equal(4);
    });

    it('does not stop before n_min, nor with θ̂ above θ_seuil, nor without k trailing failures', function () {
      const failuresBeforeMinimum = [buildAnswer('ko', -4), buildAnswer('ko', -5), buildAnswer('ko', -6)];
      const highEstimates = Array.from({ length: 6 }, () => buildAnswer('ko', 1));
      const interruptedSeries = [
        buildAnswer('ko', -4),
        buildAnswer('ko', -5),
        buildAnswer('ok', -4.5),
        buildAnswer('ko', -5),
        buildAnswer('ko', -5.5),
      ];

      expect(findStop(failuresBeforeMinimum)).to.be.null;
      expect(findStop(highEstimates)).to.be.null;
      expect(findStop(interruptedSeries)).to.be.null;
    });

    it('never counts a stop at the last question: it saves nothing', function () {
      const answers = [
        ...Array.from({ length: 19 }, (_, index) => buildAnswer(index % 2 === 0 ? 'ok' : 'ko', 0)),
        buildAnswer('ko', -5),
      ];

      expect(findStop(answers, { ...CONFIGURATION, earlyStopConsecutiveFailures: 1 })).to.be.null;
    });
  });

  describe('#summarizeStop', function () {
    it('counts the questions saved and the failures spared after the stop, with θ̂ at the stop and at the end', function () {
      const answers = [buildAnswer('ko', -1), buildAnswer('ko', -2), buildAnswer('ok', -1.8), buildAnswer('ko', -2.4)];

      expect(summarizeStop({ answers, stopStep: 2 })).to.deep.equal({
        stopped: true,
        stopStep: 2,
        savedQuestions: 2,
        sparedFailures: 1,
        estimateAtStop: -2,
        finalEstimate: -2.4,
      });
    });

    it('gives nothing saved without stop', function () {
      const answers = [buildAnswer('ko', -1)];

      expect(summarizeStop({ answers, stopStep: null })).to.deep.equal({
        stopped: false,
        stopStep: null,
        savedQuestions: 0,
        sparedFailures: 0,
        estimateAtStop: null,
        finalEstimate: -1,
      });
    });
  });

  describe('fidelity to the algorithm (family 3 analysis plan, section 3)', function () {
    beforeEach(function () {
      sinon.stub(Math, 'random').throws(new Error('Math.random must not be used during a seeded simulation'));
    });

    afterEach(function () {
      sinon.restore();
    });

    async function simulateRecordedAnswers({ cell, passationIndex, earlyStop }) {
      const challengesConfiguration = buildChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        planOverrides: {
          ...FAMILY_1_OVERRIDES,
          ...(earlyStop && { ...CONFIGURATION, earlyStopCapacityThreshold: CAPACITY_THRESHOLD }),
        },
        cell,
      });
      const { seed, simulationReport } = await simulatePassation({
        cellVersion: withChallengesConfiguration({ id: 1 }, challengesConfiguration),
        challenges: buildChallengeBank(),
        cell,
        passationIndex,
        locale: 'fr-fr',
      });
      return toPassationRecord({
        simulationId: 'sim-1',
        planName: 'famille-3',
        versionId: 1,
        cell,
        passationIndex,
        seed,
        simulationReport,
      }).answers;
    }

    it('stops a passation simulated with R4 where the replay stops the same passation simulated without R4', async function () {
      const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: -5 };
      const stopSteps = [];

      for (let passationIndex = 0; passationIndex < 10; passationIndex++) {
        const answersWithoutEarlyStop = await simulateRecordedAnswers({ cell, passationIndex, earlyStop: false });
        const answersWithEarlyStop = await simulateRecordedAnswers({ cell, passationIndex, earlyStop: true });
        const replayedStopStep = findStop(answersWithoutEarlyStop);

        expect(answersWithEarlyStop).to.have.lengthOf(replayedStopStep ?? answersWithoutEarlyStop.length);
        expect(answersWithEarlyStop).to.deep.equal(answersWithoutEarlyStop.slice(0, answersWithEarlyStop.length));
        stopSteps.push(replayedStopStep);
      }

      expect(stopSteps.filter((stopStep) => stopStep !== null)).not.to.be.empty;
    });
  });
});
