import { NotFoundError } from '../../../../shared/domain/errors.js';
import { type ShareableCertificate } from '../models/ShareableCertificate.js';
import { type Certificate } from '../models/v3/Certificate.js';

type UserCertificateRepository = {
  getShareableByVerificationCode: (params: {
    verificationCode: string;
    locale: string;
  }) => Promise<Certificate | ShareableCertificate | null>;
};

export async function getShareableCertificate({
  verificationCode,
  locale,
  userCertificateRepository,
}: {
  verificationCode: string;
  locale: string;
  userCertificateRepository: UserCertificateRepository;
}): Promise<Certificate | ShareableCertificate> {
  const certificate = await userCertificateRepository.getShareableByVerificationCode({ verificationCode, locale });

  if (!certificate) {
    throw new NotFoundError('There is no certificate with given verification code');
  }

  return certificate;
}
