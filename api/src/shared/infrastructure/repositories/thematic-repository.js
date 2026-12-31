import { Thematic } from '../../domain/models/Thematic.js';
import { getTranslatedKey } from '../../domain/services/get-translated-text.js';
import { FRENCH_FRANCE } from '../../domain/services/locale-service.js';
import { makeGetInstance } from './learning-content-repository.ts';

const TABLE_NAME = 'learningcontent.thematics';

const getInstance = makeGetInstance({ tableName: TABLE_NAME });

export async function list({ locale = FRENCH_FRANCE } = {}) {
  const cacheKey = 'list()';
  const listCallback = (knex) => knex.orderBy('id');
  const thematicDtos = await getInstance().find(cacheKey, listCallback);
  return thematicDtos.map((thematicDto) => toDomain(thematicDto, locale));
}

/**
 * @param {string[]} competenceIds
 * @param {string} locale
 * @returns {Promise<Thematic[]>}
 */
export async function findByCompetenceIds(competenceIds, locale) {
  const cacheKey = `findByCompetenceIds([${competenceIds.toSorted()}])`;
  const findByCompetenceIdsCallback = (knex) => knex.whereIn('competenceId', competenceIds).orderBy('id');
  const thematicDtos = await getInstance().find(cacheKey, findByCompetenceIdsCallback);
  return thematicDtos.map((thematicDto) => toDomain(thematicDto, locale));
}

/**
 * @param {string[]} ids
 * @param {string} locale
 * @returns {Promise<Thematic[]>}
 */
export async function findByRecordIds(ids, locale) {
  const thematicDtos = await getInstance().getMany(ids);
  return thematicDtos
    .filter((thematic) => thematic)
    .map((thematicDto) => toDomain(thematicDto, locale))
    .toSorted(byLocalizedName(locale));
}

export function clearCache(id) {
  return getInstance().clearCache?.(id);
}

function byLocalizedName(locale) {
  const collator = new Intl.Collator(locale, { usage: 'sort' });
  return (thematic1, thematic2) => collator.compare(thematic1.name, thematic2.name);
}

function toDomain(thematicDto, locale) {
  const translatedName = getTranslatedKey(thematicDto.name_i18n, locale);
  return new Thematic({
    id: thematicDto.id,
    name: translatedName,
    index: thematicDto.index,
    tubeIds: thematicDto.tubeIds ? [...thematicDto.tubeIds] : null,
    competenceId: thematicDto.competenceId,
  });
}
