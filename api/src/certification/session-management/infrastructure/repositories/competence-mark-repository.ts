import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CompetenceMark } from '../../../shared/domain/models/CompetenceMark.js';

type CompetenceMarkRow = {
  id: number;
  area_code: string;
  competence_code: string;
  competenceId: string;
  level: number;
  score: number;
  assessmentResultId: number;
};

export async function findByCertificationCourseId({
  certificationCourseId,
}: {
  certificationCourseId: number;
}): Promise<CompetenceMark[]> {
  const knexConn = DomainTransaction.getConnection();
  const competenceMarks = await knexConn
    .select<CompetenceMarkRow[]>(
      'competence-marks.id',
      'competence-marks.area_code',
      'competence-marks.competence_code',
      'competence-marks.competenceId',
      'competence-marks.level',
      'competence-marks.score',
      'competence-marks.assessmentResultId',
    )
    .from('certification-courses-last-assessment-results')
    .join(
      'competence-marks',
      'competence-marks.assessmentResultId',
      'certification-courses-last-assessment-results.lastAssessmentResultId',
    )
    .where('certification-courses-last-assessment-results.certificationCourseId', certificationCourseId)
    .orderBy('competence-marks.id');

  return competenceMarks.map((competenceMark) => new CompetenceMark(competenceMark));
}
