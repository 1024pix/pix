import { expect } from 'chai';
import sinon from 'sinon';

import {
  buildChallengesConfiguration,
  withChallengesConfiguration,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/configuration.js';
import { simulatePassation } from '../../../../../scripts/simulations/simulate-capacity-estimation/simulate-passation.js';
import { buildChallengeBank, FAMILY_1_OVERRIDES, VERSION_CONFIGURATION } from '../helpers/simulation-fixtures.js';

function buildCellVersion(cell) {
  const challengesConfiguration = buildChallengesConfiguration({
    versionConfiguration: VERSION_CONFIGURATION,
    planOverrides: FAMILY_1_OVERRIDES,
    cell,
  });
  return withChallengesConfiguration({ id: 1 }, challengesConfiguration);
}

function simulateCell(cell, passationIndex) {
  return simulatePassation({
    cellVersion: buildCellVersion(cell),
    challenges: buildChallengeBank(),
    cell,
    passationIndex,
    locale: 'fr-fr',
  });
}

function toAnsweredChallengeIds(simulationReport) {
  return simulationReport.map(({ challenge, answerStatus }) => `${challenge.id}:${answerStatus}`);
}

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | simulate-passation', function () {
  beforeEach(function () {
    // guard: any random draw that is not injected makes the test fail
    sinon.stub(Math, 'random').throws(new Error('Math.random must not be used during a seeded simulation'));
  });

  afterEach(function () {
    sinon.restore();
  });

  it('replays the same passation for the same seed', async function () {
    const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: 1.5 };

    const firstRun = await simulateCell(cell, 7);
    const secondRun = await simulateCell(cell, 7);

    expect(firstRun.simulationReport).to.have.lengthOf(20);
    expect(secondRun.seed).to.equal(firstRun.seed);
    expect(secondRun.simulationReport).to.deep.equal(firstRun.simulationReport);
  });

  it('gives different passations for two passation indexes', async function () {
    const cell = { initialCapacity: -3, variationPercent: 0.5, capacity: 1.5 };

    const firstRun = await simulateCell(cell, 7);
    const otherRun = await simulateCell(cell, 8);

    expect(toAnsweredChallengeIds(otherRun.simulationReport)).not.to.deep.equal(
      toAnsweredChallengeIds(firstRun.simulationReport),
    );
  });

  it('pairs settings: same seed when only the setting differs', async function () {
    const currentSettingRun = await simulateCell({ initialCapacity: -3, variationPercent: 0.5, capacity: 1.5 }, 7);
    const otherSettingRun = await simulateCell({ initialCapacity: 3, variationPercent: 0, capacity: 1.5 }, 7);

    expect(otherSettingRun.seed).to.equal(currentSettingRun.seed);
  });

  it('applies variationPercent = 0 (no capping) instead of falling back to the version value', async function () {
    // from a start of 0, the capping limits the first move to ±0.5 (variationPercent 0.5)
    const cappedRun = await simulateCell({ initialCapacity: 0, variationPercent: 0.5, capacity: 6 }, 3);
    const uncappedRun = await simulateCell({ initialCapacity: 0, variationPercent: 0, capacity: 6 }, 3);

    expect(cappedRun.simulationReport[0].capacity).to.be.closeTo(0.5, 1e-9);
    expect(uncappedRun.simulationReport[0].capacity).to.be.above(0.5);
  });

  it('applies the cell starting capacity', async function () {
    const { simulationReport } = await simulateCell({ initialCapacity: 6, variationPercent: 0.5, capacity: 1.5 }, 0);

    expect(simulationReport[0].challenge.difficulty).to.be.above(3);
  });

  it('respects the gap between two challenges of the same competence', async function () {
    const { simulationReport } = await simulateCell({ initialCapacity: -3, variationPercent: 0.5, capacity: 0 }, 2);

    const competenceIds = simulationReport.map(({ challenge }) => challenge.skill.competenceId);
    const violations = competenceIds.filter((competenceId, answerIndex) =>
      competenceIds.slice(Math.max(0, answerIndex - 6), answerIndex).includes(competenceId),
    );
    expect(violations).to.be.empty;
  });
});
