const TABLE_NAME = 'calibration_challenges';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable(TABLE_NAME, function (table) {
    table.string('challengeId').notNullable();
    table.integer('calibrationVersionId').notNullable().references('calibration_versions.id');
    table.float('difficulty').notNullable().comment('Challenge difficulty for cat-irt');
    table.float('discriminant').notNullable().comment('Challenge discriminant for cat-irt');

    table.primary(['calibrationVersionId', 'challengeId']);
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  return knex.schema.dropTable(TABLE_NAME);
}
