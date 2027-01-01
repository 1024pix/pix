import { ComputeCertificabilityJob } from '../models/jobs/ComputeCertificabilityJob.js';

/**
 * Schedules the computation of the certificability of all the learners of a user.
 *
 * @param {Object} params
 * @param {number} params.userId
 * @returns {Promise<void>}
 */
const scheduleCertificabilityComputationForUser = async function ({
  userId,
  libOrganizationLearnerRepository,
  computeCertificabilityJobRepository,
}) {
  const organizationLearnerIds = await libOrganizationLearnerRepository.findIdsToComputeCertificabilityByUserId({
    userId,
  });
  if (organizationLearnerIds.length === 0) return;

  await computeCertificabilityJobRepository.performAsync(new ComputeCertificabilityJob({ organizationLearnerIds }));
};

export { scheduleCertificabilityComputationForUser };
