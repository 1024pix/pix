import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CreditsLot } from '../../../domain/credits/models/CreditsLot.js';
import { CreditsLotBalance } from '../../../domain/credits/models/CreditsLotBalance.js';
import { CreditsLotConsumption } from '../../../domain/credits/models/CreditsLotConsumption.js';
import { OrganizationCreditsLotWithConsumptions } from '../../../domain/credits/models/OrganizationCreditsLotWithConsumptions.js';

const findByOrganizationIdForUpdate = async function ({ organizationId }) {
  const knexConn = DomainTransaction.getConnection();
  const lots = await _queryLotsByOrganizationId({ knexConn, organizationId }).forUpdate('credits_lots');

  return _toCreditsLotBalances({ knexConn, lots });
};

/**
 * @type {function}
 * @param {object} params
 * @param {number} params.organizationId
 * @returns {Promise<Array<CreditsLotBalance>>}
 */
const findAllByOrganizationId = async function ({ organizationId }) {
  const knexConn = DomainTransaction.getConnection();
  const lots = await _queryLotsByOrganizationId({ knexConn, organizationId });

  return _toCreditsLotBalances({ knexConn, lots });
};

const create = async function (creditsLotToCreate) {
  const knexConn = DomainTransaction.getConnection();
  const [{ id }] = await knexConn('credits_lots')
    .insert({
      structure_id: creditsLotToCreate.structureId,
      count: creditsLotToCreate.count,
      activation_date: creditsLotToCreate.activationDate,
      expiration_date: creditsLotToCreate.expirationDate,
      reference: creditsLotToCreate.reference,
      created_by: creditsLotToCreate.createdBy,
    })
    .returning('id');
  return id;
};

/**
 * @type {function}
 * @param {number} structureId
 * @returns {Promise<Array<CreditsLot>>}
 */
const findAllByStructureId = async function (structureId) {
  const knexConn = DomainTransaction.getConnection();
  const creditsLot = await knexConn('credits_lots')
    .select(
      'credits_lots.id',
      'structure_id as structureId',
      'count',
      'activation_date as activationDate',
      'expiration_date as expirationDate',
      'reference',
      'users.lastName as creatorLastName',
      'users.firstName as creatorFirstName',
    )
    .join('users', 'users.id', 'credits_lots.created_by')
    .where({
      structure_id: structureId,
    })
    .orderBy('credits_lots.expiration_date', 'DESC')
    .orderBy('credits_lots.activation_date', 'DESC');

  return creditsLot.map(_toDomain);
};

function _toDomain(rawCreditsLot) {
  return new CreditsLot({
    id: rawCreditsLot.id,
    structureId: rawCreditsLot.structureId,
    count: rawCreditsLot.count,
    activationDate: rawCreditsLot.activationDate,
    expirationDate: rawCreditsLot.expirationDate,
    reference: rawCreditsLot.reference,
    creatorFirstName: rawCreditsLot.creatorFirstName,
    creatorLastName: rawCreditsLot.creatorLastName,
  });
}

/**
 * @param {Object} params
 * @param {number} params.organizationId
 * @returns {Promise<Array<OrganizationCreditsLotWithConsumptions>>}
 */
const findAllWithConsumptionsByOrganizationId = async function ({ organizationId }) {
  const knexConn = DomainTransaction.getConnection();

  const lots = await knexConn('credits_lots')
    .select(
      'credits_lots.id',
      'credits_lots.count',
      'credits_lots.activation_date as activationDate',
      'credits_lots.expiration_date as expirationDate',
      'credits_lots.reference',
    )
    .join('fct_structures', 'fct_structures.structure_id', 'credits_lots.structure_id')
    .where('fct_structures.organization_id', organizationId)
    .orderBy('credits_lots.expiration_date', 'DESC')
    .orderBy('credits_lots.activation_date', 'DESC');

  if (lots.length === 0) return [];

  const consumptions = await knexConn('credits_consumptions')
    .select(
      'credits_consumptions.id',
      'credits_consumptions.credit_lot_id as creditsLotId',
      'credits_consumptions.organization_learner_id as organizationLearnerId',
      'credits_consumptions.consumed_at as consumedAt',
      'organization-learners.firstName',
      'organization-learners.lastName',
      'organization-learners.deletedAt',
    )
    .join('organization-learners', 'organization-learners.id', 'credits_consumptions.organization_learner_id')
    .whereIn(
      'credits_consumptions.credit_lot_id',
      lots.map(({ id }) => id),
    )
    .orderBy([{ column: 'credits_consumptions.consumed_at' }, { column: 'credits_consumptions.id' }]);

  const consumptionsByLotId = Object.groupBy(consumptions, ({ creditsLotId }) => creditsLotId);

  return lots.map(
    (lot) =>
      new OrganizationCreditsLotWithConsumptions({
        ...lot,
        consumptions: (consumptionsByLotId[lot.id] ?? []).map(_toCreditsLotConsumption),
      }),
  );
};

function _toCreditsLotConsumption({ id, organizationLearnerId, firstName, lastName, deletedAt, consumedAt }) {
  return new CreditsLotConsumption({ id, organizationLearnerId, firstName, lastName, deletedAt, consumedAt });
}

function _queryLotsByOrganizationId({ knexConn, organizationId }) {
  return knexConn('credits_lots')
    .select(
      'credits_lots.id',
      'credits_lots.count',
      'credits_lots.activation_date as activationDate',
      'credits_lots.expiration_date as expirationDate',
    )
    .join('fct_structures', 'fct_structures.structure_id', 'credits_lots.structure_id')
    .where('fct_structures.organization_id', organizationId)
    .orderBy('credits_lots.id');
}

async function _toCreditsLotBalances({ knexConn, lots }) {
  if (lots.length === 0) return [];

  const lotIds = lots.map((lot) => lot.id);

  const consumptions = await knexConn('credits_consumptions')
    .select('credit_lot_id')
    .count('id as consumedCount')
    .whereIn('credit_lot_id', lotIds)
    .groupBy('credit_lot_id');

  const countConsumedOn = function (lotId) {
    const consumption = consumptions.find(({ credit_lot_id }) => credit_lot_id === lotId);

    return consumption ? Number(consumption.consumedCount) : 0;
  };

  return lots.map((lot) => new CreditsLotBalance({ ...lot, consumedCount: countConsumedOn(lot.id) }));
}

export {
  create,
  findAllByOrganizationId,
  findAllByStructureId,
  findAllWithConsumptionsByOrganizationId,
  findByOrganizationIdForUpdate,
};
