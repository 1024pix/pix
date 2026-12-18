import { expect } from 'chai';

import {
  buildRunConfiguration,
  countCompetenceGapViolations,
  resolveCellSetting,
  toPassationFeatures,
} from '../../../../../scripts/simulations/analyse-capacity-estimation/features.js';

const RUN_CONFIGURATION = { maximumAssessmentLength: 20, challengesBetweenSameCompetence: 6 };
const CELL = { initialCapacity: -3, variationPercent: 0.5, capacity: 1 };

function buildAnswers(estimates, competenceIds = estimates.map((_, index) => `competence${index}`)) {
  return estimates.map((estimatedCapacity, index) => ({
    challengeId: `challenge${index}`,
    competenceId: competenceIds[index],
    estimatedCapacity,
    errorRate: 1 - index * 0.01,
    numberOfAvailableChallenges: 40 - index,
  }));
}

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | features', function () {
  describe('#buildRunConfiguration', function () {
    it('takes the version configuration, overridden by the plan, like the simulation', function () {
      expect(
        buildRunConfiguration({
          versionConfiguration: { maximumAssessmentLength: 32, challengesBetweenSameCompetence: 6 },
          planOverrides: { maximumAssessmentLength: 20 },
        }),
      ).to.deep.equal({ maximumAssessmentLength: 20, challengesBetweenSameCompetence: 6 });
    });

    it('keeps only the plan overrides for a run started before the version configuration was recorded', function () {
      expect(
        buildRunConfiguration({ versionConfiguration: null, planOverrides: { maximumAssessmentLength: 20 } }),
      ).to.deep.equal({ maximumAssessmentLength: 20 });
    });
  });

  describe('#resolveCellSetting', function () {
    it('takes the cell value first, then the run configuration', function () {
      expect(
        resolveCellSetting({
          cell: { challengesBetweenSameCompetence: 5 },
          runConfiguration: RUN_CONFIGURATION,
          name: 'challengesBetweenSameCompetence',
        }),
      ).to.equal(5);
      expect(
        resolveCellSetting({ cell: {}, runConfiguration: RUN_CONFIGURATION, name: 'maximumAssessmentLength' }),
      ).to.equal(20);
      expect(resolveCellSetting({ cell: {}, runConfiguration: {}, name: 'maximumAssessmentLength' })).to.be.null;
    });

    it('reads the starting capacity of the plan as defaultCandidateCapacity', function () {
      expect(
        resolveCellSetting({ cell: {}, runConfiguration: { defaultCandidateCapacity: -3 }, name: 'initialCapacity' }),
      ).to.equal(-3);
    });
  });

  describe('#countCompetenceGapViolations', function () {
    it('counts answers whose competence is among the previous ones', function () {
      expect(countCompetenceGapViolations(['a', 'b', 'c', 'a', 'd', 'b'], 2)).to.equal(0);
      expect(countCompetenceGapViolations(['a', 'b', 'a', 'c', 'c'], 2)).to.equal(2);
    });
  });

  describe('#toPassationFeatures', function () {
    it('summarizes a complete passation', function () {
      const estimates = [-2, -1, 0, 0.5, 1, 1, 1.2, 1, 0.9, 1, ...Array(10).fill(1.1)];

      const features = toPassationFeatures(
        { cell: CELL, passationIndex: 4, seed: 99, answers: buildAnswers(estimates) },
        { runConfiguration: RUN_CONFIGURATION },
      );

      expect(features).to.deep.include({
        cellKey: 'capacity=1_initialCapacity=-3_variationPercent=0.5',
        passationIndex: 4,
        seed: 99,
        length: 20,
        expectedLength: 20,
        isShort: false,
        finalEstimate: 1.1,
        competenceGap: 6,
        gapViolations: 0,
        minimumAvailableChallenges: 21,
      });
      expect(features.error).to.be.closeTo(0.1, 1e-9);
      expect(features.finalErrorRate).to.be.closeTo(0.81, 1e-9);
      expect(features.deltas[0]).to.equal(1);
      expect(features.slope).to.be.closeTo((1 + 1 + 1 + 0.5 + 0.5 + 0 + 0.2 + 0.2 + 0.1 + 0.1) / 10, 1e-9);
      expect(features.absoluteErrors.at(-1)).to.be.closeTo(0.1, 1e-9);
      expect(Object.keys(features.competenceCounts)).to.have.lengthOf(20);
    });

    it('flags a passation shorter than expected, without slope when it has less than 10 answers', function () {
      const features = toPassationFeatures(
        { cell: CELL, passationIndex: 0, seed: 1, answers: buildAnswers([-2, -1, 0], ['a', 'b', 'a']) },
        { runConfiguration: { ...RUN_CONFIGURATION, challengesBetweenSameCompetence: 2 } },
      );

      expect(features.isShort).to.be.true;
      expect(features.slope).to.be.null;
      expect(features.gapViolations).to.equal(1);
      expect(features.competenceCounts).to.deep.equal({ a: 2, b: 1 });
    });

    it('does not check the competence gap when no gap is known', function () {
      const features = toPassationFeatures(
        { cell: CELL, passationIndex: 0, seed: 1, answers: buildAnswers([0]) },
        { runConfiguration: {} },
      );

      expect(features.gapViolations).to.be.null;
      expect(features.isShort).to.be.false;
    });
  });
});
