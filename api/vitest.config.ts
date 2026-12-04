import { defineConfig, type TestProjectInlineConfiguration } from 'vitest/config';

const isCI = Boolean(process.env.CI);

const SETUP_FILES = {
  unit: ['vitest-env.ts', 'unit-env.ts', 'globals.ts', 'common.ts'],
  integration: ['vitest-env.ts', 'globals.ts', 'integration.ts', 'common.ts'],
  acceptance: ['vitest-env.ts', 'globals.ts', 'integration.ts', 'acceptance.ts', 'common.ts'],
};

const project = (
  name: string,
  setupFiles: string[],
  include: string[],
  overrides: TestProjectInlineConfiguration['test'] = {},
): TestProjectInlineConfiguration => ({
  extends: true,
  test: { name, setupFiles: setupFiles.map((file) => `./tests/setup/${file}`), include, ...overrides },
});

export default defineConfig({
  test: {
    environment: 'node',

    globals: false, // Deliberately false: see tests/setup/globals.ts

    pool: 'threads',
    maxWorkers: 1,
    isolate: false,
    fileParallelism: false,

    testTimeout: 5000,
    hookTimeout: 5000,
    retry: Number(process.env.VITEST_RETRIES ?? 0),
    env: { NODE_ENV: 'test' },

    reporters: isCI ? ['dot', ['junit', { suiteName: 'pix-api', addFileAttribute: true }]] : ['dot'],
    outputFile: { junit: process.env.VITEST_JUNIT_OUTPUT ?? './test-results/test-results.xml' },

    projects: [
      // Serial on CI: the executor has 1 vCPU but `os.availableParallelism()` reports the host's cores
      project('unit', SETUP_FILES.unit, ['tests/**/unit/**/*test.{js,ts}'], {
        fileParallelism: !isCI,
        maxWorkers: isCI ? 1 : '50%',
      }),
      project('integration', SETUP_FILES.integration, ['tests/**/integration/**/*test.{js,ts}']),
      project('acceptance', SETUP_FILES.acceptance, ['tests/**/acceptance/**/*test.{js,ts}']),
    ],
  },
});
