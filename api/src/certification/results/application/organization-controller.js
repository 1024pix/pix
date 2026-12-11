import { getI18nFromRequest } from '../../../shared/infrastructure/i18n/i18n.js';
import { usecases } from '../domain/usecases/index.js';
import { serialize } from '../infrastructure/serializers/csv/certification-results.ts';

async function downloadCertificationResults(request, h) {
  const i18n = getI18nFromRequest(request);

  const organizationId = request.params.organizationId;
  const { division } = request.query;

  const certificationResults = await usecases.getCertificationResultsForDivision({
    organizationId,
    division,
  });

  const csv = serialize(certificationResults, i18n, {
    showCertificationCenter: false,
    showV2ComplementaryCertifications: false,
  });
  const filename = i18n.__('certification-results-csv.filenames.DIVISION_CERTIFICATION_RESULTS_FILENAME', {
    dateWithTime: new Date().toISOString().slice(0, 10).replace(/-/g, ''),
    division,
  });
  return h
    .response(csv)
    .header('Content-Type', 'text/csv;charset=utf-8')
    .header('Content-Disposition', `attachment; filename=${filename}`);
}

export const organizationController = {
  downloadCertificationResults,
};
