import { randomUUID } from 'node:crypto';

import { Script } from '../../../src/shared/application/scripts/script.js';
import { ScriptRunner } from '../../../src/shared/application/scripts/script-runner.js';
import { publishReportSafely } from '../report-simulations/publish-report.js';
import { ANALYSIS_STAGES } from '../shared/manifests.js';
import { createSimulationStorage, readStorageConfiguration } from '../shared/storage.js';
import { loadCompetenceIndexes } from './competence-indexes.js';
import { runAnalysis } from './run-analysis.js';

// same exception as the scripts at the root of scripts/ (eslint.config.js): bucket variables
// eslint-disable-next-line n/no-process-env
const environment = process.env;

function now() {
  return new Date().toISOString();
}

export class AnalyseCapacityEstimation extends Script {
  constructor() {
    super({
      description:
        'Analyse de la famille 1 (estimation de la capacité) ou 2 (positions imposées) ou 3 (arrêt anticipé), selon le plan : lit les passations sur le bucket DIAG_NEXTGEN',
      permanent: false,
      options: {
        simulationIds: {
          type: 'string',
          demandOption: true,
          description: 'UUID des lancements à lire, séparés par des virgules',
        },
        referenceSimulationIds: {
          type: 'string',
          description:
            'Famille 2 : UUID des compléments de la famille 1 simulés pour l\'appariement, séparés par des virgules',
        },
        referenceTargetCount: {
          type: 'number',
          description:
            'Famille 2, analyse intermédiaire : passations visées au temps 2 (500 par défaut) ; les jumelles de la famille 1 en dessous sont à compléter',
        },
        tuningAnalysisId: {
          type: 'string',
          description: 'Famille 3, étape validation : UUID de l’analyse de réglage (configuration retenue)',
        },
        stage: {
          type: 'string',
          choices: ANALYSIS_STAGES,
          demandOption: true,
          description: 'Analyse intermédiaire ou finale',
        },
      },
    });
  }

  async handle({ options, logger }) {
    const storage = createSimulationStorage({ configuration: readStorageConfiguration(environment) });
    await runAnalysis({
      options,
      storage,
      now,
      generateId: randomUUID,
      loadCompetenceIndexes,
      publishReport: () => publishReportSafely({ storage, now, logger }),
      logger,
    });
  }
}

await ScriptRunner.execute(import.meta.url, AnalyseCapacityEstimation);
