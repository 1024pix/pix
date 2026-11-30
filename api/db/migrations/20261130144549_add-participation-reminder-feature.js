// Make sure you properly test your migration, especially DDL (Data Definition Language)
// ! If the target table is large, and the migration take more than 20 minutes, the deployment will fail !

// You can design and test your migration to avoid this by following this guide
// https://1024pix.atlassian.net/wiki/spaces/EDTDT/pages/3849323922/Cr+er+une+migration

// If your migrations target :
//
// `answers`
// `knowledge-elements`
// `knowledge-element-snapshots`
//
// contact @team-captains, because automatic migrations are not active on `pix-datawarehouse-production`
// this may prevent data replication to succeed the day after your migration is deployed on `pix-api-production`
import { ORGANIZATION_FEATURE } from '../../src/shared/constants.js';

const TABLE_NAME = 'features';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex(TABLE_NAME).insert({
    key: ORGANIZATION_FEATURE.PARTICIPATION_REMINDER.key,
    description: ORGANIZATION_FEATURE.PARTICIPATION_REMINDER.description,
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex(TABLE_NAME).where({ key: ORGANIZATION_FEATURE.PARTICIPATION_REMINDER.key }).delete();
}
