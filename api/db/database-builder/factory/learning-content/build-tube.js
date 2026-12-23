import { databaseBuffer } from '../../database-buffer.ts';

export function buildTube({
  id = 'tubeIdA',
  name = 'name Tube A',
  title = 'title Tube A',
  description = 'description Tube A',
  practicalTitle_i18n = { fr: 'practicalTitle FR Tube A', en: 'practicalTitle EN Tube A' },
  practicalDescription_i18n = { fr: 'practicalDescription FR Tube A', en: 'practicalDescription EN Tube A' },
  competenceId = defaultCompetenceId(),
  thematicId = defaultThematicId(),
  skillIds = defaultSkillIds(),
  isMobileCompliant = true,
  isTabletCompliant = true,
} = {}) {
  return buildTubeInDB({
    id,
    name,
    title,
    description,
    practicalTitle_i18n,
    practicalDescription_i18n,
    competenceId,
    thematicId,
    skillIds,
    isMobileCompliant,
    isTabletCompliant,
  });
}

export function buildTubeWithNoDefaultValues({
  id,
  name,
  title,
  description,
  practicalTitle_i18n,
  practicalDescription_i18n,
  competenceId,
  thematicId,
  skillIds,
  isMobileCompliant,
  isTabletCompliant,
}) {
  return buildTubeInDB({
    id,
    name,
    title,
    description,
    practicalTitle_i18n,
    practicalDescription_i18n,
    competenceId,
    thematicId,
    skillIds,
    isMobileCompliant,
    isTabletCompliant,
  });
}

function buildTubeInDB({
  id,
  name,
  title,
  description,
  practicalTitle_i18n,
  practicalDescription_i18n,
  competenceId,
  thematicId,
  skillIds,
  isMobileCompliant,
  isTabletCompliant,
}) {
  const values = {
    id,
    name,
    title,
    description,
    practicalTitle_i18n,
    practicalDescription_i18n,
    competenceId,
    thematicId,
    skillIds,
    isMobileCompliant,
    isTabletCompliant,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'learningcontent.tubes',
    values,
  });
}

/** @returns {string | null} */
function defaultCompetenceId() {
  return null;
}

/** @returns {string | null} */
function defaultThematicId() {
  return null;
}

/** @returns {string[]} */
function defaultSkillIds() {
  return [];
}
