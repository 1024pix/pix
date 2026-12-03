import { chooseRetainedSetting, computeDepartureSpreads, summarizeSettings } from './decisions.js';

/**
 * Content of `resultats.json` of the final analysis (analysis plan, section 6):
 * one entry per cell, one per setting, the retained setting and the spread between starting capacities.
 * @param {object} params
 * @param {object} params.manifest - manifest of the analysis run
 * @param {{ planName: string, planHash: string, planKeys?: string[], versionId: number }} params.runs
 * @param {object[]} params.cellStatistics
 * @param {object} params.thresholds
 * @param {object} params.currentSetting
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
  exposure = null,
  configuration = null,
}) {
  const settings = summarizeSettings(cellStatistics, currentSetting);
  return {
    analysisId: manifest.analysisId,
    simulationIds: [...manifest.links.simulationIds],
    planName: runs.planName,
    planHash: runs.planHash,
    planKeys: runs.planKeys ?? [],
    versionId: runs.versionId,
    configuration,
    thresholds,
    retained: chooseRetainedSetting(settings),
    settings,
    departureSpreads: computeDepartureSpreads(cellStatistics, thresholds),
    cells: cellStatistics,
    exposure,
  };
}
