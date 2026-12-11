import { randomUUID } from 'node:crypto';

import { Script } from '../../../src/shared/application/scripts/script.js';
import { ScriptRunner } from '../../../src/shared/application/scripts/script-runner.js';
import { loadCompetenceIndexes } from '../analyse-capacity-estimation/competence-indexes.js';
import { runAnalysis } from '../analyse-capacity-estimation/run-analysis.js';
import { publishReportSafely } from '../report-simulations/publish-report.js';
import { createSimulationStorage, readStorageConfiguration } from '../shared/storage.js';
import { findChallenges, loadVersion } from '../simulate-capacity-estimation/database-access.js';
import { runSimulation } from '../simulate-capacity-estimation/run-simulation.js';
import { runCampaignSteps } from './run-campaign.js';

// same exception as the scripts at the root of scripts/ (eslint.config.js): bucket variables and deployed commit
// eslint-disable-next-line n/no-process-env
const environment = process.env;

function now() {
  return new Date().toISOString();
}

export class RunCampaign extends Script {
  constructor() {
    super({
      description:
        'Campagne de simulation de la famille 1 ou 2 : lance la prochaine étape (essai, temps 1, analyses, temps 2, complément de la famille 1), ou toutes à la suite avec --chainSteps, suivie dans rapport/campagnes/ sur le bucket DIAG_NEXTGEN',
      permanent: false,
      options: {
        campaignId: {
          type: 'string',
          description: 'UUID de la campagne à poursuivre ; sans lui, une campagne est créée',
        },
        planKey: { type: 'string', description: 'Nouvelle campagne : chemin du plan sur le bucket' },
        versionId: { type: 'number', description: 'Nouvelle campagne : version du référentiel (ex. 23)' },
        batchSize: { type: 'number', description: 'Nouvelle campagne : passations par lot des temps 1 et 2' },
        reuseFirstRoundIds: {
          type: 'string',
          description: 'Nouvelle campagne : UUID de lancements précédents réutilisés par le temps 1 (virgules)',
        },
        reuseSecondRoundIds: {
          type: 'string',
          description: 'Nouvelle campagne : UUID de lancements précédents réutilisés par le temps 2 (virgules)',
        },
        dryRun: { type: 'boolean', default: false, description: 'Affiche la prochaine étape sans la lancer' },
        forceRestart: {
          type: 'boolean',
          default: false,
          description: 'Relance une étape restée en cours (conteneur arrêté) : reprise sous le même UUID',
        },
        chainSteps: {
          type: 'boolean',
          default: false,
          description:
            'Enchaîne les étapes dans le même conteneur jusqu’à la fin de la campagne ; s’arrête à la première étape en échec',
        },
      },
    });
  }

  async handle({ options, logger }) {
    const storage = createSimulationStorage({ configuration: readStorageConfiguration(environment) });
    const publishReport = () => publishReportSafely({ storage, now, logger });
    await runCampaignSteps({
      options,
      storage,
      now,
      generateId: randomUUID,
      simulate: ({ options: simulationOptions, campaignId }) =>
        runSimulation({
          options: simulationOptions,
          campaignId,
          storage,
          loadVersion,
          findChallenges,
          now,
          generateId: randomUUID,
          measureMilliseconds: Date.now,
          environment,
          publishReport,
          logger,
        }),
      analyse: ({ options: analysisOptions, campaignId }) =>
        runAnalysis({
          options: analysisOptions,
          campaignId,
          storage,
          now,
          generateId: randomUUID,
          loadCompetenceIndexes,
          publishReport,
          logger,
        }),
      logger,
      // banners in plain text: the JSON logs of the review app would escape their line breaks
      print: (text) => console.log(text),
    });
  }
}

await ScriptRunner.execute(import.meta.url, RunCampaign);
