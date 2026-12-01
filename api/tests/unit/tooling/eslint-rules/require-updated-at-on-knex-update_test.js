import { RuleTester } from 'eslint';

import rule from '../../../tooling/eslint-rules/require-updated-at-on-knex-update.js';

const ruleTester = new RuleTester({ languageOptions: { ecmaVersion: 2025, sourceType: 'module' } });

describe('Unit | Tooling | ESLint rules | require-updated-at-on-knex-update', function () {
  ruleTester.run('require-updated-at-on-knex-update', rule, {
    valid: [
      "knex('users').where({ id: 1 }).update({ firstName: 'Jean', updatedAt: new Date() });",
      "knexConn('users').update({ firstName: 'Jean', updatedAt: knex.fn.now() }).where({ id: 1 });",
      "knexConn('structures').where({ id: 1 }).update({ category_id: 2, updated_at: new Date() });",
      "knex('users').update({ 'updatedAt': new Date() });",
      "knex('users').update('updatedAt', new Date());",
      "knex('users').update({ ...attributes, firstName: 'Jean' });",
      "knex('users').update(attributes);",
      "knex('users').update(toDatabase(user));",
      'hash.update(data);',
      "crypto.createHash('sha256').update(data);",
      "createHash('sha256').update(data);",
      'userRepository.update({ user });',
      'repositories.userRepository.update({ user });',
      {
        code: "knex('fct_structures').update({ network_id: 1 });",
        options: [{ ignoredTables: ['fct_structures'] }],
      },
      {
        code: "const TABLE_NAME = 'fct_structures'; knex(TABLE_NAME).update({ network_id: 1 });",
        options: [{ ignoredTables: ['fct_structures'] }],
      },
      {
        code: "knex('id').from('fct_structures').update({ network_id: 1 });",
        options: [{ ignoredTables: ['fct_structures'] }],
      },
      {
        code: "knex('users').update({ firstName: 'Jean', modifiedAt: new Date() });",
        options: [{ columns: ['modifiedAt'] }],
      },
      {
        code: "knex('memberships').update({ disabledAt: new Date() });",
        options: [{ alternativeColumns: ['archivedAt', 'disabledAt'] }],
      },
      {
        code: "knex('organizations').update('archivedAt', new Date());",
        options: [{ alternativeColumns: ['archivedAt', 'disabledAt'] }],
      },
    ],
    invalid: [
      {
        code: "knex('users').where({ id: 1 }).update({ firstName: 'Jean' });",
        errors: [{ messageId: 'missingUpdatedAt', data: { table: 'users', columns: '"updatedAt" or "updated_at"' } }],
      },
      {
        code: "knexConn('users').update({ firstName: 'Jean' }, ['id']).where({ id: 1 });",
        errors: [{ messageId: 'missingUpdatedAt' }],
      },
      {
        code: "trx('users').update('firstName', 'Jean');",
        errors: [{ messageId: 'missingUpdatedAt' }],
      },
      {
        code: "knex.table('users').update({ firstName: 'Jean' });",
        errors: [{ messageId: 'missingUpdatedAt', data: { table: 'users', columns: '"updatedAt" or "updated_at"' } }],
      },
      {
        code: "knex('id').from('users').update({ firstName: 'Jean' });",
        errors: [{ messageId: 'missingUpdatedAt', data: { table: 'users', columns: '"updatedAt" or "updated_at"' } }],
      },
      {
        code: "const TABLE_NAME = 'users'; knex(TABLE_NAME).update({ firstName: 'Jean' });",
        errors: [{ messageId: 'missingUpdatedAt', data: { table: 'users', columns: '"updatedAt" or "updated_at"' } }],
      },
      {
        code: "knex('users').update({ lastLoggedAt: new Date() });",
        options: [{ alternativeColumns: ['archivedAt', 'disabledAt'] }],
        errors: [{ messageId: 'missingUpdatedAt' }],
      },
      {
        code: "knex('users').update({ firstName: 'Jean' });",
        options: [{ ignoredTables: ['fct_structures'] }],
        errors: [{ messageId: 'missingUpdatedAt' }],
      },
      {
        code: 'knex(tableName).update({ firstName: 1 });',
        errors: [
          {
            messageId: 'missingUpdatedAt',
            data: { table: '<unknown table>', columns: '"updatedAt" or "updated_at"' },
          },
        ],
      },
    ],
  });
});
