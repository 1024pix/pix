const TABLE_NAME = 'certification_results';
const COLUMN_NAME = 'verificationCode';
const INDEX_NAME = 'certification_results_verificationcode_index';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.raw('CREATE INDEX CONCURRENTLY IF NOT EXISTS ?? ON ?? (??)', [INDEX_NAME, TABLE_NAME, COLUMN_NAME]);
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.raw('DROP INDEX CONCURRENTLY IF EXISTS ??', [INDEX_NAME]);
}

export const config = { transaction: false };
