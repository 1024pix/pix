/**
 * Computes and saves the certificability of the given learners, in one batch.
 * The learners deleted or no longer linked to a user are left out.
 *
 * @param {Object} params
 * @param {number[]} params.organizationLearnerIds
 * @returns {Promise<void>}
 */
const computeOrganizationLearnersCertificability = async function ({
  organizationLearnerIds,
  organizationLearnerRepository,
  placementProfileService,
}) {
  const organizationLearners = await organizationLearnerRepository.findReconciledByIds(organizationLearnerIds);
  if (organizationLearners.length === 0) return;

  const userIds = [...new Set(organizationLearners.map(({ userId }) => userId))];
  const placementProfiles = await placementProfileService.getPlacementProfiles({ userIds });

  for (const organizationLearner of organizationLearners) {
    organizationLearner.updateCertificability(placementProfiles.get(organizationLearner.userId));
  }

  await organizationLearnerRepository.updateCertificabilityInBatch(organizationLearners);
};

export { computeOrganizationLearnersCertificability };
