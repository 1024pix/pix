import { expect } from 'chai';

import { usecases } from '../../../../../../src/prescription/learner-management/domain/usecases/index.js';
import { ORGANIZATION_FEATURE } from '../../../../../../src/shared/constants.js';
import { databaseBuilder } from '../../../../../tooling/databases.js';

describe('Integration | UseCase | schedule-certificability-computation-for-user', function () {
  it('schedules one job with all the learners of the user', async function () {
    // given
    const { id: featureId } = databaseBuilder.factory.buildFeature(
      ORGANIZATION_FEATURE.COMPUTE_ORGANIZATION_LEARNER_CERTIFICABILITY,
    );
    const { id: userId } = databaseBuilder.factory.buildUser();
    const learners = [1, 2].map(() => {
      const learner = databaseBuilder.factory.buildOrganizationLearner({ userId });
      databaseBuilder.factory.buildOrganizationFeature({ featureId, organizationId: learner.organizationId });
      return learner;
    });
    await databaseBuilder.commit();

    // when
    await usecases.scheduleCertificabilityComputationForUser({ userId });

    // then
    await expect('ComputeCertificabilityJob').to.have.been.performed.withJobPayload({
      organizationLearnerIds: learners.map(({ id }) => id),
    });
  });

  it('schedules nothing when no organization of the user computes the certificability', async function () {
    // given
    const { userId } = databaseBuilder.factory.buildOrganizationLearner();
    await databaseBuilder.commit();

    // when
    await usecases.scheduleCertificabilityComputationForUser({ userId });

    // then
    await expect('ComputeCertificabilityJob').to.have.been.performed.withJobsCount(0);
  });
});
