export async function ltiBuilder({
  databaseBuilder,
  organizationIds: { scoSiecleManagingOrganizationId, scoNotManagingOrganizationId },
}) {
  databaseBuilder.factory.buildLtiPlatform({
    issuer: 'http://localhost:8000',
    organizationIds: [scoSiecleManagingOrganizationId, scoNotManagingOrganizationId],
  });
  await databaseBuilder.commit();
}
