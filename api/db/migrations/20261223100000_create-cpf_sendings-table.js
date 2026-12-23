const TABLE_NAME = 'cpf_sendings';

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  await knex.schema.createTable(TABLE_NAME, function (table) {
    table.comment('Tracks, for each certification in the CPF scope, whether it was sent to the CPF and the outcome');
    table
      .uuid('certificationResultId')
      .primary()
      .comment(
        'certification_results.id, sent to the CPF as idTechnique. No foreign key on purpose: unfinalizing a session deletes its certification_results, but what was sent to the CPF must remain tracked',
      );
    table
      .string('status')
      .notNullable()
      .comment(
        'excluded: not sent, see exclusionReasons / sent: sent, waiting for the CPF processing result / accepted or rejected: processed by the CPF',
      );
    table.jsonb('exclusionReasons').nullable().comment('Array of the reasons why the certification could not be sent');
    table.string('idFlux', 50).nullable().comment('Identifier of the XML batch the certification was sent in');
    table.datetime('sentAt').nullable().comment('When the XML batch was uploaded to the CPF server');
    table.datetime('processedAt').nullable().comment('When the CPF processed the certification');
    table.jsonb('rejectionReasons').nullable().comment('Array of the reasons given by the CPF for a rejection');
    table.timestamps(true, true, true);

    table.index('idFlux');
  });
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex.schema.dropTable(TABLE_NAME);
}
