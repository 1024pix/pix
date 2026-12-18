type CertificationResultRepository = {
  detachOrganizationLearners: (organizationLearnerIds: number[]) => Promise<void>;
};

export async function detachOrganizationLearnersFromCertificationResults({
  organizationLearnerIds,
  certificationResultRepository,
}: {
  organizationLearnerIds: number[];
  certificationResultRepository: CertificationResultRepository;
}): Promise<void> {
  await certificationResultRepository.detachOrganizationLearners(organizationLearnerIds);
}
