const TABLE_NAME = 'certification-candidates';
const COLUMN_NAME = 'email';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.alterTable(TABLE_NAME, function (table) {
    table.dropColumn(COLUMN_NAME);
  });
}

/**
 * Restores the column only: the deleted emails cannot be recovered.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.alterTable(TABLE_NAME, function (table) {
    table.string(COLUMN_NAME);
  });
}
