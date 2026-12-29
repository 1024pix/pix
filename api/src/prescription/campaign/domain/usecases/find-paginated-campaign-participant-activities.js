import { UserNotAuthorizedToAccessEntityError } from '../../../../shared/domain/errors.js';

const findPaginatedCampaignParticipantActivities = async function ({
  userId,
  campaignId,
  page,
  filters,
  extraFilters = {},
  campaignRepository,
  campaignParticipantActivityRepository,
  organizationLearnerImportFormatRepository,
}) {
  await _checkUserAccessToCampaign(campaignId, userId, campaignRepository);

  const extraColumns = await _getExtraColumns({
    campaignId,
    extraFilters,
    campaignRepository,
    organizationLearnerImportFormatRepository,
  });

  return campaignParticipantActivityRepository.findPaginatedByCampaignId({
    page,
    campaignId,
    filters,
    extraFilters,
    extraColumns,
  });
};

export { findPaginatedCampaignParticipantActivities };

async function _checkUserAccessToCampaign(campaignId, userId, campaignRepository) {
  const hasAccess = await campaignRepository.checkIfUserOrganizationHasAccessToCampaign(campaignId, userId);
  if (!hasAccess) {
    throw new UserNotAuthorizedToAccessEntityError('User does not belong to an organization that owns the campaign');
  }
}

async function _getExtraColumns({
  campaignId,
  extraFilters,
  campaignRepository,
  organizationLearnerImportFormatRepository,
}) {
  if (Object.keys(extraFilters).length === 0) return [];

  const { organizationId } = await campaignRepository.get(campaignId);
  const importFormat = await organizationLearnerImportFormatRepository.get(organizationId);

  return importFormat?.extraColumns ?? [];
}
