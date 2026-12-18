import { generateCSVTemplate } from '../../../../shared/infrastructure/serializers/csv/csv-template.js';
import {
  COMPLEMENTARY_CERTIFICATION_SUFFIX,
  CONVOCATION_EMAIL_HEADER,
  headers,
} from '../../../shared/infrastructure/utils/csv/sessions-import.js';

async function getCsvHeaders({ habilitationLabels, shouldDisplayBillingModeColumns = true }) {
  const complementaryCertificationsHeaders = _getComplementaryCertificationsHeaders(habilitationLabels);
  const fields = _getHeadersAsArray(complementaryCertificationsHeaders, shouldDisplayBillingModeColumns);
  return generateCSVTemplate(fields);
}

function _getComplementaryCertificationsHeaders(habilitationLabels) {
  return habilitationLabels?.map((habilitationLabel) => `${habilitationLabel} ${COMPLEMENTARY_CERTIFICATION_SUFFIX}`);
}

function _getHeadersAsArray(complementaryCertificationsHeaders = [], shouldDisplayBillingModeColumns) {
  const { billingMode, prepaymentCode, ...commonHeaders } = headers;
  const billingModeHeaders = shouldDisplayBillingModeColumns ? [billingMode, prepaymentCode] : [];

  const commonHeadersWithConvocationEmail = Object.values(commonHeaders).flatMap((header) =>
    header === headers.resultRecipientEmail ? [header, CONVOCATION_EMAIL_HEADER] : [header],
  );

  return [...commonHeadersWithConvocationEmail, ...billingModeHeaders, ...complementaryCertificationsHeaders];
}

export { getCsvHeaders };
