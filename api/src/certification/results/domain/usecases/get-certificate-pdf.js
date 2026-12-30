/**
 * @typedef {import ('../../domain/usecases/index.js').CertificateForPdfRepository} CertificateForPdfRepository
 * @typedef {import('i18n').I18n} I18n
 */

import { NotFoundError } from '../../../../shared/domain/errors.js';
import { toIsoDate } from '../../../../shared/infrastructure/utils/date-utils.ts';
import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';
import { Certificate } from '../models/v3/Certificate.js';
import { getCertificatesPDF } from '../services/get-certificates-pdf.js';

/**
 * @param {object} params
 * @param {number} params.certificationCourseId
 * @param {I18n} params.i18n
 * @param {boolean} params.isFrenchDomainExtension
 * @param {CertificateForPdfRepository} params.certificateForPdfRepository
 */
export async function getCertificatePDF({
  certificationCourseId,
  i18n,
  isFrenchDomainExtension,
  certificateForPdfRepository,
  dependencies = {
    getCertificatesPDF,
  },
}) {
  const certificate = await certificateForPdfRepository.getByCertificationCourseId({
    certificationCourseId,
    locale: i18n.getLocale(),
  });

  if (!certificate) {
    throw new NotFoundError(`There is no certificate for certification course "${certificationCourseId}"`);
  }

  const algorithmEngineVersion =
    certificate instanceof Certificate ? AlgorithmEngineVersion.V3 : AlgorithmEngineVersion.V2;

  const pdfContent = await dependencies.getCertificatesPDF({
    certificates: [certificate],
    algorithmEngineVersion,
    i18n,
    isFrenchDomainExtension,
  });

  return {
    filename: i18n.__('certification.certificate.file-name', {
      deliveredAt: toIsoDate(certificate.deliveredAt, Temporal.Now.timeZoneId()),
    }),
    content: pdfContent,
  };
}
