import type { OrganizationApi } from '../../../organizational-entities/application/api/organization-api.js';

export const findOrganizationIdsByExternalIds = async ({
  organizationExternalIds,
  organizationApi,
}: {
  organizationExternalIds: string[];
  organizationApi: Pick<OrganizationApi, 'findOrganizationsByExternalIds'>;
}): Promise<number[]> => {
  const organizations = await organizationApi.findOrganizationsByExternalIds(organizationExternalIds);
  return organizations.map((organization) => organization.id);
};
