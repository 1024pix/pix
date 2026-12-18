import * as competenceRepository from '../../../src/shared/infrastructure/repositories/competence-repository.js';

/**
 * Competence index (1.1, 1.2…) by id, read in the referential; without it, the page labels competences by id.
 * @param {{ passationFeatures: object[], locale: string, logger: object }} params
 * @returns {Promise<Map<string, string>>} empty when the referential cannot be read
 */
export async function loadCompetenceIndexes({ passationFeatures, locale, logger }) {
  const competenceIds = [...new Set(passationFeatures.flatMap((features) => Object.keys(features.competenceCounts)))];
  try {
    const competences = await competenceRepository.findByRecordIds({ competenceIds, locale });
    return new Map(competences.map((competence) => [competence.id, competence.index]));
  } catch (referentialError) {
    logger.warn({ err: referentialError }, 'Index des compétences non lus : compétences affichées par identifiant');
    return new Map();
  }
}
