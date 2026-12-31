type CertificabilityFilter = 'not-available' | 'eligible' | 'non-eligible';

type CertificabilityFilterValue = Record<CertificabilityFilter, boolean | null>;

const certificabilityByLabel: CertificabilityFilterValue = {
  'not-available': null,
  eligible: true,
  'non-eligible': false,
};

function isCertificabilityFilter(value: string): value is CertificabilityFilter {
  return Object.hasOwn(certificabilityByLabel, value);
}

function mapCertificabilityByLabel(certificabilityFilter: string | string[]) {
  const values = Array.isArray(certificabilityFilter) ? certificabilityFilter : [certificabilityFilter];
  return values.filter(isCertificabilityFilter).map((value) => certificabilityByLabel[value]);
}

export { certificabilityByLabel, mapCertificabilityByLabel };
