import { DEFAULT_SESSION_DURATION_MINUTES } from '../../../shared/domain/constants.js';

const ONE_MINUTE_IN_MS = 60 * 1000;

type MaximumDurationParams = {
  assessmentDuration?: number | null;
  extraTimePercentage?: number | null;
};

/**
 * @param params.assessmentDuration - in minutes. Some legacy certification versions have been created with a duration of 0
 * @param params.extraTimePercentage - as a ratio (0.33 for 33%)
 */
export function computeMaximumDurationInMs({ assessmentDuration, extraTimePercentage }: MaximumDurationParams): number {
  const durationInMinutes = assessmentDuration || DEFAULT_SESSION_DURATION_MINUTES;
  return Math.round(durationInMinutes * (1 + (extraTimePercentage ?? 0)) * ONE_MINUTE_IN_MS);
}
