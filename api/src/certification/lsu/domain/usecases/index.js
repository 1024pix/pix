import { injectDependencies } from '../../../../shared/infrastructure/utils/dependency-injection.js';
import boundedContext from '../../dependencies.json' with { type: 'json' };
import * as learningContentAdapter from '../../infrastructure/adapters/learning-content-adapter.ts';
import * as organizationLearnerAdapter from '../../infrastructure/adapters/organization-learner-adapter.ts';
import * as certificationResultRepository from '../../infrastructure/repositories/certification-result-repository.ts';
import { getCertificationsResultsForLivretScolaire } from './get-certifications-results-for-livret-scolaire.ts';

const dependencies = {
  certificationResultRepository,
  learningContentAdapter,
  organizationLearnerAdapter,
};

const usecasesWithoutInjectedDependencies = {
  getCertificationsResultsForLivretScolaire,
};

const usecases = injectDependencies(usecasesWithoutInjectedDependencies, dependencies, boundedContext);

export { usecases };
