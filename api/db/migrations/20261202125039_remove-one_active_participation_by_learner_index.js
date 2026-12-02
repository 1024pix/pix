/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  return knex.raw(`DROP INDEX :indexName:;`, { indexName: 'one_active_participation_by_learner' });
}
/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  return knex.raw(
    `CREATE UNIQUE INDEX :indexName: ON :tableName: (:campaignIdColumn:, :organizationLearnerIdColumn: ) WHERE :isImprovedColumn: IS FALSE AND :deletedAtColumn: IS NULL AND :deletedByColumn: IS NULL;`,
    {
      indexName: 'one_active_participation_by_learner',
      tableName: 'campaign-participations',
      campaignIdColumn: 'campaignId',
      organizationLearnerIdColumn: 'organizationLearnerId',
      isImprovedColumn: 'isImproved',
      deletedAtColumn: 'deletedAt',
      deletedByColumn: 'deletedBy',
    },
  );
}
