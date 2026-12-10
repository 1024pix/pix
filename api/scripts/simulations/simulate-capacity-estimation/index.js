import { randomUUID } from 'node:crypto';

import { Script } from '../../../src/shared/application/scripts/script.js';
import { ScriptRunner } from '../../../src/shared/application/scripts/script-runner.js';
import { publishReportSafely } from '../report-simulations/publish-report.js';
import { SIMULATION_KINDS } from '../shared/manifests.js';
import { createSimulationStorage, readStorageConfiguration } from '../shared/storage.js';
import { findChallenges, loadVersion } from './database-access.js';
import { runSimulation } from './run-simulation.js';

// same exception as the scripts at the root of scripts/ (eslint.config.js): bucket variables and deployed commit
// eslint-disable-next-line n/no-process-env
const environment = process.env;

function now() {
  return new Date().toISOString();
}

export class SimulateCapacityEstimation extends Script {
  constructor() {
    super({
      description:
        'Simulation de la famille 1 (estimation de la capacité) : passations déposées sur le bucket DIAG_NEXTGEN',
      permanent: false,
      options: {
        versionId: { type: 'number', demandOption: true, description: 'Version du référentiel (ex. 23)' },
        planKey: {
          type: 'string',
          demandOption: true,
          description: 'Chemin du plan de simulation (JSON) sur le bucket, ex. plans/20261202/famille-1.json',
        },
        kind: { type: 'string', choices: SIMULATION_KINDS, demandOption: true, description: 'Type de lancement' },
        from: { type: 'number', default: 0, description: 'Premier numéro de passation (inclus)' },
        to: { type: 'number', default: 200, description: 'Dernier numéro de passation (exclu)' },
        batchSize: { type: 'number', description: 'Passations par lot (par défaut : un lot par cellule)' },
        fromAnalysisId: { type: 'string', description: 'UUID de l’analyse intermédiaire : cellules à compléter' },
        resumeSimulationId: { type: 'string', description: 'UUID du lancement interrompu à reprendre' },
        reuseSimulationIds: {
          type: 'string',
          description:
            'UUID de lancements précédents (séparés par des virgules) : leurs cellules déjà simulées sur la même plage ne sont pas resimulées',
        },
        smokeTest: {
          type: 'boolean',
          default: false,
          description: 'Essai E1 : 3 cellules × 10 passations (--kind essai)',
        },
      },
    });
  }

  async handle({ options, logger }) {
    const storage = createSimulationStorage({ configuration: readStorageConfiguration(environment) });
    const completedManifest = await runSimulation({
      options,
      storage,
      loadVersion,
      findChallenges,
      now,
      generateId: randomUUID,
      measureMilliseconds: Date.now,
      environment,
      publishReport: () => publishReportSafely({ storage, now, logger }),
      logger,
    });
    logger.info(
      { outputs: completedManifest.outputs },
      `Lancement ${completedManifest.simulationId} ${completedManifest.status} : ${completedManifest.outputs.numberOfPassations} passations`,
    );
  }
}

await ScriptRunner.execute(import.meta.url, SimulateCapacityEstimation);
