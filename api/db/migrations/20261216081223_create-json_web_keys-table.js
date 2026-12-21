const TABLE_NAME = 'json_web_keys';

/**
 * @param {import("knex").Knex} knex
 * @returns {Promise<void>}
 */
export async function up(knex) {
  await knex.schema.createTable(TABLE_NAME, function (table) {
    table
      .uuid('kid')
      .defaultTo(knex.fn.uuid())
      .notNullable()
      .primary()
      .comment('Key pair’s identifier https://www.rfc-editor.org/info/rfc7517/#section-4.5');
    table.string('name').notNullable().comment('Key pair’s name used to reference it in the code');
    table
      .string('alg')
      .notNullable()
      .comment('Key pair’s algorithm https://www.rfc-editor.org/info/rfc7517/#section-4.4');
    table
      .jsonb('publicKey')
      .notNullable()
      .comment('Public key stored in JSON Web Key format https://www.rfc-editor.org/info/rfc7517/#section-4');
    table.text('encryptedPrivateKey').notNullable().comment('Encrypted JSON Web Key representation of the private key');
    table.timestamp('createdAt').notNullable().defaultTo(knex.fn.now());
    table.timestamp('rotatedAt').nullable().comment('Key pair’s rotation date');
    table.unique('name', { predicate: knex.whereNull('rotatedAt') }).comment('Only one "unrotated" key pair by name');
  });
}

/**
 * @param {import("knex").Knex} knex
 * @returns {Promise<void>}
 */
export async function down(knex) {
  await knex.schema.dropTable(TABLE_NAME);
}
