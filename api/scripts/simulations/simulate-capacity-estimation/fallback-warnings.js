import { logger as sharedLogger } from '../../../src/shared/infrastructure/utils/logger.js';

// written by the algorithm rule of imposed positions when no challenge of the profile is left
export const FALLBACK_WARNING = 'No challenge found in skill list. Fallback to all available challenges.';

/**
 * @param {unknown} mergingObject - first argument of `logger.warn` (the message when it is the only argument)
 * @returns {boolean} true for the fallback warning of the imposed positions rule
 */
export function isFallbackWarning(mergingObject) {
  return mergingObject === FALLBACK_WARNING;
}

/**
 * Mutes the fallback warning of the imposed positions rule, written once per unserved position:
 * thousands of lines during a simulation, while the analysis measures these positions (I1, I5).
 * Other warnings go through. Effect on the shared logger, undone by `restore`.
 * @param {{ warn: Function }} [targetLogger] - logger used by the algorithm rule
 * @returns {{ countMuted: () => number, restore: () => void }}
 */
export function muteFallbackWarnings(targetLogger = sharedLogger) {
  const originalWarn = targetLogger.warn;
  let mutedCount = 0;
  targetLogger.warn = (mergingObject, message) => {
    if (isFallbackWarning(mergingObject)) {
      mutedCount += 1;
      return;
    }
    originalWarn(mergingObject, message);
  };
  return {
    countMuted: () => mutedCount,
    restore: () => {
      targetLogger.warn = originalWarn;
    },
  };
}
