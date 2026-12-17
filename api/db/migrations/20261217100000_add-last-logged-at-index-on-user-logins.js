const TABLE_NAME = 'user-logins';
const COLUMN_NAME = 'lastLoggedAt';
const INDEX_NAME = 'user-logins_lastloggedat_index';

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

// CONCURRENTLY, not to block the logins meanwhile, cannot run in a transaction
export const config = { transaction: false };
