import { generateCSVTemplate } from '../../../../shared/infrastructure/serializers/csv/csv-template.js';
import {
  COMPLEMENTARY_CERTIFICATION_SUFFIX,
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
  const { billingMode, prepaymentCode, accessibilityAdjustmentNeeded, ...commonHeaders } = headers;
  const billingModeHeaders = shouldDisplayBillingModeColumns ? [billingMode, prepaymentCode] : [];

  return [
    ...Object.values(commonHeaders),
    ...billingModeHeaders,
    ...complementaryCertificationsHeaders,
    accessibilityAdjustmentNeeded,
  ];
}

export { getCsvHeaders };
