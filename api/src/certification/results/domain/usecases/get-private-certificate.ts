import { NotFoundError } from '../../../../shared/domain/errors.js';
import { type PrivateCertificate } from '../models/PrivateCertificate.js';
import { type Certificate } from '../models/v3/Certificate.js';

type UserCertificateRepository = {
  getPrivateByCertificationCourseId: (params: {
    certificationCourseId: number;
    locale: string;
  }) => Promise<Certificate | PrivateCertificate | null>;
};

export async function getPrivateCertificate({
  certificationCourseId,
  locale,
  userCertificateRepository,
}: {
  certificationCourseId: number;
  locale: string;
  userCertificateRepository: UserCertificateRepository;
}): Promise<Certificate | PrivateCertificate> {
  const certificate = await userCertificateRepository.getPrivateByCertificationCourseId({
    certificationCourseId,
    locale,
  });

  if (!certificate) {
    throw new NotFoundError(`There is no certificate for certification course "${certificationCourseId}"`);
  }

  return certificate;
}
