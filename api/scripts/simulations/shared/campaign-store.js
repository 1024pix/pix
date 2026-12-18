import { buildCampaign, buildCampaignKey, CAMPAIGNS_PREFIX, findCampaignKey, recordCampaignStep } from './campaigns.js';

/**
 * Creates a campaign and deposits it on the bucket (`rapport/campagnes/<AAAAMMJJ>/<UUID>.json`).
 * @param {object} params
 * @param {object} params.storage - simulation bucket client
 * @param {() => string} params.now - current ISO date
 * @param {() => string} params.generateId - new UUID
 * @param {object} params.campaignFields - fields of `buildCampaign`, except `campaignId` and `createdAt`
 * @returns {Promise<object>} the campaign
 */
export async function createCampaign({ storage, now, generateId, campaignFields }) {
  const campaign = buildCampaign({ ...campaignFields, campaignId: generateId(), createdAt: now() });
  await storage.uploadJson({ key: buildCampaignKey(campaign), value: campaign });
  return campaign;
}

/**
 * @param {{ storage: object, campaignId: string }} params
 * @returns {Promise<object>} the campaign, whatever the date it was created
 */
export async function loadCampaign({ storage, campaignId }) {
  const key = findCampaignKey(await storage.listKeys({ prefix: CAMPAIGNS_PREFIX }), campaignId);
  if (key === null) {
    throw new Error(
      `Campaign ${campaignId} not found on the bucket (${CAMPAIGNS_PREFIX}<AAAAMMJJ>/${campaignId}.json)`,
    );
  }
  return storage.readJson({ key });
}

/**
 * Records the current state of a run in its campaign, read again from the bucket just before.
 * @param {{ storage: object, now: () => string, campaignId: string, step: object }} params
 *   step: see `toSimulationStep`, `toAnalysisStep`
 * @returns {Promise<object>} the updated campaign
 */
export async function recordStepInCampaign({ storage, now, campaignId, step }) {
  const updatedCampaign = recordCampaignStep(await loadCampaign({ storage, campaignId }), step, now());
  await storage.uploadJson({ key: buildCampaignKey(updatedCampaign), value: updatedCampaign });
  return updatedCampaign;
}

/**
 * Same as `recordStepInCampaign`, for the effects of a run: a failure is only logged, never thrown,
 * so it never hides the result of the run. Does nothing for a run outside any campaign.
 * @param {{ storage: object, now: () => string, campaignId: string|null, step: object, logger: object }} params
 * @returns {Promise<object|null>} the updated campaign, null when not recorded
 */
export async function recordStepInCampaignSafely({ storage, now, campaignId, step, logger }) {
  if (!campaignId) {
    return null;
  }
  try {
    return await recordStepInCampaign({ storage, now, campaignId, step });
  } catch (campaignError) {
    logger.warn({ err: campaignError }, `Campagne ${campaignId} non mise à jour pour ${step.step} ${step.runId}`);
    return null;
  }
}
