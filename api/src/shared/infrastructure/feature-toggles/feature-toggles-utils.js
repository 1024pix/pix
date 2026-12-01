import { config } from '../../../../config/config.js';

export function isEnabledByContainerRatio(featureToggleValue) {
  const containerIndex = parseInt(config.infra.containerName?.split('-').at(-1) ?? '1') - 1;
  const [dividend, divisor] = featureToggleValue.split('/').map((s) => parseInt(s));
  return containerIndex % divisor < dividend;
}

/**
 * @returns {'test' | 'reviewApp' | 'development' | undefined}
 */
export function getFeatureTogglesEnvironment({ appEnv, isE2eTests, isReviewApp }) {
  if (appEnv === 'test' || isE2eTests) return 'test';
  if (isReviewApp) return 'reviewApp';
  if (appEnv === 'development') return 'development';
}
