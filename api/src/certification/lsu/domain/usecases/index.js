import { injectDependencies } from '../../../../shared/infrastructure/utils/dependency-injection.js';
import boundedContext from '../../dependencies.json' with { type: 'json' };
import * as certificationLivretScolaireRepository from '../../infrastructure/repositories/certification-livret-scolaire-repository.js';
import * as competenceTreeRepository from '../../infrastructure/repositories/competence-tree-repository.js';
import { getCertificationsResultsForLivretScolaire } from './get-certifications-results-for-livret-scolaire.js';

const dependencies = {
  certificationLivretScolaireRepository,
  competenceTreeRepository,
};

const usecasesWithoutInjectedDependencies = {
  getCertificationsResultsForLivretScolaire,
};

const usecases = injectDependencies(usecasesWithoutInjectedDependencies, dependencies, boundedContext);

export { usecases };
