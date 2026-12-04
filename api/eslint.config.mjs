import pixRecommendedConfig from '@1024pix/eslint-plugin/config';
import vitest from '@vitest/eslint-plugin';
import { defineConfig } from 'eslint/config';
import chaiExpect from 'eslint-plugin-chai-expect';
import i18nJsonPlugin from 'eslint-plugin-i18n-json';
import knex from 'eslint-plugin-knex';
import nRecommendedConfig from 'eslint-plugin-n';
import unicorn from 'eslint-plugin-unicorn';
import tseslint from 'typescript-eslint';

import requireUpdatedAtOnKnexUpdate from './tests/tooling/eslint-rules/require-updated-at-on-knex-update.js';

const pixApiPlugin = {
  meta: { name: 'pix-api' },
  rules: { 'require-updated-at-on-knex-update': requireUpdatedAtOnKnexUpdate },
};

// eslint-plugin-i18n-json is unmaintained and still calls context.getFilename(), removed in ESLint 10
const i18nJsonPluginCompat = {
  ...i18nJsonPlugin,
  rules: Object.fromEntries(
    Object.entries(i18nJsonPlugin.rules).map(([name, rule]) => [
      name,
      { ...rule, create: (context) => rule.create({ ...context, getFilename: () => context.filename }) },
    ]),
  ),
};

// Setting no-restricted-syntax again replaces the shared options instead of adding to them, so they are spread back in
const pixRestrictedSyntax = pixRecommendedConfig.find((config) => config.rules?.['no-restricted-syntax']).rules[
  'no-restricted-syntax'
];

export default defineConfig([
  // Linter setup
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  // Loads plugins and apply their rules
  ...pixRecommendedConfig,
  nRecommendedConfig.configs['flat/recommended'],
  chaiExpect.configs['recommended-flat'],
  // Loads plugins only (rules not applied yet)
  { plugins: { unicorn, knex, 'pix-api': pixApiPlugin } },
  // Setup global language options
  { languageOptions: { ecmaVersion: 2025, sourceType: 'module' } },
  // Rules for "js" files
  {
    files: ['**/*.{js,mjs}'],
    rules: {
      'no-console': 'error',
      'no-param-reassign': 'error',
      'no-empty-function': 'error',
      'knex/avoid-injections': 'error',
      'unicorn/no-empty-file': 'error',
      'unicorn/prefer-node-protocol': 'error',
      'unicorn/no-array-sort': ['error', { allowExpressionStatement: false }],
      'n/no-sync': ['error', { ignores: ['catchErrSync'] }],
      'n/no-process-exit': 'error',
      'n/no-unpublished-import': 'off',
      'n/no-process-env': ['error', { allowedVariables: ['NODE_ENV'] }],
    },
  },
  // Rules for "ts" files
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
      'no-param-reassign': 'error',
      'no-empty-function': 'off',
      '@typescript-eslint/no-empty-function': 'error',
      'knex/avoid-injections': 'error',
      'unicorn/no-empty-file': 'error',
      'unicorn/prefer-node-protocol': 'error',
      'unicorn/no-array-sort': ['error', { allowExpressionStatement: false }],
      'n/no-sync': ['error', { ignores: ['catchErrSync'] }],
      'n/no-process-exit': 'error',
      'n/no-unpublished-import': 'off',
      'n/no-process-env': ['error', { allowedVariables: ['NODE_ENV'] }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
    },
  },
  // Overridden language options for CommonJS files
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { module: 'writable', require: 'readonly' } },
  },
  // Overridden rules for "scripts" files
  {
    files: ['scripts/**/*.{js,ts}'],
    rules: { 'no-console': 'off' },
  },
  // Overridden rules for "tests" files
  {
    ...vitest.configs.env,
    files: ['tests/**/*.{js,ts}'],
    plugins: { vitest },
    languageOptions: {
      ...vitest.configs.env.languageOptions,
      // Declared to match exactly what tests/setup/globals.ts injects. Vitest runs with
      // `globals: false`, so spreading the plugin's full global set would declare `expect`,
      // `vi` and friends as available and let a missing `import { expect } from 'chai'` pass
      // lint, only to fail at runtime.
      globals: {
        describe: 'readonly',
        context: 'readonly', // Mocha's alias for describe, still injected
        it: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
      },
    },
    rules: {
      // Only the direct equivalents of the rules that were enforced under
      // eslint-plugin-mocha. The plugin's own `recommended` set would flag pre-existing
      // content across the whole suite, which is a separate discussion.
      'vitest/no-focused-tests': 'error', // was mocha/no-exclusive-tests
      'vitest/no-disabled-tests': 'error', // was mocha/no-pending-tests
      // The plugin does not know `context` is an alias for `describe`, so it would miss
      // `context.only`, which silently reduces CI to a single suite.
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='context'][callee.property.name=/^(only|skip)$/]",
          message: 'Use describe.only / describe.skip so that the vitest lint rules can catch it.',
        },
      ],
    },
  },
  // Allow process.env for specific files
  {
    files: [
      'tests/setup/*.{js,ts}',
      'vitest.config.{js,ts}',
      'config/config.{js,ts}',
      'config/seeds-config.{js,ts}',
      'db/migrations/*.{js,ts}',
      'src/shared/infrastructure/validate-environment-variables.{js,ts}',
      'src/shared/infrastructure/open-telemetry/scalingo-detector.{js,ts}',
      'scripts/*.{js,ts}',
    ],
    rules: {
      'n/no-process-env': 'off',
    },
  },
  // Overridden rules for "translations" files
  {
    files: ['translations/*.json'],
    plugins: { 'i18n-json': i18nJsonPluginCompat },
    processor: {
      meta: { name: '.json' },
      ...i18nJsonPlugin.processors['.json'],
    },
    rules: {
      ...i18nJsonPlugin.configs.recommended.rules,
    },
  },
  // Overridden rules for "db/migrations" files
  {
    files: ['db/migrations/**/*.{js,mjs}'],
    rules: { 'no-useless-assignment': 'off' },
  },
  // Overridden rules for builders, seeds and tests : parameter reassignment is allowed outside production code
  {
    files: ['db/database-builder/**/*.{js,mjs,ts}', 'db/seeds/**/*.{js,mjs,ts}', 'tests/**/*.{js,mjs,ts}'],
    rules: { 'no-param-reassign': 'off' },
  },
  {
    files: ['src/certification/**/*.{js,mjs,ts}'],
    rules: {
      'func-style': ['error', 'declaration'],
    },
  },
  // Repositories and use cases loop over collections that grow with the data: a lookup on the loop variable is quadratic
  {
    files: ['src/**/repositories/**/*.{js,ts}', 'src/**/usecases/**/*.{js,ts}'],
    rules: { '@1024pix/no-linear-lookup-in-loop': 'error' },
  },
  // Knex updates in production code must keep the updatedAt column in sync
  {
    files: ['src/**/*.{js,mjs,ts}'],
    rules: {
      'pix-api/require-updated-at-on-knex-update': [
        'error',
        {
          // Setting one of these columns already records when the row changed: updatedAt is then left untouched
          alternativeColumns: ['archivedAt', 'disabledAt'],
          // Tables without an updatedAt / updated_at column
          ignoredTables: [
            'activities',
            'assessment-results',
            'badge-criteria',
            'campaign-features',
            'campaign-participations',
            'campaigns',
            'certification-candidates',
            'certification_sco_blocked_access_dates',
            'certification_versions',
            'complementary-certification-badges',
            'fct_structures',
            'knowledge-element-snapshots',
            'migrated_user_knowledge_elements',
            'migrated_user_knowledge_elements_export_files',
            'mission-assessments',
            'organization-places',
            'schools',
            'sessions',
            'target-profiles',
          ],
        },
      ],
    },
  },
  // Native Array.prototype methods replace lodash find and map
  {
    files: ['**/*.{js,mjs,ts}'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: '_', property: 'find', message: 'Use the native Array.prototype.find instead of lodash find.' },
        { object: 'lodash', property: 'find', message: 'Use the native Array.prototype.find instead of lodash find.' },
        { object: '_', property: 'map', message: 'Use the native Array.prototype.map instead of lodash map.' },
        { object: 'lodash', property: 'map', message: 'Use the native Array.prototype.map instead of lodash map.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'lodash', importNames: ['find'], message: 'Use the native Array.prototype.find instead.' },
            { name: 'lodash/find.js', message: 'Use the native Array.prototype.find instead.' },
            { name: 'lodash', importNames: ['map'], message: 'Use the native Array.prototype.map instead.' },
            { name: 'lodash/map.js', message: 'Use the native Array.prototype.map instead.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        ...pixRestrictedSyntax,
        {
          selector:
            "CallExpression[callee.property.name='map'][callee.object.type='CallExpression'][callee.object.callee.name='_']",
          message: 'Use the native Array.prototype.map instead of lodash map.',
        },
        {
          selector:
            "CallExpression[callee.property.name='map'][callee.object.type='CallExpression'][callee.object.callee.object.name='_'][callee.object.callee.property.name='chain']",
          message: 'Use the native Array.prototype.map instead of lodash map.',
        },
        {
          selector: "CallExpression[callee.property.name='useFakeTimers']:not(:has(Property[key.name='toFake']))",
          message:
            "Pass an explicit 'toFake' option to sinon.useFakeTimers (e.g. toFake: ['Date']): faking all timers can block database drivers and cause flaky tests.",
        },
      ],
    },
  },
]);
