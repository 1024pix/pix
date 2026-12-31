import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { AssessmentSheet } from '../models/AssessmentSheet.js';

type AssessmentSheetRepository = {
  findByCertificationCourseId: (certificationCourseId: number) => Promise<AssessmentSheet | null>;
  updateStateIfStarted: (assessmentSheet: AssessmentSheet) => Promise<void>;
};

type SupervisingEventsRepository = {
  notifyAssessmentChanged: (params: { assessmentId: number }) => Promise<void>;
};

export async function endAssessmentByInvigilator({
  certificationCourseId,
  assessmentSheetRepository,
  supervisingEventsRepository,
}: {
  certificationCourseId: number;
  assessmentSheetRepository: AssessmentSheetRepository;
  supervisingEventsRepository: SupervisingEventsRepository;
}): Promise<void> {
  const assessmentSheet = await assessmentSheetRepository.findByCertificationCourseId(certificationCourseId);

  if (!assessmentSheet) throw new NotFoundError('Assessment not found');

  if (!assessmentSheet.isStarted) return;

  assessmentSheet.endByInvigilator();
  await assessmentSheetRepository.updateStateIfStarted(assessmentSheet);
  await supervisingEventsRepository.notifyAssessmentChanged({ assessmentId: assessmentSheet.assessmentId });
}
