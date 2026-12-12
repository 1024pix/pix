import { expect } from 'chai';

import {
  assertValidCellConfigurations,
  buildChallengesConfiguration,
  expandGrid,
  expandRange,
  isFamily3Plan,
  parseSimulationPlan,
  withChallengesConfiguration,
} from '../../../../../scripts/simulations/simulate-capacity-estimation/configuration.js';
import { FlashAssessmentAlgorithmConfiguration } from '../../../../../src/certification/shared/domain/models/FlashAssessmentAlgorithmConfiguration.js';
import { EntityValidationError } from '../../../../../src/shared/domain/errors.js';

const FAMILY_1_GRID = {
  initialCapacity: [-6, -3, 0, 3, 6],
  variationPercent: [0.5, 0],
  capacity: { from: -7, to: 7, step: 0.5 },
};

const VERSION_CONFIGURATION = {
  maximumAssessmentLength: 32,
  challengesBetweenSameCompetence: 2,
  limitToOneQuestionPerTube: true,
  enablePassageByAllCompetences: true,
  variationPercent: 0.5,
  defaultCandidateCapacity: -3,
  defaultProbabilityToPickChallenge: 51,
  questionNumberToPickFromSkillList: [4, 9, 14, 19],
};

describe('Unit | Scripts | Simulations | simulate-capacity-estimation | configuration', function () {
  describe('#parseSimulationPlan', function () {
    it('accepts a valid plan and applies defaults', function () {
      const simulationPlan = parseSimulationPlan({ name: 'famille-1', locale: 'fr-fr', grid: FAMILY_1_GRID });

      expect(simulationPlan).to.deep.equal({
        name: 'famille-1',
        locale: 'fr-fr',
        accessibilityAdjustmentNeeded: false,
        challengesConfiguration: {},
        grid: FAMILY_1_GRID,
      });
    });

    it('refuses an unknown key', function () {
      const invalidPlan = { name: 'famille-1', locale: 'fr-fr', grid: FAMILY_1_GRID, unknownKey: true };

      expect(() => parseSimulationPlan(invalidPlan)).to.throw(/Invalid simulation plan.*unknownKey/);
    });

    it('refuses an unknown configuration key', function () {
      const invalidPlan = {
        name: 'famille-1',
        locale: 'fr-fr',
        grid: FAMILY_1_GRID,
        challengesConfiguration: { maximumLength: 20 },
      };

      expect(() => parseSimulationPlan(invalidPlan)).to.throw(/maximumLength/);
    });

    it('refuses a wrong type', function () {
      const invalidPlan = { name: 'famille-1', locale: 'fr-fr', grid: { capacity: 3 } };

      expect(() => parseSimulationPlan(invalidPlan)).to.throw(/Invalid simulation plan/);
    });

    it('accepts true capacities taken from the bank, only for the true capacity', function () {
      const bankGrid = { ...FAMILY_1_GRID, capacity: { fromBank: { rank: 10 }, step: 0.5 } };

      expect(parseSimulationPlan({ name: 'famille-1', locale: 'fr-fr', grid: bankGrid }).grid.capacity).to.deep.equal({
        fromBank: { rank: 10 },
        step: 0.5,
      });
      expect(() =>
        parseSimulationPlan({
          name: 'famille-1',
          locale: 'fr-fr',
          grid: { ...FAMILY_1_GRID, initialCapacity: { fromBank: { rank: 10 }, step: 0.5 } },
        }),
      ).to.throw(/Invalid simulation plan/);
      expect(() =>
        parseSimulationPlan({
          name: 'famille-1',
          locale: 'fr-fr',
          grid: { ...FAMILY_1_GRID, capacity: { fromBank: { rank: 0 }, step: 0.5 } },
        }),
      ).to.throw(/Invalid simulation plan/);
    });

    it('accepts true capacities around θ_seuil of the early stop, and refuses an incomplete one', function () {
      const thresholdGrid = {
        ...FAMILY_1_GRID,
        capacity: { aroundEarlyStopThreshold: { easiestShare: 0.1, successRate: 0.15, indifferenceZone: 1 } },
      };
      const incompleteGrid = { ...FAMILY_1_GRID, capacity: { aroundEarlyStopThreshold: { easiestShare: 0.1 } } };

      expect(parseSimulationPlan({ name: 'famille-3', locale: 'fr-fr', grid: thresholdGrid }).grid.capacity).to.deep.equal(
        thresholdGrid.capacity,
      );
      expect(() => parseSimulationPlan({ name: 'famille-3', locale: 'fr-fr', grid: incompleteGrid })).to.throw(
        /Invalid simulation plan/,
      );
    });

    describe('family 3: configurations of R4', function () {
      const EARLY_STOP = {
        grid: {
          earlyStopConsecutiveFailures: [3, 4, 5],
          earlyStopMinimumLength: [4, 6, 8, 10],
          earlyStopConfidence: [0.8, 0.9, 0.95, 0.99],
        },
      };
      const THRESHOLD_CAPACITY = {
        aroundEarlyStopThreshold: { easiestShare: 0.1, successRate: 0.15, indifferenceZone: 1 },
      };

      it('accepts the grid of R4 with the capacities around θ_seuil, and recognizes a family 3 plan', function () {
        const simulationPlan = parseSimulationPlan({
          name: 'famille-3',
          locale: 'fr-fr',
          earlyStop: EARLY_STOP,
          grid: { ...FAMILY_1_GRID, capacity: THRESHOLD_CAPACITY },
        });

        expect(simulationPlan.earlyStop).to.deep.equal(EARLY_STOP);
        expect(isFamily3Plan(simulationPlan)).to.be.true;
        expect(isFamily3Plan({ name: 'famille-1', grid: FAMILY_1_GRID })).to.be.false;
      });

      it('refuses the grid of R4 without the capacities around θ_seuil, and an invalid confidence', function () {
        expect(() =>
          parseSimulationPlan({ name: 'famille-3', locale: 'fr-fr', earlyStop: EARLY_STOP, grid: FAMILY_1_GRID }),
        ).to.throw(/earlyStop needs the capacities around θ_seuil/);
        expect(() =>
          parseSimulationPlan({
            name: 'famille-3',
            locale: 'fr-fr',
            earlyStop: { grid: { ...EARLY_STOP.grid, earlyStopConfidence: [1] } },
            grid: { ...FAMILY_1_GRID, capacity: THRESHOLD_CAPACITY },
          }),
        ).to.throw(/Invalid simulation plan/);
      });

      it('accepts the passations of the tuning and validation series, the validation ending after the tuning', function () {
        const parseWithRounds = (rounds) =>
          parseSimulationPlan({
            name: 'famille-3',
            locale: 'fr-fr',
            earlyStop: { ...EARLY_STOP, rounds },
            grid: { ...FAMILY_1_GRID, capacity: THRESHOLD_CAPACITY },
          });

        expect(parseWithRounds({ tuningTo: 5000, validationTo: 10000 }).earlyStop.rounds).to.deep.equal({
          tuningTo: 5000,
          validationTo: 10000,
        });
        expect(() => parseWithRounds({ tuningTo: 5000, validationTo: 5000 })).to.throw(/Invalid simulation plan/);
      });
    });

    it('refuses a grid without true capacity', function () {
      const invalidPlan = { name: 'famille-1', locale: 'fr-fr', grid: { initialCapacity: [-3] } };

      expect(() => parseSimulationPlan(invalidPlan)).to.throw(/Invalid simulation plan/);
    });

    describe('family 2: target profiles', function () {
      const REFERENCE_ANALYSIS_ID = '69f66b6f-e250-4dae-8678-8c12baa1fff1';

      function buildFamily2Plan({ targetProfiles, gridProfileIds, positions = [4, 9, 14, 19] }) {
        return {
          name: 'famille-2',
          referenceAnalysisId: REFERENCE_ANALYSIS_ID,
          locale: 'fr-fr',
          challengesConfiguration: { questionNumberToPickFromSkillList: positions },
          targetProfiles,
          grid: {
            initialCapacity: [-3],
            variationPercent: [0.5],
            ...(gridProfileIds && { targetProfileId: gridProfileIds }),
            capacity: [0],
          },
        };
      }

      it('accepts target profiles named in the grid, with the reference analysis', function () {
        const simulationPlan = parseSimulationPlan(
          buildFamily2Plan({
            targetProfiles: [{ id: 'profil-1', skillIds: ['skill1', 'skill2'] }],
            gridProfileIds: ['profil-1'],
          }),
        );

        expect(simulationPlan.referenceAnalysisId).to.equal(REFERENCE_ANALYSIS_ID);
        expect(simulationPlan.targetProfiles).to.deep.equal([{ id: 'profil-1', skillIds: ['skill1', 'skill2'] }]);
        expect(expandGrid(simulationPlan.grid)).to.deep.equal([
          { initialCapacity: -3, variationPercent: 0.5, targetProfileId: 'profil-1', capacity: 0 },
        ]);
      });

      it('refuses a grid profile missing from the target profiles', function () {
        const invalidPlan = buildFamily2Plan({
          targetProfiles: [{ id: 'profil-1', skillIds: ['skill1'] }],
          gridProfileIds: ['profil-1', 'profil-2'],
        });

        expect(() => parseSimulationPlan(invalidPlan)).to.throw(/unknown target profile in the grid: profil-2/);
      });

      it('refuses imposed positions without a target profile in the grid', function () {
        const invalidPlan = buildFamily2Plan({ targetProfiles: undefined, gridProfileIds: undefined });

        expect(() => parseSimulationPlan(invalidPlan)).to.throw(/imposed positions .* need a grid targetProfileId/);
      });

      it('accepts a plan without positions nor profile (family 1)', function () {
        const family1Plan = buildFamily2Plan({ targetProfiles: undefined, gridProfileIds: undefined, positions: null });

        expect(() => parseSimulationPlan(family1Plan)).not.to.throw();
      });

      it('refuses a duplicated skill in a profile, and an empty profile', function () {
        const duplicatedSkillPlan = buildFamily2Plan({
          targetProfiles: [{ id: 'profil-1', skillIds: ['skill1', 'skill1'] }],
          gridProfileIds: ['profil-1'],
        });
        const emptyProfilePlan = buildFamily2Plan({
          targetProfiles: [{ id: 'profil-1', skillIds: [] }],
          gridProfileIds: ['profil-1'],
        });

        expect(() => parseSimulationPlan(duplicatedSkillPlan)).to.throw(/Invalid simulation plan/);
        expect(() => parseSimulationPlan(emptyProfilePlan)).to.throw(/Invalid simulation plan/);
      });
    });
  });

  describe('#expandRange', function () {
    it('gives 29 values from -7 to 7 without rounding error', function () {
      const values = expandRange({ from: -7, to: 7, step: 0.5 });

      expect(values).to.have.lengthOf(29);
      expect(values[0]).to.equal(-7);
      expect(values[15]).to.equal(0.5);
      expect(values.at(-1)).to.equal(7);
    });

    it('keeps decimal steps exact', function () {
      expect(expandRange({ from: 0, to: 0.3, step: 0.1 })).to.deep.equal([0, 0.1, 0.2, 0.3]);
    });
  });

  describe('#expandGrid', function () {
    it('gives the 290 cells of family 1, without duplicate', function () {
      const cells = expandGrid(FAMILY_1_GRID);

      const distinctCells = new Set(cells.map((cell) => JSON.stringify(cell)));
      expect(cells).to.have.lengthOf(290);
      expect(distinctCells.size).to.equal(290);
      expect(cells[0]).to.deep.equal({ initialCapacity: -6, variationPercent: 0.5, capacity: -7 });
    });

    it('does not modify the grid', function () {
      const grid = structuredClone(FAMILY_1_GRID);

      expandGrid(grid);

      expect(grid).to.deep.equal(FAMILY_1_GRID);
    });
  });

  describe('#buildChallengesConfiguration', function () {
    it('applies priorities: version < plan < cell', function () {
      const configuration = buildChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        planOverrides: { maximumAssessmentLength: 20, challengesBetweenSameCompetence: 6, variationPercent: 0.3 },
        cell: { initialCapacity: 0, variationPercent: 0, capacity: 2.5 },
      });

      expect(configuration).to.be.instanceOf(FlashAssessmentAlgorithmConfiguration);
      expect(configuration.maximumAssessmentLength).to.equal(20);
      expect(configuration.challengesBetweenSameCompetence).to.equal(6);
      expect(configuration.limitToOneQuestionPerTube).to.equal(true);
      expect(configuration.variationPercent).to.equal(0);
      expect(configuration.defaultCandidateCapacity).to.equal(0);
    });

    it('disables questionNumberToPickFromSkillList when the plan sets it to null', function () {
      const configuration = buildChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        planOverrides: { questionNumberToPickFromSkillList: null },
        cell: { capacity: 0 },
      });

      expect(configuration.questionNumberToPickFromSkillList).to.be.null;
    });

    it('keeps the target profile out of the algorithm configuration', function () {
      const configuration = buildChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        planOverrides: {},
        cell: { capacity: 0, targetProfileId: 'profil-1' },
      });

      expect(configuration).not.to.have.property('targetProfileId');
      expect(configuration.questionNumberToPickFromSkillList).to.deep.equal([4, 9, 14, 19]);
    });

    it('accepts an algorithm setting in the cell', function () {
      const configuration = buildChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        planOverrides: {},
        cell: { challengesBetweenSameCompetence: 5, capacity: 0 },
      });

      expect(configuration.challengesBetweenSameCompetence).to.equal(5);
    });

    it('refuses an invalid configuration', function () {
      expect(() =>
        buildChallengesConfiguration({
          versionConfiguration: VERSION_CONFIGURATION,
          planOverrides: { variationPercent: 2 },
          cell: { capacity: 0 },
        }),
      ).to.throw(EntityValidationError);
    });

    it('does not modify its inputs', function () {
      const versionConfiguration = structuredClone(VERSION_CONFIGURATION);
      const planOverrides = { questionNumberToPickFromSkillList: null };
      const cell = { initialCapacity: 3, capacity: 0 };

      buildChallengesConfiguration({ versionConfiguration, planOverrides, cell });

      expect(versionConfiguration).to.deep.equal(VERSION_CONFIGURATION);
      expect(planOverrides).to.deep.equal({ questionNumberToPickFromSkillList: null });
      expect(cell).to.deep.equal({ initialCapacity: 3, capacity: 0 });
    });
  });

  describe('#withChallengesConfiguration', function () {
    it('keeps the version id, carries the cell configuration and leaves the version untouched', function () {
      const loadedVersion = { id: 12, challengesConfiguration: VERSION_CONFIGURATION };
      const cellConfiguration = buildChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        planOverrides: {},
        cell: { initialCapacity: 6, capacity: 0 },
      });

      const cellVersion = withChallengesConfiguration(loadedVersion, cellConfiguration);

      expect(cellVersion.id).to.equal(12);
      expect(cellVersion.challengesConfiguration).to.equal(cellConfiguration);
      expect(loadedVersion.challengesConfiguration).to.equal(VERSION_CONFIGURATION);
    });
  });

  describe('#assertValidCellConfigurations', function () {
    it('accepts a grid whose cells are all valid', function () {
      const cells = expandGrid({ variationPercent: [0.5, 0], capacity: [0, 1] });

      expect(() =>
        assertValidCellConfigurations({ versionConfiguration: VERSION_CONFIGURATION, planOverrides: {}, cells }),
      ).not.to.throw();
    });

    it('lists every invalid cell before the run starts', function () {
      const cells = expandGrid({ variationPercent: [0.5, 2], capacity: [0, 1] });

      expect(() =>
        assertValidCellConfigurations({ versionConfiguration: VERSION_CONFIGURATION, planOverrides: {}, cells }),
      ).to.throw(/Invalid cell configurations: capacity=0_variationPercent=2 \(.*\); capacity=1_variationPercent=2 \(/);
    });
  });
});
