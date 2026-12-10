import { config } from '../../../../../../config/config.js';
import { JobController, JobTeam } from '../../../../../shared/application/jobs/job-controller.js';
import { withTransaction } from '../../../../../shared/domain/DomainTransaction.js';
import { DomainError } from '../../../../../shared/domain/errors.js';
import { getI18n } from '../../../../../shared/infrastructure/i18n/i18n.js';
import { JobConcurrency } from '../../../../../shared/infrastructure/jobs/default-config.js';
import { logger as l } from '../../../../../shared/infrastructure/utils/logger.js';
import { ImportFromSupJob } from '../../../domain/models/jobs/ImportFromSupJob.js';
import { usecases } from '../../../domain/usecases/index.js';

class ImportFromSupJobController extends JobController {
  #logger;

  constructor({ logger = l } = {}) {
    super(ImportFromSupJob.name, {
      description:
        "Importe les étudiants d'un fichier SUP préalablement validé par ValidateSupFileJob, pour l'import d'organisation indiqué. En mode remplacement, supprime d'abord les étudiants absents du fichier.",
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

  handle = withTransaction(async ({ data }) => {
    const { organizationImportId, locale, type } = data;
    const i18n = getI18n(locale);

    try {
      if (type === 'REPLACE_STUDENT') {
        const learnerIdsToDelete = await usecases.getDeltaOrganizationLearnerIds({
          organizationImportId,
          i18n,
        });
        const organizationImport = await usecases.getOrganizationImport({ organizationImportId });

        await usecases.deleteOrganizationLearners({
          organizationLearnerIds: learnerIdsToDelete,
          userId: organizationImport.createdBy,
          organizationId: organizationImport.organizationId,
          userRole: 'ORGA_ADMIN',
          client: 'PIX_ORGA',
        });
      }
      await usecases.importLearnersFromSupFile({
        organizationImportId,
        i18n,
      });
    } catch (err) {
      if (!(err instanceof DomainError)) {
        throw err;
      }
      this.#logger.error(err);
    }
  });
}

export { ImportFromSupJobController };
