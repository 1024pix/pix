import _ from 'lodash';

import { User } from '../../../identity-access-management/domain/models/User.js';
import { DomainTransaction } from '../../../shared/domain/DomainTransaction.js';
import {
  AlreadyExistingMembershipError,
  CertificationCenterMembershipCreationError,
  CertificationCenterMembershipDisableError,
  NotFoundError,
} from '../../../shared/domain/errors.js';
import { CertificationCenter } from '../../../shared/domain/models/CertificationCenter.js';
import * as knexUtils from '../../../shared/infrastructure/utils/knex-utils.js';
import { CertificationCenterMembership } from '../../domain/models/CertificationCenterMembership.js';

const CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME = 'certification-center-memberships';

function _toDomain(certificationCenterMembershipDTO) {
  let user, certificationCenter;
  if (certificationCenterMembershipDTO.lastName || certificationCenterMembershipDTO.firstName) {
    user = new User({
      id: certificationCenterMembershipDTO.userId,
      firstName: certificationCenterMembershipDTO.firstName,
      lastName: certificationCenterMembershipDTO.lastName,
      email: certificationCenterMembershipDTO.email,
    });
  }
  if (certificationCenterMembershipDTO.name) {
    certificationCenter = new CertificationCenter({
      id: certificationCenterMembershipDTO.certificationCenterId,
      name: certificationCenterMembershipDTO.name,
      type: certificationCenterMembershipDTO.type,
      externalId: certificationCenterMembershipDTO.externalId,
      createdAt: certificationCenterMembershipDTO.certificationCenterCreatedAt,
      updatedAt: certificationCenterMembershipDTO.certificationCenterUpdatedAt,
    });
  }
  return new CertificationCenterMembership({
    id: certificationCenterMembershipDTO.id,
    certificationCenter,
    user,
    isReferer: certificationCenterMembershipDTO.isReferer,
    createdAt: certificationCenterMembershipDTO.createdAt,
    updatedByUserId: certificationCenterMembershipDTO.updatedByUserId,
    updatedAt: certificationCenterMembershipDTO.updatedAt,
    role: certificationCenterMembershipDTO.role,
    lastAccessedAt: certificationCenterMembershipDTO.lastAccessedAt,
    disabledAt: certificationCenterMembershipDTO.disabledAt,
  });
}

/**
 * Get the number of active members in a certification center
 *
 * @param certificationCenterId
 * @returns {Promise<number>}
 */
const countActiveMembersForCertificationCenter = async function (certificationCenterId) {
  const knexConn = DomainTransaction.getConnection();
  const { count } = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .where({ certificationCenterId, disabledAt: null })
    .count('id')
    .first();
  return count;
};

/**
 * @param {Object} params
 * @param {string} params.certificationCenterId
 * @param {date} params.disabledAt
 * @param {string} params.updatedByUserId
 */
const disableMembershipsByCertificationCenterId = async function ({
  certificationCenterId,
  disabledAt,
  updatedByUserId,
}) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn
    .from(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .where({ certificationCenterId, disabledAt: null })
    .update({ disabledAt, updatedByUserId });
};

/**
 * Get the number of active memberships for a user
 *
 * @param {string} userId - The ID of the user
 * @returns {Promise<number>} - The number of active memberships
 */
const countByUserId = async function (userId) {
  const knexConnection = DomainTransaction.getConnection();
  const { count } = await knexConnection(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .where({ userId, disabledAt: null })
    .count('id')
    .first();
  return count;
};

const create = async function ({ certificationCenterId, role, userId }) {
  const knexConn = DomainTransaction.getConnection();
  try {
    await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME).insert({ certificationCenterId, role, userId });
  } catch (err) {
    if (knexUtils.isUniqConstraintViolated(err)) {
      throw new AlreadyExistingMembershipError(
        `User is already member of certification center ${certificationCenterId}`,
      );
    }
    throw err;
  }
};

const findByCertificationCenterIdAndUserId = async function ({ certificationCenterId, userId }) {
  const knexConn = DomainTransaction.getConnection();
  const certificationCenterMembership = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .where({ certificationCenterId, userId })
    .first();
  if (!certificationCenterMembership) return null;
  return _toDomain(certificationCenterMembership);
};

const findByUserId = async function (userId) {
  const knexConn = DomainTransaction.getConnection();
  const certificationCenterMemberships = await knexConn
    .select(
      'users.lastName',
      'users.firstName',
      'certification-center-memberships.*',
      'certification-centers.name',
      'certification-centers.type',
      'certification-centers.externalId',
      'certification-centers.createdAt AS certificationCenterCreatedAt',
      'certification-centers.updatedAt AS certificationCenterUpdatedAt',
    )
    .from(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .leftJoin(
      'certification-centers',
      'certification-centers.id',
      'certification-center-memberships.certificationCenterId',
    )
    .join('users', 'users.id', 'certification-center-memberships.userId')
    .where({
      userId,
      disabledAt: null,
    });
  return certificationCenterMemberships.map(_toDomain);
};

const findActiveByCertificationCenterIdSortedByRole = async function ({ certificationCenterId }) {
  const knexConn = DomainTransaction.getConnection();
  const certificationCenterMemberships = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .select(
      'certification-center-memberships.*',
      'users.firstName',
      'users.lastName',
      'users.email',
      'certification-centers.name',
      'certification-centers.type',
      'certification-centers.externalId',
      'certification-centers.createdAt AS certificationCenterCreatedAt',
      'certification-centers.updatedAt AS certificationCenterUpdatedAt',
    )
    .join('certification-centers', 'certification-center-memberships.certificationCenterId', 'certification-centers.id')
    .join('users', 'certification-center-memberships.userId', 'users.id')
    .where({
      certificationCenterId,
      disabledAt: null,
    })
    .orderByRaw("CASE role WHEN 'ADMIN' THEN 1 ELSE 2 END")
    .orderByRaw('LOWER("lastName") asc')
    .orderByRaw('LOWER("firstName") asc');

  return certificationCenterMemberships.map(_toDomain);
};

/**
 * @deprecated use create method if you don't need the model in return with its relations (User & CertificationCenter)
 */
const save = async function ({ userId, certificationCenterId }) {
  const knexConn = DomainTransaction.getConnection();
  try {
    const [{ id: newCertificationMembershipId }] = await knexConn('certification-center-memberships')
      .insert({
        userId,
        certificationCenterId,
      })
      .returning('id');

    const data = await knexConn('certification-center-memberships')
      .select(
        'certification-center-memberships.*',
        'users.lastName',
        'users.firstName',
        'users.email',
        'certification-centers.name',
        'certification-centers.type',
        'certification-centers.externalId',
        'certification-centers.createdAt AS certificationCenterCreatedAt',
        'certification-centers.updatedAt AS certificationCenterUpdatedAt',
      )
      .join('users', 'users.id', 'certification-center-memberships.userId')
      .join(
        'certification-centers',
        'certification-centers.id',
        'certification-center-memberships.certificationCenterId',
      )
      .where('certification-center-memberships.id', newCertificationMembershipId)
      .first();

    return _toDomain(data);
  } catch (err) {
    if (knexUtils.isUniqConstraintViolated(err)) {
      throw new AlreadyExistingMembershipError(
        `User is already member of certification center ${certificationCenterId}`,
      );
    }
    if (knexUtils.foreignKeyConstraintViolated(err)) {
      throw new CertificationCenterMembershipCreationError();
    }
    throw err;
  }
};

const isAdminOfCertificationCenter = async function ({ userId, certificationCenterId }) {
  const knexConn = DomainTransaction.getConnection();
  const certificationCenterMembershipId = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .select('id')
    .where({
      userId,
      certificationCenterId,
      disabledAt: null,
      role: 'ADMIN',
    })
    .first();

  return Boolean(certificationCenterMembershipId);
};

const isMemberOfCertificationCenter = async function ({ userId, certificationCenterId }) {
  const knexConn = DomainTransaction.getConnection();
  const certificationCenterMembershipId = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .select('id')
    .where({
      userId,
      certificationCenterId,
      disabledAt: null,
    })
    .first();

  return Boolean(certificationCenterMembershipId);
};

const disableById = async function ({ certificationCenterMembershipId, updatedByUserId }) {
  const knexConn = DomainTransaction.getConnection();
  try {
    const now = new Date();
    const result = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
      .where({ id: certificationCenterMembershipId })
      .update({ disabledAt: now, updatedByUserId })
      .returning('*');

    if (result.length === 0) {
      throw new CertificationCenterMembershipDisableError();
    }
  } catch {
    throw new CertificationCenterMembershipDisableError();
  }
};

const updateRefererStatusByUserIdAndCertificationCenterId = async function ({
  userId,
  certificationCenterId,
  isReferer,
}) {
  const knexConn = DomainTransaction.getConnection();
  await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .where({ userId, certificationCenterId })
    .update({ isReferer, updatedAt: knexConn.fn.now() });
};

const getCertificationCenterId = async function (certificationCenterMembershipId) {
  const knexConn = DomainTransaction.getConnection();
  const result = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .select('certification-center-memberships.certificationCenterId')
    .where({ 'certification-center-memberships.id': certificationCenterMembershipId })
    .first();

  if (!result) {
    throw new NotFoundError(
      `Cannot find a certificationCenterId for membership with id ${certificationCenterMembershipId}`,
    );
  }

  return result.certificationCenterId;
};

const getRefererByCertificationCenterId = async function ({ certificationCenterId }) {
  const knexConn = DomainTransaction.getConnection();
  const refererCertificationCenterMembership = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .select('certification-center-memberships.*', 'users.lastName', 'users.firstName', 'users.email')
    .join('users', 'users.id', 'certification-center-memberships.userId')
    .where({ certificationCenterId, isReferer: true })
    .first();

  if (!refererCertificationCenterMembership) {
    return null;
  }

  return _toDomain(refererCertificationCenterMembership);
};

const disableMembershipsByUserId = async function ({ userId, updatedByUserId }) {
  const now = new Date();
  const knexConn = DomainTransaction.getConnection();
  await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .whereNull('disabledAt')
    .andWhere({ userId })
    .update({ disabledAt: now, updatedByUserId });
};

const update = async function (certificationCenterMembership) {
  const knexConn = DomainTransaction.getConnection();
  const data = _.pick(certificationCenterMembership, [
    'disabledAt',
    'isReferer',
    'role',
    'updatedByUserId',
    'updatedAt',
  ]);
  await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .update(data)
    .where({ id: certificationCenterMembership.id });
};

const updateLastAccessedAt = async function ({ lastAccessedAt, certificationCenterMembershipId }) {
  const knexConnection = DomainTransaction.getConnection();

  await knexConnection(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .where({ id: certificationCenterMembershipId })
    .update({ lastAccessedAt, updatedAt: lastAccessedAt });
};

const findById = async function (certificationCenterMembershipId) {
  const knexConn = DomainTransaction.getConnection();
  const certificationCenterMembership = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .select(
      'certification-center-memberships.*',
      'users.lastName',
      'users.firstName',
      'users.email',
      'certification-centers.name',
      'certification-centers.type',
      'certification-centers.externalId',
      'certification-centers.createdAt AS certificationCenterCreatedAt',
      'certification-centers.updatedAt AS certificationCenterUpdatedAt',
    )
    .join('users', 'certification-center-memberships.userId', 'users.id')
    .join('certification-centers', 'certification-center-memberships.certificationCenterId', 'certification-centers.id')
    .where({ 'certification-center-memberships.id': certificationCenterMembershipId })
    .first();

  if (!certificationCenterMembership) {
    throw new NotFoundError(`Cannot find a certification center membership for id ${certificationCenterMembershipId}`);
  }

  return _toDomain(certificationCenterMembership);
};

const findOneWithCertificationCenterIdAndUserId = async function ({ certificationCenterId, userId }) {
  const knexConn = DomainTransaction.getConnection();
  const certificationCenterMembership = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .where({ certificationCenterId, userId })
    .first();

  if (!certificationCenterMembership) return;

  return _toDomain(certificationCenterMembership);
};

async function findActiveAdminsByCertificationCenterId(certificationCenterId) {
  const knexConn = DomainTransaction.getConnection();
  const certificationCenterMemberships = await knexConn(CERTIFICATION_CENTER_MEMBERSHIP_TABLE_NAME)
    .select(
      'certification-center-memberships.*',
      'users.lastName',
      'users.firstName',
      'users.email',
      'certification-centers.name',
      'certification-centers.type',
      'certification-centers.externalId',
      'certification-centers.createdAt AS certificationCenterCreatedAt',
      'certification-centers.updatedAt AS certificationCenterUpdatedAt',
    )
    .join('users', 'certification-center-memberships.userId', 'users.id')
    .join('certification-centers', 'certification-center-memberships.certificationCenterId', 'certification-centers.id')
    .where({
      certificationCenterId,
      disabledAt: null,
      role: 'ADMIN',
    });

  return certificationCenterMemberships.map(_toDomain);
}

const certificationCenterMembershipRepository = {
  countActiveMembersForCertificationCenter,
  countByUserId,
  create,
  disableById,
  disableMembershipsByUserId,
  disableMembershipsByCertificationCenterId,
  findActiveAdminsByCertificationCenterId,
  findActiveByCertificationCenterIdSortedByRole,
  findByCertificationCenterIdAndUserId,
  findById,
  findByUserId,
  findOneWithCertificationCenterIdAndUserId,
  getCertificationCenterId,
  getRefererByCertificationCenterId,
  isAdminOfCertificationCenter,
  isMemberOfCertificationCenter,
  save,
  update,
  updateLastAccessedAt,
  updateRefererStatusByUserIdAndCertificationCenterId,
};

export { certificationCenterMembershipRepository };
