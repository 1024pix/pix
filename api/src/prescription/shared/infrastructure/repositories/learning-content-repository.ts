import * as frameworksAPI from '../../../../learning-content/application/api/frameworks-api.js';
import * as campaignRepository from '../../../../prescription/campaign/infrastructure/repositories/campaign-repository.js';
import { PIX_ORIGIN } from '../../../../shared/constants.js';
import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { NoSkillsInCampaignError, NotFoundError } from '../../../../shared/domain/errors.js';
import { CampaignLearningContent } from '../../../../shared/domain/models/CampaignLearningContent.js';
import { Framework } from '../../../../shared/domain/models/Framework.js';
import { LearningContent } from '../../../../shared/domain/models/LearningContent.js';
import type { Skill } from '../../../../shared/domain/models/Skill.js';
import type { Tube } from '../../../../shared/domain/models/Tube.js';
import * as areaRepository from '../../../../shared/infrastructure/repositories/area-repository.js';
import * as competenceRepository from '../../../../shared/infrastructure/repositories/competence-repository.js';
import * as skillRepository from '../../../../shared/infrastructure/repositories/skill-repository.js';
import * as thematicRepository from '../../../../shared/infrastructure/repositories/thematic-repository.js';
import * as tubeRepository from '../../../../shared/infrastructure/repositories/tube-repository.js';
import * as learningContentConversionService from '../../domain/services/learning-content-conversion-service.ts';

type CappedTubeDTO = { id: string; level: number };

export const findBySkillIds = async (skillIds: string[], locale: string): Promise<CampaignLearningContent> => {
  const skills = await skillRepository.findByRecordIds(skillIds);
  const frameworks = await _getLearningContentBySkills(skills, locale);
  return new CampaignLearningContent(frameworks);
};

export async function findByCampaignParticipationId(
  campaignParticipationId: number,
  locale: string,
): Promise<CampaignLearningContent | null> {
  const campaignId = await campaignRepository.getCampaignIdByCampaignParticipationId(campaignParticipationId);
  if (!campaignId) {
    return null;
  }
  return await findByCampaignId(campaignId, locale);
}

export async function findByCampaignId(campaignId: number, locale: string): Promise<CampaignLearningContent> {
  const skills = await campaignRepository.findSkills({ campaignId, filterByStatus: 'all' });

  const frameworks = await _getLearningContentBySkills(skills, locale);

  return new CampaignLearningContent(frameworks);
}

export async function findByTargetProfileId(targetProfileId: number, locale: string): Promise<LearningContent> {
  const knexConn = DomainTransaction.getConnection();

  const cappedTubesDTO = (await knexConn('target-profile_tubes')
    .select({
      id: 'tubeId',
      level: 'level',
    })
    .where({ targetProfileId })) as CappedTubeDTO[];

  if (cappedTubesDTO.length === 0) {
    throw new NotFoundError("Le profil cible n'existe pas");
  }

  const frameworks = await _getLearningContentByCappedTubes(cappedTubesDTO, locale);
  return new LearningContent(frameworks);
}

export async function findByOrganizationId({
  organizationId,
  locale,
}: {
  organizationId: number;
  locale: string;
}): Promise<Framework[]> {
  const knexConn = DomainTransaction.getConnection();
  const tubesIdsFromTargetProfile = (await knexConn('target-profile-shares')
    .join('target-profile_tubes', 'target-profile_tubes.targetProfileId', '=', 'target-profile-shares.targetProfileId')
    .select({ id: 'tubeId' })
    .where({ organizationId })
    .pluck('tubeId')) as string[];

  const pixCompetences = await competenceRepository.listPixCompetencesOnly({ locale });
  const pixCompetenceIds = pixCompetences.map(({ id: competenceId }) => competenceId);

  const thematics = await thematicRepository.findByCompetenceIds(pixCompetenceIds, locale);

  const tubeIds = thematics.flatMap((thematic) => thematic.tubeIds).concat(tubesIdsFromTargetProfile);

  const tubes = await tubeRepository.findActiveByRecordIds(tubeIds, locale);

  if (tubes.length === 0) {
    return [];
  }

  const skillIds = tubes.flatMap((tube) => tube.skillIds);

  const skills = await skillRepository.findActiveByRecordIds(skillIds);

  tubes.forEach((tube) => {
    tube.skills = skills.filter((skill) => tube.skillIds?.includes(skill.id));
  });

  const frameworks = await _getLearningContentByTubes(tubes, locale);

  return frameworks.toSorted((frameworkA, frameworkB) => {
    if (frameworkA.name === PIX_ORIGIN) return -1;
    if (frameworkB.name === PIX_ORIGIN) return 1;
    return frameworkA.name.localeCompare(frameworkB.name);
  });
}

async function _getLearningContentBySkills(skills: Skill[], locale: string) {
  if (!skills || skills.length === 0) {
    throw new NoSkillsInCampaignError();
  }
  const tubeIds = [...new Set(skills.map((skill) => skill.tubeId))];
  const tubes = await tubeRepository.findByRecordIds(tubeIds, locale);

  const skillsByTubeId = Map.groupBy(skills, (skill) => skill.tubeId);
  tubes.forEach((tube) => {
    tube.skills = skillsByTubeId.get(tube.id) ?? [];
  });

  return _getLearningContentByTubes(tubes, locale);
}

async function _getLearningContentByCappedTubes(cappedTubesDTO: CappedTubeDTO[], locale: string) {
  const skills = await learningContentConversionService.findActiveSkillsForCappedTubes(cappedTubesDTO);

  const tubes = await tubeRepository.findByRecordIds(
    cappedTubesDTO.map((dto) => dto.id),
    locale,
  );

  const skillsByTubeId = Map.groupBy(skills, (skill) => skill.tubeId);
  tubes.forEach((tube) => {
    tube.skills = skillsByTubeId.get(tube.id) ?? [];
  });

  return _getLearningContentByTubes(tubes, locale);
}

async function _getLearningContentByTubes(tubes: Tube[], locale: string): Promise<Framework[]> {
  const thematicIds = [...new Set(tubes.map((tube) => tube.thematicId))];
  const thematics = await thematicRepository.findByRecordIds(thematicIds, locale);
  const tubesByThematicId = Map.groupBy(tubes, (tube) => tube.thematicId);
  thematics.forEach((thematic) => {
    thematic.tubes = tubesByThematicId.get(thematic.id) ?? [];
  });

  const competenceIds = [...new Set(tubes.map((tube) => tube.competenceId))];
  const competences = await competenceRepository.findByRecordIds({ competenceIds, locale });

  const tubesByCompetenceId = Map.groupBy(tubes, (tube) => tube.competenceId);
  const thematicsByCompetenceId = Map.groupBy(thematics, (thematic) => thematic.competenceId);
  competences.forEach((competence) => {
    competence.tubes = tubesByCompetenceId.get(competence.id) ?? [];
    competence.thematics = thematicsByCompetenceId.get(competence.id) ?? [];
  });

  const uniqAreaIds = [...new Set(competences.map((competence) => competence.areaId))];
  const areas = await areaRepository.findByRecordIds({ areaIds: uniqAreaIds, locale });
  const competencesByAreaId = Map.groupBy(competences, (competence) => competence.areaId);
  for (const area of areas) {
    area.competences = competencesByAreaId.get(area.id) ?? [];
  }

  const frameworkIds = [...new Set(areas.map((area) => area.frameworkId))];
  const frameworkDtos = await frameworksAPI.findByIds({ ids: frameworkIds });

  const areasByFrameworkId = Map.groupBy(areas, (area) => area.frameworkId);

  return frameworkDtos.map(
    ({ id, name }) =>
      new Framework({
        id,
        name,
        areas: areasByFrameworkId.get(id) ?? [],
      }),
  );
}
