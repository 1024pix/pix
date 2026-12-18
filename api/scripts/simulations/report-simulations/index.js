import { Script } from '../../../src/shared/application/scripts/script.js';
import { ScriptRunner } from '../../../src/shared/application/scripts/script-runner.js';
import { createSimulationStorage, readStorageConfiguration } from '../shared/storage.js';
import { publishReport, REPORT_KEYS } from './publish-report.js';

// same exception as the scripts at the root of scripts/ (eslint.config.js): bucket variables
// eslint-disable-next-line n/no-process-env
const environment = process.env;

export class ReportSimulations extends Script {
  constructor() {
    super({
      description: 'Rapport des lancements de simulation et d’analyse, déposé sur le bucket DIAG_NEXTGEN',
      permanent: false,
      options: {},
    });
  }

  async handle({ logger }) {
    const storage = createSimulationStorage({ configuration: readStorageConfiguration(environment) });
    const report = await publishReport({ storage, now: () => new Date().toISOString() });
    logger.info(
      { inconsistencies: report.inconsistencies },
      `Rapport déposé (${REPORT_KEYS.json}, ${REPORT_KEYS.html}) : ${report.simulations.length} simulations, ${report.analyses.length} analyses, ${report.inconsistencies.length} incohérences`,
    );
  }
}

await ScriptRunner.execute(import.meta.url, ReportSimulations);
