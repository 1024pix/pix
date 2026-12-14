import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';
import { NoCertificationResultsToDownloadError } from '../errors.js';
import { Certificate } from '../models/v3/Certificate.js';
import { getCertificatesPDF } from '../services/get-certificates-pdf.js';

export async function getCertificatesForSession({
  sessionId,
  isFrenchDomainExtension,
  i18n,
  sessionAuthorizationAdapter,
  certificateForPdfRepository,
  dependencies = {
    getCertificatesPDF,
  },
}) {
  const sessionAuthorization = await sessionAuthorizationAdapter.find({ sessionId });
  if (!sessionAuthorization || !sessionAuthorization.canRetrieveResults) {
    throw new NoCertificationResultsToDownloadError();
  }

  const certificates = await certificateForPdfRepository.findBySessionId({ sessionId, locale: i18n.getLocale() });
  if (certificates.length === 0) {
    throw new NoCertificationResultsToDownloadError();
  }

  const algorithmEngineVersion =
    certificates[0] instanceof Certificate ? AlgorithmEngineVersion.V3 : AlgorithmEngineVersion.V2;

  const content = await dependencies.getCertificatesPDF({
    certificates,
    algorithmEngineVersion,
    i18n,
    isFrenchDomainExtension,
  });

  return {
    filename: i18n.__('certification.certificate.session-pdf-file-name', { sessionId }),
    content,
  };
}
