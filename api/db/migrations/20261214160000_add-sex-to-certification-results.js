const TABLE_NAME = 'certification_results';
const COLUMN_NAME = 'sex';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.alterTable(TABLE_NAME, function (table) {
    table.string(COLUMN_NAME, 1).nullable().comment('Sexe du candidat (M ou F). Ex: utile pour le CSV CléA');
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.alterTable(TABLE_NAME, function (table) {
    table.dropColumn(COLUMN_NAME);
  });
}
