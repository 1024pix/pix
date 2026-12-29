import { expect } from 'chai';
import sinon from 'sinon';

import { Answer } from '../../../../../../src/certification/evaluation/domain/models/Answer.js';
import { getCapacityAndErrorRateHistory } from '../../../../../../src/certification/evaluation/domain/services/algorithm-methods/flash.js';
import { recalculateSimulatedCapacities } from '../../../../../../src/certification/evaluation/domain/usecases/recalculate-simulated-capacities.js';
import { SCOPES } from '../../../../../../src/certification/shared/domain/models/Scopes.js';
import { EntityValidationError, NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.js';

const VERSION_ID = 12;

const CALIBRATIONS = [
  { challengeId: 'challenge1', difficulty: -2, discriminant: 1.2 },
  { challengeId: 'challenge2', difficulty: 0.5, discriminant: 2 },
  { challengeId: 'challenge3', difficulty: 1.5, discriminant: 0.8 },
  { challengeId: 'challenge4', difficulty: 3, discriminant: 1.6 },
];

const PASSATION_ANSWERS = [
  { challengeId: 'challenge2', answerStatus: 'ok' },
  { challengeId: 'challenge4', answerStatus: 'ko' },
  { challengeId: 'challenge3', answerStatus: 'ok' },
];

function computeReferenceSteps({ answers, initialCapacity, variationPercent }) {
  return getCapacityAndErrorRateHistory({
    allAnswers: answers.map(({ challengeId, answerStatus }) => new Answer({ challengeId, result: answerStatus })),
    challenges: CALIBRATIONS.map(({ challengeId, difficulty, discriminant }) => ({
      id: challengeId,
      difficulty,
      discriminant,
    })),
    capacity: initialCapacity,
    variationPercent,
  }).map(({ capacity, errorRate }, index) => ({ challengeId: answers[index].challengeId, capacity, errorRate }));
}

describe('Unit | Domain | Usecases | recalculate-simulated-capacities', function () {
  let versionApi;
  let simulatorCalibrationRepository;

  beforeEach(function () {
    const version = domainBuilder.certification.configuration
      .versionBuilder()
      .withParameters({
        scope: SCOPES.CORE,
        id: VERSION_ID,
        challengesConfiguration: {
          maximumAssessmentLength: 32,
          challengesBetweenSameCompetence: 2,
          limitToOneQuestionPerTube: true,
          enablePassageByAllCompetences: true,
          variationPercent: 0.5,
          defaultCandidateCapacity: -3,
          defaultProbabilityToPickChallenge: 51,
        },
      })
      .build();
    versionApi = { getById: sinon.stub().withArgs({ id: VERSION_ID }).resolves(version) };
    simulatorCalibrationRepository = {
      findByVersionId: sinon.stub().withArgs({ versionId: VERSION_ID }).resolves(CALIBRATIONS),
    };
  });

  it('should give the capacity and error rate after each answer, with the version calibrations and settings', async function () {
    // when
    const [recalculatedPassation] = await recalculateSimulatedCapacities({
      versionId: VERSION_ID,
      passations: [{ answers: PASSATION_ANSWERS }],
      versionApi,
      simulatorCalibrationRepository,
    });

    // then
    expect(recalculatedPassation.steps).to.deep.equal(
      computeReferenceSteps({ answers: PASSATION_ANSWERS, initialCapacity: -3, variationPercent: 0.5 }),
    );
  });

  it('should use the given initial capacity and variation percent over those of the version', async function () {
    // when
    const [recalculatedPassation] = await recalculateSimulatedCapacities({
      versionId: VERSION_ID,
      initialCapacity: 1,
      variationPercent: 0.2,
      passations: [{ answers: PASSATION_ANSWERS }],
      versionApi,
      simulatorCalibrationRepository,
    });

    // then
    expect(recalculatedPassation.steps).to.deep.equal(
      computeReferenceSteps({ answers: PASSATION_ANSWERS, initialCapacity: 1, variationPercent: 0.2 }),
    );
  });

  it('should give one result per passation, in the same order', async function () {
    // when
    const recalculatedPassations = await recalculateSimulatedCapacities({
      versionId: VERSION_ID,
      passations: [
        { answers: PASSATION_ANSWERS },
        { answers: [{ challengeId: 'challenge1', answerStatus: 'ko' }] },
        { answers: [] },
      ],
      versionApi,
      simulatorCalibrationRepository,
    });

    // then
    expect(recalculatedPassations.map(({ steps }) => steps.map(({ challengeId }) => challengeId))).to.deep.equal([
      ['challenge2', 'challenge4', 'challenge3'],
      ['challenge1'],
      [],
    ]);
  });

  it('should throw an EntityValidationError naming the answered challenges not calibrated in the version', async function () {
    // when
    const error = await catchErr(recalculateSimulatedCapacities)({
      versionId: VERSION_ID,
      passations: [
        { answers: [{ challengeId: 'unknown1', answerStatus: 'ok' }] },
        {
          answers: [
            { challengeId: 'unknown1', answerStatus: 'ko' },
            { challengeId: 'unknown2', answerStatus: 'ok' },
          ],
        },
      ],
      versionApi,
      simulatorCalibrationRepository,
    });

    // then
    expect(error).to.be.instanceOf(EntityValidationError);
    expect(error.invalidAttributes).to.deep.equal([
      { attribute: 'passations', message: 'Challenges not calibrated in the version: unknown1, unknown2' },
    ]);
  });

  it('should throw a NotFoundError when the version does not exist', async function () {
    // given
    versionApi.getById.resolves(null);

    // when
    const error = await catchErr(recalculateSimulatedCapacities)({
      versionId: 404,
      passations: [{ answers: [] }],
      versionApi,
      simulatorCalibrationRepository,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(simulatorCalibrationRepository.findByVersionId).not.to.have.been.called;
  });
});
