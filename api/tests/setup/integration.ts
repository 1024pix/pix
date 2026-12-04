import nock from 'nock';
import { afterEach, beforeAll } from 'vitest';

import * as certificationCpfCityRepository from '../../src/certification/enrolment/infrastructure/repositories/certification-cpf-city-repository.js';
import * as certificationCpfCountryRepository from '../../src/certification/enrolment/infrastructure/repositories/certification-cpf-country-repository.js';
import * as moduleRepository from '../../src/devcomp/infrastructure/repositories/module-repository.js';
import * as tutorialRepository from '../../src/devcomp/infrastructure/repositories/tutorial-repository.js';
import * as attestationRepository from '../../src/profile/infrastructure/repositories/attestation-repository.js';
import * as missionRepository from '../../src/school/infrastructure/repositories/mission-repository.js';
import { learningContentCache } from '../../src/shared/infrastructure/caches/learning-content-redis-cache.js';
import { JobClient } from '../../src/shared/infrastructure/jobs/JobClient.js';
import { clearMutex } from '../../src/shared/infrastructure/mutex/RedisMutex.js';
import * as areaRepository from '../../src/shared/infrastructure/repositories/area-repository.js';
import * as challengeRepository from '../../src/shared/infrastructure/repositories/challenge-repository.js';
import * as competenceRepository from '../../src/shared/infrastructure/repositories/competence-repository.js';
import * as courseRepository from '../../src/shared/infrastructure/repositories/course-repository.js';
import * as skillRepository from '../../src/shared/infrastructure/repositories/skill-repository.js';
import * as thematicRepository from '../../src/shared/infrastructure/repositories/thematic-repository.js';
import * as tubeRepository from '../../src/shared/infrastructure/repositories/tube-repository.js';
import { databaseBuilder, datamartBuilder } from '../tooling/databases.js';
import { bootstrapInfrastructureOnce } from './integration-bootstrap.ts';

beforeAll(bootstrapInfrastructureOnce);

afterEach(async () => {
  nock.cleanAll();
  areaRepository.clearCache();
  competenceRepository.clearCache();
  thematicRepository.clearCache();
  tubeRepository.clearCache();
  skillRepository.clearCache();
  challengeRepository.clearCache();
  courseRepository.clearCache();
  tutorialRepository.clearCache();
  missionRepository.clearCache();
  moduleRepository.clearCache();
  attestationRepository.clearCache();
  await clearMutex();
  await JobClient.instance.flushJobs();
  await datamartBuilder.clean();
  await databaseBuilder.clean();
  await learningContentCache.clear();
  certificationCpfCountryRepository.clearCache();
  certificationCpfCityRepository.clearCache();
});

// No afterAll(releaseInfrastructure): with `isolate: false` it would run after the first test file
// and tear down knex, pg-boss and redis for all the following ones.
