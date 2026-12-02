/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  return knex.raw(`DROP INDEX :indexName:;`, {
    indexName: 'campaign_participations_campaignid_userid_isimproved_deleted',
  });
}
/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  return knex.raw(
    `CREATE UNIQUE INDEX CONCURRENTLY :indexName: ON :tableName: (:campaignIdColumn:, :userIdColumn: ) WHERE :isImprovedColumn: IS FALSE AND :deletedAtColumn: IS NULL AND :deletedByColumn: IS NULL;`,
    {
      indexName: 'campaign_participations_campaignid_userid_isimproved_deleted',
      tableName: 'campaign-participations',
      campaignIdColumn: 'campaignId',
      userIdColumn: 'userId',
      isImprovedColumn: 'isImproved',
      deletedAtColumn: 'deletedAt',
      deletedByColumn: 'deletedBy',
    },
  );
}

export const config = { transaction: false };
