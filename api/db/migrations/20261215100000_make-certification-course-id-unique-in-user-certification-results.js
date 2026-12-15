const TABLE_NAME = 'user_certification_results';
const COLUMN_NAME = 'certificationCourseId';
const INDEX_NAME = 'user_certification_results_certificationcourseid_index';
const UNIQUE_INDEX_NAME = 'user_certification_results_certificationcourseid_unique';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.raw('CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS ?? ON ?? (??)', [
    UNIQUE_INDEX_NAME,
    TABLE_NAME,
    COLUMN_NAME,
  ]);
  await knex.raw('DROP INDEX CONCURRENTLY IF EXISTS ??', [INDEX_NAME]);
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.raw('CREATE INDEX CONCURRENTLY IF NOT EXISTS ?? ON ?? (??)', [INDEX_NAME, TABLE_NAME, COLUMN_NAME]);
  await knex.raw('DROP INDEX CONCURRENTLY IF EXISTS ??', [UNIQUE_INDEX_NAME]);
}

export const config = { transaction: false };
