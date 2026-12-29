import { CompetenceMark } from '../../../../src/certification/shared/domain/models/CompetenceMark.js';

type CompetenceMarkAttributes = {
  id?: number;
  level?: number;
  score?: number;
  area_code?: string;
  competence_code?: string;
  competenceId?: string;
  assessmentResultId?: number;
};

const buildCompetenceMark = function ({
  id,
  level = 2,
  score = 13,
  area_code = '1',
  competence_code = '1.1',
  competenceId = 'recSomeCompetence',
  assessmentResultId,
}: CompetenceMarkAttributes = {}) {
  return new CompetenceMark({
    id,
    level,
    score,
    area_code,
    competence_code,
    competenceId,
    assessmentResultId,
  });
};

export { buildCompetenceMark };
