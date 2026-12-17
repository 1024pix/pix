import type { CertificationResultIdentity } from '../types.ts';

type CertificationResultRepository = {
  updateIdentityByCertificationCourseId: (params: {
    certificationCourseId: number;
    identity: CertificationResultIdentity;
  }) => Promise<void>;
};

export async function updateCertificationResultIdentity({
  certificationCourseId,
  identity,
  certificationResultRepository,
}: {
  certificationCourseId: number;
  identity: CertificationResultIdentity;
  certificationResultRepository: CertificationResultRepository;
}): Promise<void> {
  await certificationResultRepository.updateIdentityByCertificationCourseId({ certificationCourseId, identity });
}
