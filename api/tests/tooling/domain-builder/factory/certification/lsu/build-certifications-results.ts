import {
  CertificationsResults,
  type CertificationsResultsProps,
} from '../../../../../../src/certification/lsu/domain/read-models/CertificationsResults.ts';
import { buildCertificate } from './build-certificate.ts';
import { buildCompetence } from './build-competence.ts';

export function buildCertificationsResults({
  certifications = [buildCertificate()],
  competences = [buildCompetence()],
}: Partial<CertificationsResultsProps> = {}) {
  return new CertificationsResults({ certifications, competences });
}
