import nock from 'nock';

import { jobControllers } from '../../jobs.js';
import { learningContentCache } from '../../src/shared/infrastructure/caches/learning-content-redis-cache.js';
import { JobClient } from '../../src/shared/infrastructure/jobs/JobClient.js';
import { databaseBuilder } from '../tooling/databases.js';

let bootstrap: Promise<void> | undefined;

// Must be a bootstrap in a separated file
// Memo lives in an imported module: setup files re-run before every test file.
export function bootstrapInfrastructureOnce() {
  bootstrap ??= (async () => {
    // Always start tests with a clean database
    await databaseBuilder.emptyDatabase();

    nock.disableNetConnect();
    nock.enableNetConnect('localhost:9090'); // Unmock S3 storage

    await JobClient.instance.initialize({ worker: true, isTestOnly: true, jobControllers });

    await learningContentCache.connect();
  })();
  return bootstrap;
}
