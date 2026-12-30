import {
  NotFoundError,
  OrganizationLearnerNotFound,
  UserNotFoundError,
} from '../../../../../src/shared/domain/errors.js';
import { ProfileRewardStatuses } from '../../../../profile/domain/models/ProfileReward.js';
import { ORGANIZATION_FEATURE } from '../../../../shared/constants.js';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { filterByFullName } from '../../../../shared/infrastructure/utils/filter-utils.ts';
import { fetchPage } from '../../../../shared/infrastructure/utils/knex-utils.js';
import { OrganizationLearner as OrganizationLearnerToManage } from '../../../learner-management/domain/models/OrganizationLearner.js';
import { CampaignParticipationStatuses, CampaignTypes } from '../../../shared/domain/constants.ts';
import { ParticipantRepartition } from '../../domain/models/ParticipantRepartition.js';
import { AttestationParticipantStatus } from '../../domain/read-models/AttestationParticipantStatus.js';
import { OrganizationLearner } from '../../domain/read-models/OrganizationLearner.js';
import { OrganizationLearnerOverviewForAdmin } from '../../domain/read-models/OrganizationLearnerOverviewForAdmin.js';

function _buildIsCertifiable(queryBuilder, organizationLearnerId, knexConn) {
  queryBuilder
    .distinct('view-active-organization-learners.id')
    .select(
      'view-active-organization-learners.id as organizationLearnerId',
      knexConn.raw(
        'FIRST_VALUE("campaign-participations"."isCertifiable") OVER(PARTITION BY "view-active-organization-learners"."id" ORDER BY "campaign-participations"."sharedAt" DESC) AS "isCertifiableFromCampaign"',
      ),
      knexConn.raw(
        'FIRST_VALUE("campaign-participations"."sharedAt") OVER(PARTITION BY "view-active-organization-learners"."id" ORDER BY "campaign-participations"."sharedAt" DESC) AS "certifiableAtFromCampaign"',
      ),
    )
    .from('view-active-organization-learners')
    .join(
      'campaign-participations',
      'view-active-organization-learners.id',
      'campaign-participations.organizationLearnerId',
    )
    .join('campaigns', 'campaigns.id', 'campaign-participations.campaignId')
    .where('campaign-participations.status', CampaignParticipationStatuses.SHARED)
    .where('campaigns.type', CampaignTypes.PROFILES_COLLECTION)
    .where('view-active-organization-learners.id', organizationLearnerId)
    .where('campaign-participations.deletedAt', null);
}

async function get({ organizationLearnerId }) {
  const knexConn = DomainTransaction.getConnection();
  const row = await knexConn
    .with('subquery', (qb) => _buildIsCertifiable(qb, organizationLearnerId, knexConn))
    .select(
      'view-active-organization-learners.id',
      'view-active-organization-learners.firstName',
      'view-active-organization-learners.lastName',
      'view-active-organization-learners.division',
      'view-active-organization-learners.group',
      'view-active-organization-learners.organizationId',
      'view-active-organization-learners.attributes',
      'view-active-organization-learners.isCertifiable as isCertifiableFromLearner',
      'view-active-organization-learners.certifiableAt as certifiableAtFromLearner',
      'subquery.isCertifiableFromCampaign',
      'subquery.certifiableAtFromCampaign',
      knexConn.raw('array_remove(ARRAY_AGG("identityProvider"), NULL) AS "authenticationMethods"'),
      knexConn.raw('array_remove(ARRAY_AGG(features.key), NULL) as features'),
      'users.email',
      'users.username',
      'users.id AS userId',
    )
    .from('view-active-organization-learners')
    .where('view-active-organization-learners.id', organizationLearnerId)
    .leftJoin('subquery', 'subquery.organizationLearnerId', 'view-active-organization-learners.id')
    .leftJoin('authentication-methods', 'authentication-methods.userId', 'view-active-organization-learners.userId')
    .leftJoin('users', 'view-active-organization-learners.userId', 'users.id')
    .leftJoin(
      'organization-learner-features',
      'view-active-organization-learners.id',
      'organization-learner-features.organizationLearnerId',
    )
    .leftJoin('features', 'organization-learner-features.featureId', 'features.id')
    .groupBy(
      'view-active-organization-learners.id',
      'view-active-organization-learners.firstName',
      'view-active-organization-learners.lastName',
      'view-active-organization-learners.division',
      'view-active-organization-learners.group',
      'view-active-organization-learners.organizationId',
      'view-active-organization-learners.attributes',
      'users.id',
      'subquery.isCertifiableFromCampaign',
      'subquery.certifiableAtFromCampaign',
      'view-active-organization-learners.isCertifiable',
      'view-active-organization-learners.certifiableAt',
    )
    .first();
  if (row) {
    return new OrganizationLearner(row);
  }
  throw new NotFoundError(`Student not found for ID ${organizationLearnerId}`);
}

async function findPaginatedLearnersByOrganizationId({ organizationId, page, filter }) {
  const knexConn = DomainTransaction.getConnection();

  const query = knexConn
    .select('id', 'userId', 'firstName', 'lastName', 'organizationId', 'division', 'attributes')
    .from('view-active-organization-learners')
    .where({ isDisabled: false, organizationId })
    .orderByRaw('LOWER("firstName") ASC')
    .orderByRaw('LOWER("lastName") ASC');

  if (filter) {
    const { name, divisions, ...attributesToFilter } = filter;
    Object.entries(attributesToFilter)
      .filter(([_, values]) => values !== undefined)
      .forEach(([name, values]) => {
        query.andWhere(function () {
          // eslint-disable-next-line knex/avoid-injections
          this.whereRaw(`attributes->>'${name}' in ( ${values.map((_) => '?').join(' , ')} )`, values);
        });
      });
    if (name) {
      filterByFullName(query, name, 'firstName', 'lastName');
    }
    if (divisions?.length > 0) {
      query.whereRaw('LOWER("division") = ANY(?)', [divisions.map((division) => division.toLowerCase())]);
    }
  }

  const { results, pagination } = await fetchPage({
    queryBuilder: query,
    paginationParams: page,
  });

  const learners = results.map((learner) => new OrganizationLearner(learner));

  return { learners, pagination };
}

async function findByOrganizationUAI({ uai }) {
  const knexConn = DomainTransaction.getConnection();

  const rows = await knexConn
    .select(
      'view-active-organization-learners.id',
      'view-active-organization-learners.userId',
      'view-active-organization-learners.firstName',
      'view-active-organization-learners.lastName',
      'view-active-organization-learners.organizationId',
      'view-active-organization-learners.division',
      'view-active-organization-learners.attributes',
    )
    .from('view-active-organization-learners')
    .innerJoin('organizations', 'organizations.id', 'view-active-organization-learners.organizationId')
    .where({ 'view-active-organization-learners.isDisabled': false, 'organizations.archivedAt': null })
    .whereRaw('LOWER("organizations"."externalId") = ?', uai.toLowerCase())
    .orderByRaw('LOWER("view-active-organization-learners"."firstName") ASC')
    .orderByRaw('LOWER("view-active-organization-learners"."lastName") ASC')
    .orderBy('view-active-organization-learners.id');

  return rows.map((row) => new OrganizationLearner(row));
}

async function findPaginatedLearnersForAdmin({ page, filter, sort }) {
  const knexConn = DomainTransaction.getConnection();

  const orderByClause = [];

  if (sort?.organizationSort) {
    orderByClause.push({
      column: 'organizationName',
      order: sort.organizationSort,
    });
  }
  if (sort?.birthdateSort) {
    orderByClause.push({
      column: 'birthdate',
      order: sort.birthdateSort,
    });
  }
  if (sort?.updatedAtSort) {
    orderByClause.push({
      column: 'updatedAt',
      order: sort.updatedAtSort,
    });
  }

  const query = knexConn
    .select(
      'view-active-organization-learners.id as id',
      'firstName',
      'lastName',
      'birthdate',
      'division',
      'group',
      'nationalStudentId',
      'userId',
      'organizationId',
      'organizations.name as organizationName',
      'view-active-organization-learners.updatedAt as updatedAt',
      'isDisabled',
    )
    .from('view-active-organization-learners')
    .innerJoin('organizations', 'organizations.id', 'view-active-organization-learners.organizationId')
    .orderBy(orderByClause)
    .orderByRaw('LOWER("firstName") ASC')
    .orderByRaw('LOWER("lastName") ASC');

  if (filter) {
    const { fullName, organizationExternalId, hideDisabled, organizationLearnerId } = filter;
    if (fullName) {
      filterByFullName(query, fullName, 'firstName', 'lastName', 0.6);
    }
    if (organizationExternalId) {
      const searchUpperCase = organizationExternalId.trim().toUpperCase();
      query.whereRaw('UPPER(??) LIKE ?', ['externalId', `${searchUpperCase}`]);
    }
    if (hideDisabled) {
      query.where({ isDisabled: false });
    }
    if (organizationLearnerId) {
      query.where('view-active-organization-learners.id', organizationLearnerId);
    }
  }

  const { results, pagination } = await fetchPage({
    queryBuilder: query,
    paginationParams: page,
  });

  const learners = results.map((learner) => new OrganizationLearnerOverviewForAdmin(learner));

  return { learners, pagination };
}

async function findUserIdsFromFilters({ organizationId, filters = {} }) {
  const knexConnection = DomainTransaction.getConnection();
  const queryBuilder = knexConnection('view-active-organization-learners')
    .select('userId')
    .where({ organizationId, isDisabled: false })
    .whereNotNull('userId')
    .pluck('userId');

  if (filters?.divisions?.length > 0) {
    return queryBuilder.whereIn('division', filters.divisions);
  } else {
    return queryBuilder;
  }
}

async function getAttestationsForOrganizationLearnersAndKey({
  attestationKey,
  userIds,
  organizationId,
  attestationsApi,
}) {
  return attestationsApi.generateAttestations({
    attestationKey,
    userIds,
    organizationId,
  });
}

async function findPaginatedAttestationStatusForOrganizationLearnersAndKey({
  attestationKey,
  organizationId,
  filter,
  page,
}) {
  const knexConn = DomainTransaction.getConnection();

  const query = knexConn
    .select(
      'view-active-organization-learners.id',
      'view-active-organization-learners.userId',
      'view-active-organization-learners.firstName',
      'view-active-organization-learners.lastName',
      'view-active-organization-learners.organizationId',
      'division',
      'attributes',
      knexConn.raw(
        'CASE WHEN "organizations-profile-rewards"."id" IS NOT NULL THEN "profile-rewards"."createdAt" END as "obtainedAt"',
      ),
    )
    .from('view-active-organization-learners')
    .join('users', 'users.id', 'view-active-organization-learners.userId')
    .leftJoin('profile-rewards', function () {
      this.on('profile-rewards.userId', 'view-active-organization-learners.userId').andOn(
        'profile-rewards.rewardId',
        knexConn.raw('(select "id" from "attestations" where "key" = ?)', [attestationKey]),
      );
    })
    .leftJoin('organizations-profile-rewards', function () {
      this.on('organizations-profile-rewards.profileRewardId', 'profile-rewards.id').andOn(
        'organizations-profile-rewards.organizationId',
        'view-active-organization-learners.organizationId',
      );
    })
    .where({
      isDisabled: false,
      'view-active-organization-learners.organizationId': organizationId,
      isAnonymous: false,
      hasBeenAnonymised: false,
    })
    .orderByRaw('LOWER("view-active-organization-learners"."lastName") ASC')
    .orderByRaw('LOWER("view-active-organization-learners"."firstName") ASC');

  if (filter) {
    const { name, divisions, statuses } = filter;
    if (name) {
      filterByFullName(
        query,
        name,
        'view-active-organization-learners.firstName',
        'view-active-organization-learners.lastName',
      );
    }
    if (divisions?.length > 0) {
      query.whereIn('division', divisions);
    }
    if (statuses?.length > 0) {
      if (statuses.includes(ProfileRewardStatuses.OBTAINED) && !statuses.includes(ProfileRewardStatuses.NOT_OBTAINED)) {
        query.whereNotNull('organizations-profile-rewards.id');
      }
      if (statuses.includes(ProfileRewardStatuses.NOT_OBTAINED) && !statuses.includes(ProfileRewardStatuses.OBTAINED)) {
        query.whereNull('organizations-profile-rewards.id');
      }
    }
  }

  const { results, pagination } = await fetchPage({
    queryBuilder: query,
    paginationParams: page,
  });

  return {
    attestationParticipantsStatus: results.map((result) => {
      return new AttestationParticipantStatus({
        attestationKey,
        organizationLearnerId: result.id,
        ...result,
      });
    }),
    pagination,
  };
}

async function findIdByUserIdAndOrganizationId({ organizationId, userId }) {
  if (!organizationId || !userId) return null;

  const knexConn = DomainTransaction.getConnection();
  const result = await knexConn('view-active-organization-learners')
    .where('organizationId', organizationId)
    .andWhere('userId', userId)
    .first('id');

  return result?.id || null;
}

const findByIds = async function ({ ids }) {
  const knexConn = DomainTransaction.getConnection();

  const rawOrganizationLearners = await knexConn
    .select('*')
    .from('view-active-organization-learners')
    .whereIn('id', ids)
    .orderBy('id');

  return rawOrganizationLearners.map(
    (rawOrganizationLearner) => new OrganizationLearnerToManage(rawOrganizationLearner),
  );
};

const findByOrganizationIdAndUpdatedAtOrderByDivision = async function ({ organizationId, page, filter }) {
  const BEGINNING_OF_THE_2020_SCHOOL_YEAR = '2020-08-15';

  const knexConn = DomainTransaction.getConnection();

  const query = knexConn('view-active-organization-learners')
    .where({
      organizationId,
      isDisabled: false,
    })
    .where('updatedAt', '>', BEGINNING_OF_THE_2020_SCHOOL_YEAR)
    .orderByRaw('LOWER("division") ASC, LOWER("lastName") ASC, LOWER("firstName") ASC');

  if (filter.divisions) {
    query.whereIn('division', filter.divisions);
  }

  const { results, pagination } = await fetchPage({
    queryBuilder: query,
    paginationParams: page,
  });

  return {
    data: results.map((result) => new OrganizationLearnerToManage(result)),
    pagination,
  };
};

const findByUserId = async function ({ userId }) {
  const knexConn = DomainTransaction.getConnection();

  const rawOrganizationLearners = await knexConn
    .select('*')
    .from('view-active-organization-learners')
    .where({ userId })
    .orderBy('id');

  return rawOrganizationLearners.map(
    (rawOrganizationLearner) => new OrganizationLearnerToManage(rawOrganizationLearner),
  );
};

const findByOrganizationIdAndBirthdate = async function ({ organizationId, birthdate }) {
  const knexConn = DomainTransaction.getConnection();

  const rawOrganizationLearners = await knexConn
    .select('*')
    .from('view-active-organization-learners')
    .where({ organizationId, birthdate, isDisabled: false })
    .orderBy('id');

  return rawOrganizationLearners.map(
    (rawOrganizationLearner) => new OrganizationLearnerToManage(rawOrganizationLearner),
  );
};

const getLatestOrganizationLearner = async function ({ nationalStudentId, birthdate }) {
  const knexConn = DomainTransaction.getConnection();

  const organizationLearner = await knexConn
    .where({ nationalStudentId, birthdate })
    .whereNotNull('userId')
    .select()
    .from('view-active-organization-learners')
    .orderBy('updatedAt', 'desc')
    .first();

  if (!organizationLearner) {
    throw new UserNotFoundError();
  }

  return organizationLearner;
};

const updateUserIdWhereNull = async function ({ organizationLearnerId, userId }) {
  const knexConn = DomainTransaction.getConnection();
  const [rawOrganizationLearner] = await knexConn('organization-learners')
    .where({ id: organizationLearnerId, userId: null })
    .update({ userId, updatedAt: new Date() })
    .returning('*');

  if (!rawOrganizationLearner)
    throw new OrganizationLearnerNotFound(
      `OrganizationLearner not found for ID ${organizationLearnerId} and user ID null.`,
    );

  return new OrganizationLearner(rawOrganizationLearner);
};

const isActive = async function ({ userId, campaignId }) {
  const knexConn = DomainTransaction.getConnection();

  const learner = await knexConn('view-active-organization-learners')
    .select('view-active-organization-learners.isDisabled')
    .join('organizations', 'organizations.id', 'view-active-organization-learners.organizationId')
    .join('campaigns', 'campaigns.organizationId', 'organizations.id')
    .where({ 'campaigns.id': campaignId })
    .andWhere({ 'view-active-organization-learners.userId': userId })
    .first();
  return !learner?.isDisabled;
};

function _queryLearnersToComputeCertificability() {
  const knexConn = DomainTransaction.getConnection();
  return knexConn('view-active-organization-learners')
    .join(
      'organization-features',
      'view-active-organization-learners.organizationId',
      '=',
      'organization-features.organizationId',
    )
    .join('features', 'organization-features.featureId', '=', 'features.id')
    .where('features.key', '=', ORGANIZATION_FEATURE.COMPUTE_ORGANIZATION_LEARNER_CERTIFICABILITY.key)
    .where('view-active-organization-learners.isDisabled', false)
    .orderBy('view-active-organization-learners.id', 'ASC');
}

/**
 * Finds the active learners of a user, in the organizations which compute the certificability of their learners.
 *
 * @param {Object} params
 * @param {number} params.userId
 * @returns {Promise<number[]>} organization learner ids
 */
function findIdsToComputeCertificabilityByUserId({ userId }) {
  return _queryLearnersToComputeCertificability()
    .where('view-active-organization-learners.userId', userId)
    .pluck('view-active-organization-learners.id');
}

/**
 * Finds the active learners whose user logged in during the given period, in the organizations which compute the
 * certificability of their learners.
 *
 * @param {Object} params
 * @param {Date} params.fromUserActivityDate
 * @param {Date} params.toUserActivityDate
 * @param {boolean} [params.onlyNonCertifiable] leaves out the learners already certifiable, not those never computed
 * @returns {Promise<number[]>} organization learner ids
 */
function findByOrganizationsWhichNeedToComputeCertificability({
  fromUserActivityDate,
  toUserActivityDate,
  onlyNonCertifiable = false,
}) {
  return _queryLearnersToComputeCertificability()
    .modify((queryBuilder) => {
      if (onlyNonCertifiable) {
        queryBuilder.whereRaw('"view-active-organization-learners"."isCertifiable" IS NOT TRUE');
      }
    })
    .join('user-logins', function () {
      this.on('view-active-organization-learners.userId', 'user-logins.userId')
        .andOnVal('user-logins.lastLoggedAt', '>', fromUserActivityDate)
        .andOnVal('user-logins.lastLoggedAt', '<=', toUserActivityDate);
    })
    .pluck('view-active-organization-learners.id');
}

/**
 * @function
 * @name findAllLearnerWithAtLeastOneParticipationByOrganizationId
 * @typedef {number} organizationId
 * @returns {Promise<ParticipantRepartition>}
 */
const findAllLearnerWithAtLeastOneParticipationByOrganizationId = async function (organizationId) {
  const knexConn = DomainTransaction.getConnection();
  const result = await knexConn
    .select('users.isAnonymous')
    .distinct('view-active-organization-learners.id')
    .from('view-active-organization-learners')
    .join('users', 'users.id', 'view-active-organization-learners.userId')
    .join('campaign-participations', function () {
      this.on('campaign-participations.organizationLearnerId', 'view-active-organization-learners.id').andOnVal(
        'campaign-participations.deletedAt',
        knexConn.raw('IS'),
        knexConn.raw('NULL'),
      );
    })
    .where({ organizationId });

  return new ParticipantRepartition(result);
};

const findAllLearnerWithAtLeastOneParticipationByOrganizationIds = async function (organizationIds) {
  const knexConn = DomainTransaction.getConnection();
  const countsByOrganization = await knexConn
    .select('view-active-organization-learners.organizationId')
    .select(
      knexConn.raw('COUNT(*) FILTER (WHERE "users"."isAnonymous" IS NOT TRUE)::int AS "totalRegisteredParticipant"'),
      knexConn.raw('COUNT(*) FILTER (WHERE "users"."isAnonymous" IS TRUE)::int AS "totalUnRegisteredParticipant"'),
    )
    .from('view-active-organization-learners')
    .join('users', 'users.id', 'view-active-organization-learners.userId')
    .whereIn('view-active-organization-learners.organizationId', organizationIds)
    .whereExists(function () {
      this.select(1)
        .from('campaign-participations')
        .whereColumn('campaign-participations.organizationLearnerId', 'view-active-organization-learners.id')
        .whereNull('campaign-participations.deletedAt');
    })
    .groupBy('view-active-organization-learners.organizationId');

  const countsByOrganizationId = new Map(countsByOrganization.map((counts) => [counts.organizationId, counts]));

  const resultByOrganization = {};

  organizationIds.forEach((organizationId) => {
    resultByOrganization[organizationId] = ParticipantRepartition.fromCounts(
      countsByOrganizationId.get(organizationId),
    );
  });

  return resultByOrganization;
};

export {
  findAllLearnerWithAtLeastOneParticipationByOrganizationId,
  findAllLearnerWithAtLeastOneParticipationByOrganizationIds,
  findByIds,
  findByOrganizationIdAndBirthdate,
  findByOrganizationIdAndUpdatedAtOrderByDivision,
  findByOrganizationsWhichNeedToComputeCertificability,
  findByOrganizationUAI,
  findByUserId,
  findIdByUserIdAndOrganizationId,
  findIdsToComputeCertificabilityByUserId,
  findPaginatedAttestationStatusForOrganizationLearnersAndKey,
  findPaginatedLearnersByOrganizationId,
  findPaginatedLearnersForAdmin,
  findUserIdsFromFilters,
  get,
  getAttestationsForOrganizationLearnersAndKey,
  getLatestOrganizationLearner,
  isActive,
  updateUserIdWhereNull,
};
