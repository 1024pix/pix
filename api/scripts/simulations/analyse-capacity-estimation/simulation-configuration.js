// grid parameter → algorithm configuration name, when they differ (`capacity` is the simulated θ, not a setting)
const CONFIGURATION_NAME_OF_GRID_KEY = Object.freeze({ initialCapacity: 'defaultCandidateCapacity', capacity: null });

/**
 * Configuration of a family run, recorded in `resultats.json`:
 * - fixed: the algorithm settings shared by every cell (version, then plan overrides), without those the grid varies;
 * - grid: the varying parameters, as written in the simulation plan.
 * @param {object} params
 * @param {{ locale: string, accessibilityAdjustmentNeeded?: boolean, grid: object }} params.plan - simulation plan
 * @param {object} params.runConfiguration - see `buildRunConfiguration`
 * @returns {{ locale: string, accessibilityAdjustmentNeeded: boolean, fixed: object, grid: object }}
 */
export function buildSimulationConfiguration({ plan, runConfiguration }) {
  const variedConfigurationNames = new Set(
    Object.keys(plan.grid).map((gridKey) =>
      gridKey in CONFIGURATION_NAME_OF_GRID_KEY ? CONFIGURATION_NAME_OF_GRID_KEY[gridKey] : gridKey,
    ),
  );
  return {
    locale: plan.locale,
    accessibilityAdjustmentNeeded: plan.accessibilityAdjustmentNeeded ?? false,
    fixed: Object.fromEntries(Object.entries(runConfiguration).filter(([name]) => !variedConfigurationNames.has(name))),
    grid: structuredClone(plan.grid),
  };
}
