import { expect } from 'chai';

import { buildSimulationConfiguration } from '../../../../../scripts/simulations/analyse-capacity-estimation/simulation-configuration.js';

const PLAN = {
  locale: 'fr-fr',
  accessibilityAdjustmentNeeded: false,
  grid: {
    initialCapacity: [-3, 0],
    variationPercent: [0.5, 0],
    capacity: { from: -7, to: 7, step: 0.5 },
  },
};

describe('Unit | Scripts | Simulations | analyse-capacity-estimation | simulation-configuration', function () {
  describe('#buildSimulationConfiguration', function () {
    it('keeps as fixed only the settings the grid does not vary, and the grid as written in the plan', function () {
      const runConfiguration = {
        maximumAssessmentLength: 20,
        enablePassageByAllCompetences: false,
        defaultCandidateCapacity: -3,
        variationPercent: 0.5,
      };

      const configuration = buildSimulationConfiguration({ plan: PLAN, runConfiguration });

      expect(configuration).to.deep.equal({
        locale: 'fr-fr',
        accessibilityAdjustmentNeeded: false,
        fixed: { maximumAssessmentLength: 20, enablePassageByAllCompetences: false },
        grid: PLAN.grid,
      });
      expect(configuration.grid).not.to.equal(PLAN.grid);
    });
  });
});
