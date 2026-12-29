import { EntityValidationError } from '../../../../../shared/domain/errors.js';
import { FlashAssessmentAlgorithmConfiguration } from '../../../../shared/domain/models/FlashAssessmentAlgorithmConfiguration.js';

/**
 * Validates settings applied over a version configuration, as a simulation would merge them.
 * @param {object} params
 * @param {object} params.versionConfiguration - `challengesConfiguration` of the version
 * @param {object} [params.challengesConfiguration] - settings applied over it
 * @returns {{ isValid: true, challengesConfiguration: object } | { isValid: false, errors: { attribute: string, message: string }[] }}
 */
export function validateChallengesConfiguration({ versionConfiguration, challengesConfiguration = {} }) {
  try {
    const mergedConfiguration = new FlashAssessmentAlgorithmConfiguration({
      ...versionConfiguration,
      ...challengesConfiguration,
    });
    return { isValid: true, challengesConfiguration: { ...mergedConfiguration } };
  } catch (error) {
    if (!(error instanceof EntityValidationError)) {
      throw error;
    }
    return { isValid: false, errors: error.invalidAttributes };
  }
}
