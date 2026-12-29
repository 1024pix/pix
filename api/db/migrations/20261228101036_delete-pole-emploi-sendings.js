const TABLE_NAME = 'pole-emploi-sendings';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.dropTable(TABLE_NAME);
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.createTable(TABLE_NAME, (t) => {
    t.increments('id').primary();
    t.integer('campaignParticipationId').references('campaign-participations.id').index();
    t.string('type').notNullable();
    t.boolean('isSuccessful').defaultTo(null).nullable().comment('DEPRECATED, this column will be removed soon');
    t.text('responseCode').defaultTo(null).nullable().comment('DEPRECATED, this column will be unused / renamed soon');
    t.json('payload');
    t.dateTime('createdAt').notNullable().defaultTo(knex.fn.now()).index();
  });
}
