import { RUN_STATUSES, RUN_TYPES } from './manifests.js';

export const CAMPAIGNS_PREFIX = 'rapport/campagnes/';

export const CAMPAIGN_STEPS = Object.freeze({
  SMOKE_TEST: 'essai',
  FIRST_ROUND: 'temps-1',
  SECOND_ROUND: 'temps-2',
  INTERMEDIATE_ANALYSIS: 'analyse-intermediaire',
  FINAL_ANALYSIS: 'analyse-finale',
  // family 2: family 1 twins of the undecided cells, completed so that the pairing stays complete
  PAIRING_COMPLEMENT: 'complement-appariement',
  // family 3: series around θ_seuil, the configuration of R4 chosen on the first one and checked on the second one
  TUNING_SERIES: 'reglage',
  TUNING_ANALYSIS: 'analyse-reglage',
  VALIDATION_SERIES: 'validation',
  VALIDATION_ANALYSIS: 'analyse-validation',
});

// two rounds of family 1 (simulation plan, section 3): passations 0 to 200, then the undecided cells up to 500
export const DEFAULT_ROUNDS = Object.freeze({ firstRoundTo: 200, secondRoundTo: 500 });

// family 3 simulation plan: passations 0 to 2 000 (tuning), then 2 000 new ones (validation) at each capacity
export const DEFAULT_EARLY_STOP_ROUNDS = Object.freeze({ tuningTo: 2000, validationTo: 4000 });

export const CAMPAIGN_SCRIPT = 'scripts/simulations/run-campaign/index.js';

/**
 * Key of a campaign on the bucket: one file per campaign, under the UTC date it was created.
 * @param {{ campaignId: string, createdAt: string }} campaign
 * @returns {string} `rapport/campagnes/<AAAAMMJJ>/<campaignId>.json`
 */
export function buildCampaignKey({ campaignId, createdAt }) {
  return `${CAMPAIGNS_PREFIX}${createdAt.slice(0, 10).replaceAll('-', '')}/${campaignId}.json`;
}

/**
 * @param {string[]} keys - keys listed under `CAMPAIGNS_PREFIX`
 * @param {string} campaignId
 * @returns {string|null} key of the campaign, whatever its date
 */
export function findCampaignKey(keys, campaignId) {
  return keys.find((key) => key.startsWith(CAMPAIGNS_PREFIX) && key.endsWith(`/${campaignId}.json`)) ?? null;
}

/**
 * Command that runs the next step of a campaign, from `api/` on the review app.
 * @param {string} campaignId
 * @returns {string}
 */
export function buildCampaignCommand(campaignId) {
  return `node ${CAMPAIGN_SCRIPT} --campaignId ${campaignId}`;
}

/**
 * New campaign: plan, version, batch size and reused runs shared by every step.
 * @param {object} params
 * @param {string} params.campaignId
 * @param {string} params.createdAt - ISO date
 * @param {string} params.planKey - key of the simulation plan on the bucket
 * @param {number} params.versionId
 * @param {number|null} [params.batchSize] - passations per batch of the two rounds (null: one batch per cell)
 * @param {{ firstRound?: string[], secondRound?: string[] }} [params.reusedSimulationIds] - previous runs lending
 *   their passations to the first and the second round
 * @param {{ firstRoundTo: number, secondRoundTo: number }} [params.rounds]
 * @param {{ analysisId: string, planKey: string }|null} [params.reference] - family 2: final analysis of family 1
 *   and the plan of its runs, to complete the family 1 twins
 * @param {{ tuningTo: number, validationTo: number }|null} [params.earlyStopRounds] - family 3: passations of the
 *   tuning and validation series
 * @returns {object}
 */
export function buildCampaign({
  campaignId,
  createdAt,
  planKey,
  versionId,
  batchSize = null,
  reusedSimulationIds = {},
  rounds = DEFAULT_ROUNDS,
  reference = null,
  earlyStopRounds = null,
}) {
  const campaign = {
    type: 'campagne',
    campaignId,
    createdAt,
    updatedAt: createdAt,
    planKey,
    versionId,
    batchSize,
    reusedSimulationIds: {
      firstRound: [...(reusedSimulationIds.firstRound ?? [])],
      secondRound: [...(reusedSimulationIds.secondRound ?? [])],
    },
    rounds: { ...rounds },
    reference: reference === null ? null : { ...reference },
    earlyStopRounds: earlyStopRounds === null ? null : { ...earlyStopRounds },
    steps: [],
  };
  return { ...campaign, nextStep: describeNextStep(campaign) };
}

function findLatestCompletedStep(campaign, stepNames) {
  return (
    campaign.steps.findLast((step) => stepNames.includes(step.step) && step.status === RUN_STATUSES.COMPLETED) ?? null
  );
}

// the family 1 complement is simulated with the plan of the family 1 runs, every other step with the campaign plan
function planKeyOfKind(campaign, kind) {
  return kind === CAMPAIGN_STEPS.PAIRING_COMPLEMENT ? campaign.reference.planKey : campaign.planKey;
}

function buildSimulationRun(campaign, { kind, from, to, fromAnalysisId = null, reuseSimulationIds = [] }) {
  return {
    type: RUN_TYPES.SIMULATION,
    options: {
      versionId: campaign.versionId,
      planKey: planKeyOfKind(campaign, kind),
      kind,
      from,
      to,
      smokeTest: kind === CAMPAIGN_STEPS.SMOKE_TEST,
      ...(kind === CAMPAIGN_STEPS.SMOKE_TEST || campaign.batchSize === null ? {} : { batchSize: campaign.batchSize }),
      ...(fromAnalysisId === null ? {} : { fromAnalysisId }),
      ...(reuseSimulationIds.length === 0 ? {} : { reuseSimulationIds: reuseSimulationIds.join(',') }),
    },
  };
}

function buildAnalysisRun(
  stage,
  simulationIds,
  { referenceSimulationIds = [], referenceTargetCount = null, tuningAnalysisId = null } = {},
) {
  return {
    type: RUN_TYPES.ANALYSIS,
    options: {
      stage,
      simulationIds: simulationIds.join(','),
      ...(referenceSimulationIds.length === 0 ? {} : { referenceSimulationIds: referenceSimulationIds.join(',') }),
      ...(referenceTargetCount === null ? {} : { referenceTargetCount }),
      ...(tuningAnalysisId === null ? {} : { tuningAnalysisId }),
    },
  };
}

// family 2: the family 1 twins to complete are those below the passations of the campaign second round
function referenceTargetCountOf(campaign) {
  return campaign.reference ? campaign.rounds.secondRoundTo : null;
}

function describeAnalysisOf(campaign, simulationStep, description) {
  return {
    step: CAMPAIGN_STEPS.INTERMEDIATE_ANALYSIS,
    description,
    run: buildAnalysisRun('intermediaire', [simulationStep.runId], {
      referenceTargetCount: referenceTargetCountOf(campaign),
    }),
  };
}

function describeStepAfterIntermediateAnalysis(campaign, analysisStep) {
  const smokeTestRunIds = new Set(
    campaign.steps.filter((step) => step.step === CAMPAIGN_STEPS.SMOKE_TEST).map((step) => step.runId),
  );
  if (analysisStep.parameters.simulationIds.every((simulationId) => smokeTestRunIds.has(simulationId))) {
    return {
      step: CAMPAIGN_STEPS.FIRST_ROUND,
      description: `Temps 1 : passations 0 à ${campaign.rounds.firstRoundTo}, après lecture des contrôles de l’essai`,
      run: buildSimulationRun(campaign, {
        kind: CAMPAIGN_STEPS.FIRST_ROUND,
        from: 0,
        to: campaign.rounds.firstRoundTo,
        reuseSimulationIds: campaign.reusedSimulationIds.firstRound,
      }),
    };
  }
  const from =
    findLatestCompletedStep(campaign, [CAMPAIGN_STEPS.FIRST_ROUND])?.parameters.to ?? campaign.rounds.firstRoundTo;
  return {
    step: CAMPAIGN_STEPS.SECOND_ROUND,
    description: `Temps 2 : cellules à compléter de l’analyse ${analysisStep.runId}, passations ${from} à ${campaign.rounds.secondRoundTo}`,
    run: buildSimulationRun(campaign, {
      kind: CAMPAIGN_STEPS.SECOND_ROUND,
      from,
      to: campaign.rounds.secondRoundTo,
      fromAnalysisId: analysisStep.runId,
      reuseSimulationIds: campaign.reusedSimulationIds.secondRound,
    }),
  };
}

function describeFinalAnalysis(campaign) {
  const roundIds = [CAMPAIGN_STEPS.FIRST_ROUND, CAMPAIGN_STEPS.SECOND_ROUND]
    .map((stepName) => findLatestCompletedStep(campaign, [stepName])?.runId)
    .filter((simulationId) => simulationId !== undefined);
  const complementId = findLatestCompletedStep(campaign, [CAMPAIGN_STEPS.PAIRING_COMPLEMENT])?.runId;
  const referenceSimulationIds = complementId === undefined ? [] : [complementId];
  return {
    step: CAMPAIGN_STEPS.FINAL_ANALYSIS,
    description: `Analyse finale : lancements ${roundIds.join(', ')}${complementId === undefined ? '' : `, complément de la famille 1 ${complementId}`}`,
    run: buildAnalysisRun('finale', roundIds, { referenceSimulationIds }),
  };
}

/**
 * Family 2, after its second round: the family 1 twins listed by the intermediate analysis are completed, unless
 * there is none (count in the summary of that analysis).
 * @param {object} campaign
 * @param {object} secondRoundStep
 * @returns {object}
 */
function describeStepAfterSecondRound(campaign, secondRoundStep) {
  const intermediateAnalysis = campaign.steps.find(({ runId }) => runId === secondRoundStep.parameters.fromAnalysisId);
  const referenceCellsToComplete = intermediateAnalysis?.outputs.summary?.referenceCellsToComplete ?? 0;
  if (campaign.reference === null || referenceCellsToComplete === 0) {
    return describeFinalAnalysis(campaign);
  }
  return {
    step: CAMPAIGN_STEPS.PAIRING_COMPLEMENT,
    description: `Complément de la famille 1 : ${referenceCellsToComplete} cellules jumelles de l’analyse ${intermediateAnalysis.runId}, passations ${campaign.rounds.firstRoundTo} à ${campaign.rounds.secondRoundTo}, plan ${campaign.reference.planKey}`,
    run: buildSimulationRun(campaign, {
      kind: CAMPAIGN_STEPS.PAIRING_COMPLEMENT,
      from: campaign.rounds.firstRoundTo,
      to: campaign.rounds.secondRoundTo,
      fromAnalysisId: intermediateAnalysis.runId,
    }),
  };
}

// family 3: the tuning analysis checks the passations, the essai is followed directly by the tuning series
function describeStepAfterSmokeTest(campaign, smokeTestStep) {
  if (campaign.earlyStopRounds === null) {
    return describeAnalysisOf(campaign, smokeTestStep, 'Contrôles préalables de l’essai (analyse intermédiaire)');
  }
  return {
    step: CAMPAIGN_STEPS.TUNING_SERIES,
    description: `Série de réglage : passations 0 à ${campaign.earlyStopRounds.tuningTo} autour de θ_seuil`,
    run: buildSimulationRun(campaign, {
      kind: CAMPAIGN_STEPS.TUNING_SERIES,
      from: 0,
      to: campaign.earlyStopRounds.tuningTo,
    }),
  };
}

/**
 * Family 3, after the tuning analysis: the configuration retained for each start is checked on new passations;
 * without any, the campaign ends (R4 not recommended as it is).
 * @param {object} campaign
 * @param {object} tuningAnalysisStep
 * @returns {object}
 */
function describeStepAfterTuningAnalysis(campaign, tuningAnalysisStep) {
  const retainedConfigurationKeys = tuningAnalysisStep.outputs.summary?.retainedConfigurationKeys ?? [];
  if (retainedConfigurationKeys.length === 0) {
    return {
      step: null,
      description: `Campagne terminée sans validation : aucune configuration de R4 retenue, résultats dans analyses/${tuningAnalysisStep.runId}/rapport.html`,
      run: null,
    };
  }
  return {
    step: CAMPAIGN_STEPS.VALIDATION_SERIES,
    description: `Série de validation : passations ${campaign.earlyStopRounds.tuningTo} à ${campaign.earlyStopRounds.validationTo} (neuves) pour ${[...new Set(retainedConfigurationKeys)].join(', ')}`,
    run: buildSimulationRun(campaign, {
      kind: CAMPAIGN_STEPS.VALIDATION_SERIES,
      from: campaign.earlyStopRounds.tuningTo,
      to: campaign.earlyStopRounds.validationTo,
    }),
  };
}

function describeValidationAnalysis(campaign, validationStep) {
  const tuningAnalysisId = findLatestCompletedStep(campaign, [CAMPAIGN_STEPS.TUNING_ANALYSIS]).runId;
  return {
    step: CAMPAIGN_STEPS.VALIDATION_ANALYSIS,
    description: `Analyse de validation (H3.3) : lancement ${validationStep.runId}, configurations retenues par ${tuningAnalysisId}`,
    run: buildAnalysisRun('validation', [validationStep.runId], { tuningAnalysisId }),
  };
}

function describeStepAfterCompletion(campaign, lastStep) {
  switch (lastStep.step) {
    case CAMPAIGN_STEPS.SMOKE_TEST:
      return describeStepAfterSmokeTest(campaign, lastStep);
    case CAMPAIGN_STEPS.TUNING_SERIES:
      return {
        step: CAMPAIGN_STEPS.TUNING_ANALYSIS,
        description: 'Analyse de réglage : 48 configurations de R4, choix de la configuration',
        run: buildAnalysisRun('reglage', [lastStep.runId]),
      };
    case CAMPAIGN_STEPS.TUNING_ANALYSIS:
      return describeStepAfterTuningAnalysis(campaign, lastStep);
    case CAMPAIGN_STEPS.VALIDATION_SERIES:
      return describeValidationAnalysis(campaign, lastStep);
    case CAMPAIGN_STEPS.VALIDATION_ANALYSIS:
      return {
        step: null,
        description: `Campagne terminée : validation dans analyses/${lastStep.runId}/rapport.html`,
        run: null,
      };
    case CAMPAIGN_STEPS.FIRST_ROUND:
      return describeAnalysisOf(
        campaign,
        lastStep,
        'Analyse intermédiaire du temps 1 : cellules indécises à compléter',
      );
    case CAMPAIGN_STEPS.INTERMEDIATE_ANALYSIS:
      return describeStepAfterIntermediateAnalysis(campaign, lastStep);
    case CAMPAIGN_STEPS.SECOND_ROUND:
      return describeStepAfterSecondRound(campaign, lastStep);
    case CAMPAIGN_STEPS.PAIRING_COMPLEMENT:
      return describeFinalAnalysis(campaign);
    case CAMPAIGN_STEPS.FINAL_ANALYSIS:
      return {
        step: null,
        description: `Campagne terminée : résultats dans analyses/${lastStep.runId}/rapport.html`,
        run: null,
      };
    default:
      return { step: null, description: `Pas d’étape prévue après ${lastStep.step}`, run: null };
  }
}

// a simulation resumes under its UUID with the same options; an analysis is simply run again
function describeRestart(campaign, lastStep) {
  if (lastStep.runType === RUN_TYPES.ANALYSIS) {
    return {
      step: lastStep.step,
      run: buildAnalysisRun(lastStep.step.replace('analyse-', ''), lastStep.parameters.simulationIds, {
        referenceSimulationIds: lastStep.parameters.referenceSimulationIds ?? [],
        referenceTargetCount:
          lastStep.step === CAMPAIGN_STEPS.INTERMEDIATE_ANALYSIS ? referenceTargetCountOf(campaign) : null,
        tuningAnalysisId: lastStep.parameters.tuningAnalysisId ?? null,
      }),
    };
  }
  const run = buildSimulationRun(campaign, {
    kind: lastStep.step,
    from: lastStep.parameters.from,
    to: lastStep.parameters.to,
    fromAnalysisId: lastStep.parameters.fromAnalysisId,
    reuseSimulationIds: lastStep.parameters.reusedSimulationIds,
  });
  return { step: lastStep.step, run: { ...run, options: { ...run.options, resumeSimulationId: lastStep.runId } } };
}

function describeNextRun(campaign) {
  const lastStep = campaign.steps.at(-1);
  if (!lastStep) {
    return {
      step: CAMPAIGN_STEPS.SMOKE_TEST,
      description: 'Essai : 3 cellules × 10 passations',
      run: buildSimulationRun(campaign, { kind: CAMPAIGN_STEPS.SMOKE_TEST, from: 0, to: 10 }),
    };
  }
  if (lastStep.status === RUN_STATUSES.IN_PROGRESS) {
    return {
      ...describeRestart(campaign, lastStep),
      waiting: true,
      description: `En cours : ${lastStep.step} ${lastStep.runId} ; attendre la fin (si son conteneur s’est arrêté : --forceRestart)`,
    };
  }
  if (lastStep.status === RUN_STATUSES.INTERRUPTED) {
    return {
      ...describeRestart(campaign, lastStep),
      description: `${lastStep.step} ${lastStep.runId} interrompu : ${lastStep.runType === RUN_TYPES.ANALYSIS ? 'analyse relancée' : 'reprise sous le même UUID'}`,
    };
  }
  return describeStepAfterCompletion(campaign, lastStep);
}

/**
 * Next step of a campaign, from its last recorded step:
 * essai → analysis of the essai → temps 1 → intermediate analysis → temps 2 → final analysis;
 * family 2 (campaign with a `reference`): family 1 complement between temps 2 and the final analysis, when needed;
 * family 3 (campaign with `earlyStopRounds`): essai → tuning series → tuning analysis → validation series (only with a
 * retained configuration) → validation analysis.
 * A step in progress is waited for (`waiting`); an interrupted one is resumed (simulation) or run again (analysis).
 * @param {object} campaign
 * @returns {{ step: string|null, description: string, waiting: boolean, run: { type: string, options: object }|null, command: string|null }}
 *   run: options of the simulation or analysis script; command: to run it with the campaign script
 */
export function describeNextStep(campaign) {
  const nextRun = describeNextRun(campaign);
  return {
    step: nextRun.step,
    description: nextRun.description,
    waiting: nextRun.waiting ?? false,
    run: nextRun.run,
    command: nextRun.run === null ? null : buildCampaignCommand(campaign.campaignId),
  };
}

/**
 * Step of a campaign for a simulation run.
 * @param {object} manifest - manifest of the simulation run
 * @returns {object}
 */
export function toSimulationStep(manifest) {
  return {
    step: manifest.kind,
    runType: RUN_TYPES.SIMULATION,
    runId: manifest.simulationId,
    status: manifest.status,
    startedAt: manifest.startedAt,
    endedAt: manifest.endedAt,
    resumedAt: [...(manifest.resumedAt ?? [])],
    parameters: {
      from: manifest.parameters.from,
      to: manifest.parameters.to,
      numberOfCells: manifest.parameters.numberOfCells,
      batchSize: manifest.parameters.batchSize ?? null,
      fromAnalysisId: manifest.links?.fromAnalysisId ?? null,
      reusedSimulationIds: [...(manifest.links?.reusedSimulationIds ?? [])],
    },
    outputs: { numberOfPassations: manifest.outputs?.numberOfPassations ?? null },
  };
}

/**
 * Step of a campaign for an analysis run.
 * @param {object} manifest - manifest of the analysis run
 * @returns {object}
 */
export function toAnalysisStep(manifest) {
  return {
    step: `analyse-${manifest.stage}`,
    runType: RUN_TYPES.ANALYSIS,
    runId: manifest.analysisId,
    status: manifest.status,
    startedAt: manifest.startedAt,
    endedAt: manifest.endedAt,
    resumedAt: [],
    parameters: {
      simulationIds: [...manifest.links.simulationIds],
      referenceSimulationIds: [...(manifest.links.referenceSimulationIds ?? [])],
      tuningAnalysisId: manifest.links.tuningAnalysisId ?? null,
    },
    outputs: { summary: manifest.outputs?.summary ?? null },
  };
}

/**
 * Campaign with a step recorded: a run already recorded (resumed, then ended) keeps its place, a new one is added.
 * @param {object} campaign
 * @param {object} step - see `toSimulationStep`, `toAnalysisStep`
 * @param {string} updatedAt - ISO date
 * @returns {object}
 */
export function recordCampaignStep(campaign, step, updatedAt) {
  const isRecorded = campaign.steps.some(({ runId }) => runId === step.runId);
  const steps = isRecorded
    ? campaign.steps.map((recordedStep) => (recordedStep.runId === step.runId ? step : recordedStep))
    : [...campaign.steps, step];
  const updatedCampaign = { ...campaign, updatedAt, steps };
  return { ...updatedCampaign, nextStep: describeNextStep(updatedCampaign) };
}
