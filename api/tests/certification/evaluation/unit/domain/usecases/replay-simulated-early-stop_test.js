import { expect } from 'chai';

import { replaySimulatedEarlyStop } from '../../../../../../src/certification/evaluation/domain/usecases/replay-simulated-early-stop.js';

const LOW_CAPACITY_STEP = { estimatedCapacity: -5, errorRate: 0.5 };

function buildRecordedAnswers(answerStatuses) {
  return answerStatuses.map((answerStatus, index) => ({
    challengeId: `challenge${index + 1}`,
    answerStatus,
    ...LOW_CAPACITY_STEP,
  }));
}

function buildConfiguration(overrides) {
  return {
    earlyStopConsecutiveFailures: 3,
    earlyStopMinimumLength: 4,
    earlyStopCapacityThreshold: -3,
    earlyStopConfidence: 0.9,
    ...overrides,
  };
}

const ONE_SUCCESS_THEN_FIVE_FAILURES = buildRecordedAnswers(['ok', 'ko', 'ko', 'ko', 'ko', 'ko']);

describe('Unit | Domain | Usecases | replay-simulated-early-stop', function () {
  it('should give, for each configuration, the first step where the early stop applies', function () {
    // when
    const [replayedPassation] = replaySimulatedEarlyStop({
      configurations: [
        buildConfiguration(),
        buildConfiguration({ earlyStopConsecutiveFailures: 5 }),
        buildConfiguration({ earlyStopMinimumLength: 5 }),
      ],
      maximumLength: 10,
      passations: [{ answers: ONE_SUCCESS_THEN_FIVE_FAILURES }],
    });

    // then
    expect(replayedPassation.stopSteps).to.deep.equal([4, 6, 5]);
  });

  it('should give null when the capacity is not probably below the threshold of the configuration', function () {
    // when
    const [replayedPassation] = replaySimulatedEarlyStop({
      configurations: [buildConfiguration({ earlyStopCapacityThreshold: -6 })],
      maximumLength: 10,
      passations: [{ answers: ONE_SUCCESS_THEN_FIVE_FAILURES }],
    });

    // then
    expect(replayedPassation.stopSteps).to.deep.equal([null]);
  });

  it('should not check a stop at the last question, as it saves nothing', function () {
    // when
    const [replayedPassation] = replaySimulatedEarlyStop({
      configurations: [buildConfiguration({ earlyStopConsecutiveFailures: 5 })],
      maximumLength: 6,
      passations: [{ answers: ONE_SUCCESS_THEN_FIVE_FAILURES }],
    });

    // then
    expect(replayedPassation.stopSteps).to.deep.equal([null]);
  });

  it('should give one result per passation, in the same order', function () {
    // when
    const replayedPassations = replaySimulatedEarlyStop({
      configurations: [buildConfiguration()],
      maximumLength: 10,
      passations: [
        { answers: ONE_SUCCESS_THEN_FIVE_FAILURES },
        { answers: buildRecordedAnswers(['ok', 'ok', 'ok', 'ok', 'ok']) },
        { answers: [] },
      ],
    });

    // then
    expect(replayedPassations).to.deep.equal([{ stopSteps: [4] }, { stopSteps: [null] }, { stopSteps: [null] }]);
  });
});
