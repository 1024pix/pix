import { UserNotAuthorizedToAccessEntityError } from '../../../../shared/domain/errors.js';

const findPaginatedCampaignParticipantActivities = async function ({
  userId,
  campaignId,
  page,
  filters,
  extraFilters,
  campaignRepository,
  campaignParticipantActivityRepository,
  organizationLearnerImportFormatRepository,
}) {
  await _checkUserAccessToCampaign(campaignId, userId, campaignRepository);

  const { organizationId } = await campaignRepository.get(campaignId);
  const importFormat = await organizationLearnerImportFormatRepository.get(organizationId);

  const { campaignParticipantsActivities, pagination } =
    await campaignParticipantActivityRepository.findPaginatedByCampaignId({
      page,
      campaignId,
      filters,
      extraFilters,
      extraColumns: importFormat?.extraColumns,
    });

  return {
    campaignParticipantsActivities,
    pagination,
    customFilters: importFormat?.filtersToDisplay ?? [],
  };
};

export { findPaginatedCampaignParticipantActivities };

async function _checkUserAccessToCampaign(campaignId, userId, campaignRepository) {
  const hasAccess = await campaignRepository.checkIfUserOrganizationHasAccessToCampaign(campaignId, userId);
  if (!hasAccess) {
    throw new UserNotAuthorizedToAccessEntityError('User does not belong to an organization that owns the campaign');
  }
}
