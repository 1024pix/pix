export const findOrganizationLearnersByOrganizationUAI = async ({ uai, organizationLearnerRepository }) => {
  return organizationLearnerRepository.findByOrganizationUAI({ uai });
};
