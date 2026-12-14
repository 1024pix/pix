import { NoCertificateForDivisionError } from '../../../../shared/domain/errors.js';
import { type CertificationAttestation } from '../models/CertificationAttestation.js';
import { type Learner } from '../models/Learner.ts';
import { type Certificate } from '../models/v3/Certificate.js';

type OrganizationLearnerAdapter = {
  findInOrganizationByDivision: (params: { organizationId: number; division: string }) => Promise<Learner[]>;
};

type CertificateForPdfRepository = {
  findMostRecentByLearners: (params: {
    learnerIds: number[];
    locale: string;
  }) => Promise<Array<CertificationAttestation | Certificate>>;
};

export async function findCertificatesForDivision({
  organizationId,
  division,
  locale,
  organizationLearnerAdapter,
  certificateForPdfRepository,
}: {
  organizationId: number;
  division: string;
  locale: string;
  organizationLearnerAdapter: OrganizationLearnerAdapter;
  certificateForPdfRepository: CertificateForPdfRepository;
}): Promise<Array<CertificationAttestation | Certificate>> {
  const learners = await organizationLearnerAdapter.findInOrganizationByDivision({ organizationId, division });
  if (learners.length === 0) {
    throw new NoCertificateForDivisionError(division);
  }

  const certificates = await certificateForPdfRepository.findMostRecentByLearners({
    learnerIds: learners.map(({ id }) => id),
    locale,
  });
  if (certificates.length === 0) {
    throw new NoCertificateForDivisionError(division);
  }

  return certificates;
}
