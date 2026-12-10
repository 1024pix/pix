const TABLE_NAME = 'certification_results';
const COLUMN_NAME = 'accessModality';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.alterTable(TABLE_NAME, function (table) {
    table
      .string(COLUMN_NAME)
      .nullable()
      .comment(
        `Modalité d'accès à la certification (pour le moment utile pour CPF). Ex: formation continue, candidat libre...`,
      );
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
