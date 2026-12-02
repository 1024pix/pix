const TABLE_NAME = 'certification_results';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.alterTable(TABLE_NAME, function (table) {
    table.text('commentByAutoJury').alter();
    table.text('commentByJury').alter();
    table.text('commentForOrganization').alter();
    table.text('commentForCandidate').alter();
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.alterTable(TABLE_NAME, function (table) {
    table.string('commentByAutoJury').alter();
    table.string('commentByJury').alter();
    table.string('commentForOrganization').alter();
    table.string('commentForCandidate').alter();
  });
}
