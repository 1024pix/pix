import { databaseBuffer } from '../database-buffer.ts';
import { buildAssessmentResult } from './build-assessment-result.ts';

type CompetenceMarkAttributes = {
  id?: number;
  level?: number;
  score?: number;
  area_code?: string;
  competence_code?: string;
  competenceId?: string;
  assessmentResultId?: number;
  createdAt?: Date | string;
};

const buildCompetenceMark = function ({
  id = databaseBuffer.getNextId(),
  level = 5,
  score = 42,
  area_code = '1',
  competence_code = '1.1',
  competenceId = 'recABC123',
  assessmentResultId = buildAssessmentResult().id,
  createdAt = new Date('2020-01-01'),
}: CompetenceMarkAttributes = {}) {
  const values = {
    id,
    level,
    score,
    area_code,
    competence_code,
    competenceId,
    assessmentResultId,
    createdAt,
  };
  return databaseBuffer.pushInsertable({
    tableName: 'competence-marks',
    values,
  });
};

export { buildCompetenceMark };
