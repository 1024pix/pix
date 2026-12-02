import { readFile } from 'node:fs/promises';

import { expect } from 'chai';

import {
  expandGrid,
  parseSimulationPlan,
} from '../../../../scripts/simulations/simulate-capacity-estimation/configuration.js';
import { selectSmokeTestCells } from '../../../../scripts/simulations/simulate-capacity-estimation/run-parameters.js';

const FAMILY_1_PLAN_URL = new URL('../../../../scripts/simulations/plans/famille-1.json', import.meta.url);

describe('Unit | Scripts | Simulations | plans', function () {
  describe('famille-1.json', function () {
    it('is a valid simulation plan with the 290 cells of family 1, including the smoke test cells', async function () {
      const plan = parseSimulationPlan(JSON.parse(await readFile(FAMILY_1_PLAN_URL, 'utf8')));

      const cells = expandGrid(plan.grid);

      expect(plan.name).to.equal('famille-1');
      expect(plan.locale).to.equal('fr-fr');
      expect(plan.challengesConfiguration).to.deep.include({
        maximumAssessmentLength: 20,
        challengesBetweenSameCompetence: 6,
        questionNumberToPickFromSkillList: null,
        earlyStopConsecutiveFailures: null,
      });
      expect(cells).to.have.lengthOf(290);
      expect(selectSmokeTestCells(cells)).to.have.lengthOf(3);
    });
  });
});
