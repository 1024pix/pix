import {
  CertificationOfficer,
  type CertificationOfficerProps,
} from '../../../../src/certification/session-management/domain/models/CertificationOfficer.ts';

export function buildCertificationOfficer({
  id = 123,
  firstName = 'Dean',
  lastName = 'Winchester',
}: Partial<CertificationOfficerProps> = {}): CertificationOfficer {
  return new CertificationOfficer({ id, firstName, lastName });
}
