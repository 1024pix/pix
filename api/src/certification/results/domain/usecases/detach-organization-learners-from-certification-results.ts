type NewCertificationResultRepository = {
  detachOrganizationLearners: (organizationLearnerIds: number[]) => Promise<void>;
};

export async function detachOrganizationLearnersFromCertificationResults({
  organizationLearnerIds,
  newCertificationResultRepository,
}: {
  organizationLearnerIds: number[];
  newCertificationResultRepository: NewCertificationResultRepository;
}): Promise<void> {
  await newCertificationResultRepository.detachOrganizationLearners(organizationLearnerIds);
}
