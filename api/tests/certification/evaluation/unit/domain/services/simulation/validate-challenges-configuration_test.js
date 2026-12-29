import { expect } from 'chai';

import { validateChallengesConfiguration } from '../../../../../../../src/certification/evaluation/domain/services/simulation/validate-challenges-configuration.js';

const VERSION_CONFIGURATION = {
  maximumAssessmentLength: 32,
  challengesBetweenSameCompetence: 2,
  limitToOneQuestionPerTube: true,
  enablePassageByAllCompetences: true,
  variationPercent: 0.5,
  defaultCandidateCapacity: -3,
  defaultProbabilityToPickChallenge: 51,
};

describe('Unit | Certification | Evaluation | Domain | Services | Simulation | validate-challenges-configuration', function () {
  describe('#validateChallengesConfiguration', function () {
    it('gives the version configuration when no setting is applied over it', function () {
      const validation = validateChallengesConfiguration({ versionConfiguration: VERSION_CONFIGURATION });

      expect(validation).to.deep.equal({
        isValid: true,
        challengesConfiguration: {
          ...VERSION_CONFIGURATION,
          earlyStopConsecutiveFailures: null,
          earlyStopMinimumLength: null,
          earlyStopCapacityThreshold: null,
          earlyStopConfidence: null,
          questionNumberToPickFromSkillList: null,
        },
      });
    });

    it('gives the merged configuration when the settings are valid', function () {
      const validation = validateChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        challengesConfiguration: {
          maximumAssessmentLength: 20,
          earlyStopConsecutiveFailures: 3,
          earlyStopMinimumLength: 4,
          earlyStopCapacityThreshold: -3.8,
          earlyStopConfidence: 0.9,
        },
      });

      expect(validation.isValid).to.be.true;
      expect(validation.challengesConfiguration).to.include({
        maximumAssessmentLength: 20,
        variationPercent: 0.5,
        earlyStopConsecutiveFailures: 3,
        earlyStopConfidence: 0.9,
      });
    });

    it('gives the error of a setting breaking its own rule', function () {
      const validation = validateChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        challengesConfiguration: { variationPercent: 5 },
      });

      expect(validation).to.deep.equal({
        isValid: false,
        errors: [{ attribute: 'variationPercent', message: '"variationPercent" must be less than or equal to 1' }],
      });
    });

    it('gives the error of a rule between settings of the merged configuration', function () {
      const validation = validateChallengesConfiguration({
        versionConfiguration: VERSION_CONFIGURATION,
        challengesConfiguration: { earlyStopConsecutiveFailures: 3 },
      });

      expect(validation).to.deep.equal({
        isValid: false,
        errors: [
          { attribute: 'earlyStopMinimumLength', message: '"earlyStopMinimumLength" contains an invalid value' },
        ],
      });
    });
  });
});
