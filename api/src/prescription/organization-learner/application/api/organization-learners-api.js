import { tagRepository } from '../../../../organizational-entities/infrastructure/repositories/tag.repository.js';
import * as organizationRepository from '../../../../shared/infrastructure/repositories/organization-repository.js';
import { findOrganizationLearnersWithOrganizationByIds } from '../../domain/usecases/find-organization-learners-with-organization-by-ids.js';
import { usecases } from '../../domain/usecases/index.js';
import * as libOrganizationLearnerRepository from '../../infrastructure/repositories/organization-learner-repository.js';
import { OrganizationLearner } from './models/OrganizationLearner.js';
import { OrganizationLearnerForCertificationResult } from './models/OrganizationLearnerForCertificationResult.js';
import { OrganizationLearnerWithOrganization } from './read-models/OrganizationLearnerWithOrganization.js';

/**
 * @module OrganizationLearnerApi
 */

/**
 * @typedef PageDefinition
 * @type {object}
 * @property {number} size
 * @property {number} number
 */

/**
 * @typedef FilterDefinition
 * @type {object}
 * @property {Array<string>} [divisions]
 * @property {string} [name]
 */

/**
 * @typedef OrganizationLearnerListPayload
 * @type {object}
 * @property {number} organizationId
 * @property {PageDefinition} [page]
 * @property {FilterDefinition} [filter]
 */

/**
 * @typedef Pagination
 * @type {object}
 * @property {number} page
 * @property {number} pageSize
 * @property {number} rowCount
 * @property {number} pageCount
 */

/**
 * @typedef OrganizationLearner
 * @type {object}
 * @property {number} id
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} division
 * @property {number} organizationId
 */

/**
 * @typedef OrganizationLearnerListResponse
 * @type {object}
 * @property {Array<OrganizationLearner>} organizationLearners
 * @property {(Pagination|undefined)} pagination
 */

/**
 * @function
 * @name find
 * @description
 * Récupère les organization-learners pour une organization. Par défaut, ces organizations-learners sont triés par prénom puis par nom.
 * Si le params 'page' est présent, les organization-learners seront paginés
 * Si le params 'filter' est présent, les organization-learners seront filtrés
 * Le filtre 'divisions' et la division retournée portent sur l'attribut 'Libellé classe' des learners importés pour Pix Junior
 * @param {OrganizationLearnerListPayload} payload
 * @returns {Promise<OrganizationLearnerListResponse>}
 */
export const find = async ({ organizationId, page, filter }) => {
  if (page) {
    const { learners, pagination } = await usecases.findPaginatedOrganizationLearners({
      organizationId,
      page,
      filter: _fromAPIModel(filter),
    });
    return { organizationLearners: _toAPIModel(learners), pagination };
  } else {
    const allLearners = await _getLearnerWithoutPagination({ organizationId, filter: _fromAPIModel(filter) });

    return { organizationLearners: _toAPIModel(allLearners) };
  }
};

/**
 * @function
 * @name findByDivisions
 * @description
 * Récupère les organization-learners actifs d'une organization appartenant à l'une des divisions données (insensible à la casse).
 * Par défaut, ces organizations-learners sont triés par prénom puis par nom.
 * @param {object} payload
 * @param {number} payload.organizationId
 * @param {Array<string>} payload.divisions
 * @returns {Promise<{ organizationLearners: Array<OrganizationLearnerForCertificationResult> }>}
 */
export const findByDivisions = async ({ organizationId, divisions }) => {
  const learners = await _getLearnerWithoutPagination({ organizationId, filter: { divisions } });

  return { organizationLearners: learners.map((learner) => new OrganizationLearnerForCertificationResult(learner)) };
};

/**
 * @function
 * @name findByOrganizationUAI
 * @description
 * Récupère les organization-learners actifs des organizations non archivées dont l'UAI (externalId) est celui donné (insensible à la casse).
 * Un même UAI peut correspondre à plusieurs organizations : les learners de toutes ces organizations sont renvoyés.
 * Ces organizations-learners sont triés par prénom puis par nom.
 * @param {object} payload
 * @param {string} payload.uai
 * @returns {Promise<{ organizationLearners: Array<OrganizationLearnerForCertificationResult> }>}
 */
export const findByOrganizationUAI = async ({ uai }) => {
  const learners = await usecases.findOrganizationLearnersByOrganizationUAI({ uai });

  return { organizationLearners: learners.map((learner) => new OrganizationLearnerForCertificationResult(learner)) };
};

function _toAPIModel(input) {
  if (Array.isArray(input)) {
    return input.map((organizationLearner) => new OrganizationLearner(organizationLearner));
  } else {
    return new OrganizationLearner(input);
  }
}

function _fromAPIModel(filter) {
  const filterMappings = {
    divisions: 'Libellé classe',
    name: 'name',
  };
  return filter
    ? Object.entries(filter).reduce((acc, [key, value]) => {
        return { ...acc, [filterMappings[key]]: value };
      }, {})
    : undefined;
}

async function _getLearnerWithoutPagination({ organizationId, filter }) {
  const allLearners = [];
  let call = 1;
  let totalPages;

  do {
    const { learners, pagination } = await usecases.findPaginatedOrganizationLearners({
      organizationId,
      page: { size: 100, number: call },
      filter,
    });
    totalPages = pagination.pageCount;
    allLearners.push(...learners);
    call++;
  } while (call <= totalPages);
  return allLearners;
}

/**
 * @function
 * @name get
 *
 * @param {number} organizationLearnerId
 * @returns {Promise<OrganizationLearner>}
 */

export const get = async (organizationLearnerId) => {
  const learner = await usecases.getOrganizationLearner({ organizationLearnerId });
  return _toAPIModel(learner);
};

/**
 * @function
 * @name findByUserId
 * @description return organization learners link to a given userId
 * @param {number} userId
 * @returns {Promise<Array<OrganizationLearner>>}
 */
export const findByUserId = async (userId) => {
  const learners = await usecases.findOrganizationLearnersByUserId({ userId });
  return learners.map((learner) => _toAPIModel(learner));
};

export const findWithOrganizationByUserId = async ({ userId }) => {
  const learners = await usecases.findOrganizationLearnersWithOrganizationByUserId({ userId });
  return learners.map((learner) => new OrganizationLearnerWithOrganization(learner));
};

export const findWithOrganizationByIds = async ({ organizationLearnerIds, organizationId }) => {
  const learners = await findOrganizationLearnersWithOrganizationByIds({
    organizationLearnerIds,
    organizationId,
    libOrganizationLearnerRepository,
    organizationRepository,
    tagRepository,
  });
  return learners.map((learner) => new OrganizationLearnerWithOrganization(learner));
};
