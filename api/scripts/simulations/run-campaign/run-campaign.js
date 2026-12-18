import { buildAnalysisKeys } from '../analyse-capacity-estimation/analysis-run.js';
import { createCampaign, loadCampaign } from '../shared/campaign-store.js';
import {
  buildCampaignCommand,
  buildCampaignKey,
  DEFAULT_EARLY_STOP_ROUNDS,
  describeNextStep,
} from '../shared/campaigns.js';
import { RUN_TYPES } from '../shared/manifests.js';
import { isFamily2Plan, isFamily3Plan } from '../simulate-capacity-estimation/configuration.js';
import { parseReusedSimulationIds } from '../simulate-capacity-estimation/reuse.js';
import { describeCampaignEnd, describeCampaignStart, renderBanner } from './campaign-banner.js';

const CREATION_OPTIONS = Object.freeze([
  'planKey',
  'versionId',
  'batchSize',
  'reuseFirstRoundIds',
  'reuseSecondRoundIds',
]);

/**
 * Fields of a new campaign, from the options of the campaign script.
 * @param {object} options
 * @returns {object} see `buildCampaign`
 */
export function toCampaignFields(options) {
  const missingOptions = ['planKey', 'versionId'].filter((name) => options[name] === undefined);
  if (missingOptions.length > 0) {
    throw new Error(`New campaign: --${missingOptions.join(' and --')} required (or --campaignId to continue one)`);
  }
  return {
    planKey: options.planKey,
    versionId: options.versionId,
    batchSize: options.batchSize ?? null,
    reusedSimulationIds: {
      firstRound: parseReusedSimulationIds(options.reuseFirstRoundIds),
      secondRound: parseReusedSimulationIds(options.reuseSecondRoundIds),
    },
  };
}

/**
 * Reference of a family 2 campaign: final analysis of family 1 named by the plan, and the plan of its runs,
 * used to complete the family 1 twins. A family 1 plan has no reference.
 * @param {{ plan: object, referenceResults: object|null }} params - referenceResults: `resultats.json` of that analysis
 * @returns {{ analysisId: string, planKey: string }|null}
 */
export function toCampaignReference({ plan, referenceResults }) {
  if (!isFamily2Plan(plan) || isFamily3Plan(plan)) {
    return null;
  }
  const planKeys = referenceResults?.planKeys ?? [];
  if (planKeys.length !== 1) {
    throw new Error(
      `Reference analysis ${plan.referenceAnalysisId}: one family 1 plan expected to complete its cells, found ${planKeys.length} (${planKeys.join(', ')})`,
    );
  }
  return { analysisId: plan.referenceAnalysisId, planKey: planKeys[0] };
}

async function loadCampaignReference({ storage, planKey }) {
  const plan = await storage.readJson({ key: planKey }).catch((readError) => {
    throw new Error(`Simulation plan not found on the bucket: ${planKey}`, { cause: readError });
  });
  if (!isFamily2Plan(plan) || isFamily3Plan(plan)) {
    return null;
  }
  const referenceResults = await storage
    .readJson({ key: buildAnalysisKeys(plan.referenceAnalysisId).results })
    .catch((readError) => {
      throw new Error(`Reference analysis ${plan.referenceAnalysisId} not found on the bucket`, { cause: readError });
    });
  return toCampaignReference({ plan, referenceResults });
}

/**
 * Family 3: rounds of the tuning and validation series, those of the plan (`earlyStop.rounds`) or the default ones;
 * other families have none.
 * @param {object} plan
 * @returns {{ tuningTo: number, validationTo: number }|null}
 */
export function toEarlyStopRounds(plan) {
  return isFamily3Plan(plan) ? { ...(plan.earlyStop.rounds ?? DEFAULT_EARLY_STOP_ROUNDS) } : null;
}

/**
 * The options of a new campaign are recorded in it once: given again with `--campaignId`, they are refused.
 * @param {object} options
 */
export function assertCampaignOptions(options) {
  if (!options.campaignId) {
    if (options.dryRun) {
      throw new Error('--dryRun needs --campaignId: a new campaign is only created to run its first step');
    }
    return;
  }
  const creationOptions = CREATION_OPTIONS.filter((name) => options[name] !== undefined);
  if (creationOptions.length > 0) {
    throw new Error(
      `--${creationOptions.join(', --')}: recorded when the campaign was created, not accepted with --campaignId`,
    );
  }
}

// campaign read again after its step, failed or not: next step in the logs and in a banner
async function showCampaignEnd({ storage, campaignId, logger, print }) {
  const updatedCampaign = await loadCampaign({ storage, campaignId });
  logger.info(
    { nextStep: updatedCampaign.nextStep },
    `Campagne ${campaignId}, étape suivante : ${updatedCampaign.nextStep.description}${updatedCampaign.nextStep.command ? ` (${updatedCampaign.nextStep.command})` : ''}`,
  );
  print(renderBanner(describeCampaignEnd({ campaign: updatedCampaign })));
  return updatedCampaign;
}

/**
 * Runs the next step of a campaign of family 1 or 2, or creates the campaign and runs its first step (essai):
 * the step is chosen from the campaign file on the bucket (`rapport/campagnes/<AAAAMMJJ>/<UUID>.json`), so that
 * no UUID has to be read in the logs. One step per call; the effects are injected.
 * @param {object} params
 * @param {object} params.options - options of the campaign script (see `RunCampaign`)
 * @param {object} params.storage - simulation bucket client
 * @param {() => string} params.now - current ISO date
 * @param {() => string} params.generateId - new UUID
 * @param {(params: { options: object, campaignId: string }) => Promise<object>} params.simulate - runs a simulation
 * @param {(params: { options: object, campaignId: string }) => Promise<object>} params.analyse - runs an analysis
 * @param {object} params.logger
 * @param {(text: string) => void} params.print - plain output, for the banners that frame each step with the
 *   campaign UUID (the JSON logs would escape their line breaks)
 * @returns {Promise<{ campaign: object, nextStep: object, manifest: object|null }>} nextStep: the step chosen;
 *   manifest: the one of the run, null when nothing was run
 */
export async function runCampaign({ options, storage, now, generateId, simulate, analyse, logger, print }) {
  assertCampaignOptions(options);
  const campaign = options.campaignId
    ? await loadCampaign({ storage, campaignId: options.campaignId })
    : await createCampaign({
        storage,
        now,
        generateId,
        campaignFields: {
          ...toCampaignFields(options),
          reference: await loadCampaignReference({ storage, planKey: options.planKey }),
          // the plan has just been read by `loadCampaignReference`, which says when it is missing
          earlyStopRounds: toEarlyStopRounds(await storage.readJson({ key: options.planKey })),
        },
      });
  if (!options.campaignId) {
    logger.info(
      `Campagne ${campaign.campaignId} créée (${buildCampaignKey(campaign)}) ; étapes suivantes : ${buildCampaignCommand(campaign.campaignId)}`,
    );
  }

  const nextStep = describeNextStep(campaign);
  logger.info({ nextStep }, `Campagne ${campaign.campaignId}, prochaine étape : ${nextStep.description}`);
  print(renderBanner(describeCampaignStart({ campaign, nextStep, dryRun: options.dryRun })));
  if (nextStep.run === null || options.dryRun) {
    return { campaign, nextStep, manifest: null };
  }
  if (nextStep.waiting && !options.forceRestart) {
    throw new Error(
      `Campaign ${campaign.campaignId}: step ${nextStep.step} still in progress; add --forceRestart if its container stopped`,
    );
  }

  const runStep = nextStep.run.type === RUN_TYPES.SIMULATION ? simulate : analyse;
  try {
    const manifest = await runStep({ options: nextStep.run.options, campaignId: campaign.campaignId });
    return {
      campaign: await showCampaignEnd({ storage, campaignId: campaign.campaignId, logger, print }),
      nextStep,
      manifest,
    };
  } catch (stepError) {
    await showCampaignEnd({ storage, campaignId: campaign.campaignId, logger, print }).catch(() => null);
    throw stepError;
  }
}

// a chain longer than every campaign (family 1: 6 steps, family 2: 7, family 3: 5) means a step that never ends
const MAXIMUM_CHAINED_STEPS = 20;

/**
 * Whether a chained campaign goes on: a step is left to run, and the next one is not still in progress elsewhere.
 * @param {{ run: object|null, waiting?: boolean }} nextStep - see `describeNextStep`
 * @returns {boolean}
 */
export function hasStepToChain(nextStep) {
  return nextStep.run !== null && !nextStep.waiting;
}

/**
 * Runs the next step of a campaign (see `runCampaign`), then, with `--chainSteps`, every following step in the same
 * container until nothing is left to run: the end of the campaign, or a family 3 tuning without retained
 * configuration. A failed step stops the chain with its error; the campaign says how to resume it.
 * @param {object} params - see `runCampaign`
 * @returns {Promise<{ campaign: object, nextStep: object, manifest: object|null }[]>} result of each step run
 */
export async function runCampaignSteps(params) {
  const firstResult = await runCampaign(params);
  if (!params.options.chainSteps || params.options.dryRun) {
    return [firstResult];
  }
  const results = [firstResult];
  let campaign = firstResult.campaign;
  while (hasStepToChain(describeNextStep(campaign))) {
    if (results.length >= MAXIMUM_CHAINED_STEPS) {
      throw new Error(`Campaign ${campaign.campaignId}: more than ${MAXIMUM_CHAINED_STEPS} chained steps, stopped`);
    }
    const result = await runCampaign({ ...params, options: { campaignId: campaign.campaignId, chainSteps: true } });
    results.push(result);
    campaign = result.campaign;
  }
  return results;
}
