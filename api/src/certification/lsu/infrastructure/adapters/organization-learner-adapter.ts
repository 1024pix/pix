import * as organizationLearnerApi from '../../../../prescription/organization-learner/application/api/organization-learners-api.js';
import { Learner } from '../../domain/models/Learner.ts';

type Dependencies = {
  organizationLearnerApi: Pick<typeof organizationLearnerApi, 'findByOrganizationUAI'>;
};

type OrganizationLearnerDTO = { userId: number | null };

export async function findByOrganizationUAI({
  uai,
  dependencies = { organizationLearnerApi },
}: {
  uai: string;
  dependencies?: Dependencies;
}): Promise<Learner[]> {
  const result = await dependencies.organizationLearnerApi.findByOrganizationUAI({ uai });
  const organizationLearners: OrganizationLearnerDTO[] = result.organizationLearners;

  return organizationLearners.flatMap(({ userId }) => (userId === null ? [] : [new Learner({ userId })]));
}
