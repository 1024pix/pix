const TABLE_NAME = 'calibration_versions';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable(TABLE_NAME, function (table) {
    table.increments('id').primary();
    table.string('scope').notNullable().comment('scope corresponding to the group of calibrated challenges');
    table.dateTime('calibratedAt').comment('date of the calibration');
    table
      .jsonb('globalMeshes')
      .comment(
        'correspondance between capacity and a global level,  structure : [{"bounds": {"max": -2, "min": -6}, "meshLevel": 0}]',
      );
    table.integer('externalCalibrationId').comment('id of corresponding calibration on data warehouse');
    table
      .jsonb('competencesMeshes')
      .comment(
        'correspondance between capacity and the level by competences, structure: [{"values": [{"bounds": {"max": -2, "min": -6}, "competenceLevel": 0}], "competenceId": "competenceId1"}]',
      );
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  return knex.schema.dropTable(TABLE_NAME);
}
