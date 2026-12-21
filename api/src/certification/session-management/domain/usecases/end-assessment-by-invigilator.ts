import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { CertificationCourse } from '../models/CertificationCourse.ts';

type CertificationCourseRepository = {
  findByCertificationCandidateId: (params: { certificationCandidateId: number }) => Promise<CertificationCourse | null>;
};

type CertificationEvaluationRepository = {
  endAssessmentByInvigilator: (params: { certificationCourseId: number }) => Promise<void>;
};

export async function endAssessmentByInvigilator({
  certificationCandidateId,
  certificationCourseRepository,
  certificationEvaluationRepository,
}: {
  certificationCandidateId: number;
  certificationCourseRepository: CertificationCourseRepository;
  certificationEvaluationRepository: CertificationEvaluationRepository;
}): Promise<void> {
  const certificationCourse = await certificationCourseRepository.findByCertificationCandidateId({
    certificationCandidateId,
  });

  if (!certificationCourse) throw new NotFoundError('Certification course not found');

  await certificationEvaluationRepository.endAssessmentByInvigilator({
    certificationCourseId: certificationCourse.id,
  });
}
