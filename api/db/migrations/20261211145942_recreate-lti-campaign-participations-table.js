const TABLE_NAME = 'lti_campaign_participations';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.dropTable(TABLE_NAME);
  await knex.schema.createTable(TABLE_NAME, (table) => {
    table.increments('id').notNullable().primary();
    table.string('clientId').notNullable().references('lti_platform_registrations.clientId');
    table.string('platformUserSub').notNullable();
    table.integer('campaignParticipationId').notNullable().references('campaign-participations.id');
    table.jsonb('assignmentAndGradeService').nullable();
    table.jsonb('resourceLink').nullable();
    table.timestamps(true, true, true);
    table.unique(['clientId', 'platformUserSub', 'campaignParticipationId']);
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down() {
  // no need
}
