import { config } from '../../../../../../config/config.js';
import { JobController, JobTeam } from '../../../../../shared/application/jobs/job-controller.js';
import { DomainError } from '../../../../../shared/domain/errors.js';
import { getI18n } from '../../../../../shared/infrastructure/i18n/i18n.js';
import { JobConcurrency } from '../../../../../shared/infrastructure/jobs/default-config.js';
import { logger as l } from '../../../../../shared/infrastructure/utils/logger.js';
import { ImportFromFregataJob } from '../../../domain/models/jobs/ImportFromFregataJob.js';
import { usecases } from '../../../domain/usecases/index.js';

class ImportFromFregataJobController extends JobController {
  #logger;

  constructor({ logger = l } = {}) {
    super(ImportFromFregataJob.name, {
      description:
        "Importe les élèves d'un fichier Fregata (enseignement agricole) préalablement validé par ValidateFregataFileJob, pour l'import d'organisation indiqué.",
      team: JobTeam.PRESCRIPTION,
      isIdempotent: false,
      idempotencyDebt:
        "Le fichier est supprimé après l'import : une seconde exécution ne le trouve plus et passe l'import réussi au statut en erreur.",
      localConcurrency: JobConcurrency.LOW,
    });
    this.#logger = logger;
  }

  get isJobEnabled() {
    return config.pgBoss.importFileJobEnabled;
  }

  async handle({ data }) {
    const { organizationImportId, locale } = data;
    const i18n = getI18n(locale);

    try {
      await usecases.importLearnersFromFregataFile({
        organizationImportId,
        i18n,
      });
    } catch (err) {
      if (!(err instanceof DomainError)) {
        throw err;
      }
      this.#logger.error(err);
    }
  }
}

export { ImportFromFregataJobController };
