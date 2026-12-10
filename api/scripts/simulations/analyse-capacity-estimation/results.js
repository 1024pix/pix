import { roundCellStatistics } from './cell-statistics.js';
import { chooseRetainedSetting, summarizeSettings } from './decisions.js';
import { findDepartureAlerts, roundDepartureEffect } from './departure-effect.js';
import { RULES_VERSION } from './thresholds.js';

/**
 * Content of `resultats.json` of the final analysis (analysis plan, section 6):
 * one entry per cell, one per setting (with the θ of its validity band where H1.4 is signalled), the retained setting
 * and the effect of the starting capacity (I4).
 * @param {object} params
 * @param {object} params.manifest - manifest of the analysis run
 * @param {{ planName: string, planHash: string, planKeys?: string[], versionId: number, reusedSimulationIds?: string[] }} params.runs
 * @param {object[]} params.cellStatistics - exact statistics (see `summarizeCell`), rounded here for the file
 * @param {object} params.thresholds
 * @param {object} params.currentSetting
 * @param {object[]} params.departureEffects - exact departure effects, see `computeDepartureEffects`
 * @param {object|null} [params.exposure] - see `summarizeExposure`
 * @param {object|null} [params.configuration] - see `buildSimulationConfiguration`
 * @returns {object}
 */
export function buildResults({
  manifest,
  runs,
  cellStatistics,
  thresholds,
  currentSetting,
  departureEffects,
  exposure = null,
  configuration = null,
}) {
  const settings = summarizeSettings(cellStatistics, currentSetting).map((settingSummary) => ({
    ...settingSummary,
    departureAlerts: findDepartureAlerts(settingSummary, departureEffects),
  }));
  return {
    analysisId: manifest.analysisId,
    rulesVersion: RULES_VERSION,
    simulationIds: [...manifest.links.simulationIds],
    reusedSimulationIds: [...(runs.reusedSimulationIds ?? [])],
    planName: runs.planName,
    planHash: runs.planHash,
    planKeys: runs.planKeys ?? [],
    versionId: runs.versionId,
    configuration,
    thresholds,
    retained: chooseRetainedSetting(settings),
    settings,
    departureEffects: departureEffects.map(roundDepartureEffect),
    cells: cellStatistics.map(roundCellStatistics),
    exposure,
  };
}
