import type { CertificationResultIdentity } from '../types.ts';

type NewCertificationResultRepository = {
  updateIdentityByCertificationCourseId: (params: {
    certificationCourseId: number;
    identity: CertificationResultIdentity;
  }) => Promise<void>;
};

export async function updateCertificationResultIdentity({
  certificationCourseId,
  identity,
  newCertificationResultRepository,
}: {
  certificationCourseId: number;
  identity: CertificationResultIdentity;
  newCertificationResultRepository: NewCertificationResultRepository;
}): Promise<void> {
  await newCertificationResultRepository.updateIdentityByCertificationCourseId({ certificationCourseId, identity });
}
