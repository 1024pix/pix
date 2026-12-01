import { expect } from 'chai';
import sinon from 'sinon';

import {
  buildChallengesConfiguration,
  withChallengesConfiguration,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/configuration.js';
import { simulatePassation } from '../../../../../scripts/simulations/simulate-capacity-estimation/simulate-passation.js';
import { CalibratedChallenge } from '../../../../../src/certification/evaluation/domain/models/CalibratedChallenge.js';
import { CalibratedChallengeSkill } from '../../../../../src/certification/evaluation/domain/models/CalibratedChallengeSkill.js';

const NUMBER_OF_COMPETENCES = 8;
const CHALLENGES_PER_COMPETENCE = 8;

const FAMILY_1_OVERRIDES = {
  maximumAssessmentLength: 20,
  challengesBetweenSameCompetence: 6,
  limitToOneQuestionPerTube: false,
  enablePassageByAllCompetences: false,
  defaultProbabilityToPickChallenge: 51,
  questionNumberToPickFromSkillList: null,
};

const VERSION_CONFIGURATION = {
  maximumAssessmentLength: 32,
  challengesBetweenSameCompetence: 2,
  limitToOneQuestionPerTube: true,
  enablePassageByAllCompetences: true,
  variationPercent: 0.5,
  defaultCandidateCapacity: -3,
  defaultProbabilityToPickChallenge: 51,
};

function buildChallengeBank() {
  return Array.from({ length: NUMBER_OF_COMPETENCES * CHALLENGES_PER_COMPETENCE }, (_, challengeIndex) => {
    const competenceIndex = challengeIndex % NUMBER_OF_COMPETENCES;
    return new CalibratedChallenge({
      id: `challenge${challengeIndex}`,
      difficulty: -6 + (12 * challengeIndex) / (NUMBER_OF_COMPETENCES * CHALLENGES_PER_COMPETENCE),
      discriminant: 1 + (challengeIndex % 3) * 0.3,
      blindnessCompatibility: 'OK',
      colorBlindnessCompatibility: 'OK',
      skill: new CalibratedChallengeSkill({
        id: `skill${challengeIndex}`,
        name: `@skill${challengeIndex}`,
        competenceId: `competence${competenceIndex}`,
        tubeId: `tube${challengeIndex}`,
      }),
    });
  });
}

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
