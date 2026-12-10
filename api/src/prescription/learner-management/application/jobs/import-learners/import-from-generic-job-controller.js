import { config } from '../../../../../../config/config.js';
import { JobController, JobTeam } from '../../../../../shared/application/jobs/job-controller.js';
import { DomainError } from '../../../../../shared/domain/errors.js';
import { JobConcurrency } from '../../../../../shared/infrastructure/jobs/default-config.js';
import { logger as l } from '../../../../../shared/infrastructure/utils/logger.js';
import { ImportFromGenericFileJob } from '../../../domain/models/jobs/ImportFromGenericFileJob.js';
import { usecases } from '../../../domain/usecases/index.js';

class ImportFromGenericJobController extends JobController {
  #logger;

  constructor({ logger = l } = {}) {
    super(ImportFromGenericFileJob.name, {
      description:
        "Importe les prescrits d'un fichier au format générique préalablement validé par ValidateGenericFileJob, pour l'import d'organisation indiqué.",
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
    const { organizationImportId } = data;

    try {
      return await usecases.importLearnersFromGenericFile({ organizationImportId });
    } catch (err) {
      if (!(err instanceof DomainError)) {
        throw err;
      }
      this.#logger.error(err);
    }
  }
}

export { ImportFromGenericJobController };
