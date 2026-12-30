import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { CertificationCourse } from '../models/CertificationCourse.ts';

type CertificationCourseRepository = {
  get: (params: { id: number }) => Promise<CertificationCourse | null>;
};

type SessionRepository = {
  saveCertification: (params: { certificationCourse: CertificationCourse }) => Promise<void>;
};

export async function abortCertificationCourse({
  certificationCourseId,
  abortReason,
  certificationCourseRepository,
  sessionRepository,
}: {
  certificationCourseId: number;
  abortReason: string;
  certificationCourseRepository: CertificationCourseRepository;
  sessionRepository: SessionRepository;
}): Promise<void> {
  const certificationCourse = await certificationCourseRepository.get({ id: certificationCourseId });
  if (!certificationCourse) {
    throw new NotFoundError(`Certification course of id ${certificationCourseId} does not exist.`);
  }

  certificationCourse.abort(abortReason);

  await sessionRepository.saveCertification({ certificationCourse });
}
