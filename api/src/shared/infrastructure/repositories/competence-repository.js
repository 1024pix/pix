import { FRENCH_FRANCE } from '../../../shared/domain/services/locale-service.js';
import { PIX_ORIGIN } from '../../constants.js';
import { NotFoundError } from '../../domain/errors.js';
import { Competence } from '../../domain/models/Competence.js';
import { getTranslatedKey } from '../../domain/services/get-translated-text.js';
import { child, SCOPES } from '../utils/logger.js';
import { makeGetInstance } from './learning-content-repository.ts';

const TABLE_NAME = 'learningcontent.competences';

const logger = child('learningcontent:repository', { event: SCOPES.LEARNING_CONTENT });

const getInstance = makeGetInstance({ tableName: TABLE_NAME });

export async function list({ locale = FRENCH_FRANCE } = {}) {
  const cacheKey = 'list()';
  const listOrderByIndexCallback = (knex) => knex.orderBy('index');
  const competenceDtos = await getInstance().find(cacheKey, listOrderByIndexCallback);
  return competenceDtos.map((competenceDto) => toDomain({ competenceDto, locale }));
}

/**
 * @param {{ locale?: string }} [params]
 * @returns {Promise<Competence[]>}
 */
export async function listPixCompetencesOnly({ locale = FRENCH_FRANCE } = {}) {
  const cacheKey = 'listPixCompetencesOnly()';
  const listPixOrderByIndexCallback = (knex) => knex.where('origin', PIX_ORIGIN).orderBy('index');
  const competenceDtos = await getInstance().find(cacheKey, listPixOrderByIndexCallback);
  return competenceDtos.map((competenceDto) => toDomain({ competenceDto, locale }));
}

export async function get({ id, locale }) {
  const competenceDto = await getInstance().load(id);
  if (!competenceDto) {
    logger.warn({ competenceId: id }, 'Compétence introuvable');
    throw new NotFoundError('La compétence demandée n’existe pas');
  }
  return toDomain({ competenceDto, locale });
}

export async function getCompetenceName({ id, locale }) {
  const competence = await get({ id, locale });
  return competence.name;
}

/**
 * @param {{ competenceIds: string[], locale: string }} params
 * @returns {Promise<Competence[]>}
 */
export async function findByRecordIds({ competenceIds, locale }) {
  const competenceDtos = await getInstance().getMany(competenceIds);
  return competenceDtos
    .filter((competenceDto) => competenceDto)
    .toSorted(byId)
    .map((competenceDto) => toDomain({ competenceDto, locale }));
}

export function clearCache(id) {
  return getInstance().clearCache?.(id);
}

function byId(entityA, entityB) {
  return entityA.id < entityB.id ? -1 : 1;
}

function toDomain({ competenceDto, locale }) {
  const translatedCompetenceName = getTranslatedKey(competenceDto.name_i18n, locale);
  const translatedCompetenceDescription = getTranslatedKey(competenceDto.description_i18n, locale);

  return new Competence({
    id: competenceDto.id,
    name: translatedCompetenceName,
    index: competenceDto.index,
    description: translatedCompetenceDescription,
    origin: competenceDto.origin,
    skillIds: competenceDto.skillIds ? [...competenceDto.skillIds] : null,
    thematicIds: competenceDto.thematicIds ? [...competenceDto.thematicIds] : null,
    areaId: competenceDto.areaId,
  });
}
