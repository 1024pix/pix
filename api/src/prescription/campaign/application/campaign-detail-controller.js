import stream from 'node:stream';

import { escapeFileName, getUserLocale } from '../../../shared/infrastructure/utils/request-response-utils.js';
import { usecases } from '../domain/usecases/index.js';
import { campaignManagementSerializer } from '../infrastructure/serializers/jsonapi/campaign-management-serializer.js';
import { campaignParticipantActivitySerializer } from '../infrastructure/serializers/jsonapi/campaign-participant-activity-serializer.js';
import { campaignReportSerializer } from '../infrastructure/serializers/jsonapi/campaign-report-serializer.js';
import { campaignToJoinSerializer } from '../infrastructure/serializers/jsonapi/campaign-to-join-serializer.js';
import { targetProfileSerializer } from '../infrastructure/serializers/jsonapi/target-profile-serializer.js';

const { Readable } = stream;

const getByCode = async function (
  request,
  _,
  dependencies = {
    campaignToJoinSerializer,
  },
) {
  const { code } = request.query.filter;

  const campaignToJoin = await usecases.getCampaignByCode({ code });
  return dependencies.campaignToJoinSerializer.serialize(campaignToJoin);
};

const getById = async function (
  request,
  _,
  dependencies = {
    campaignReportSerializer,
  },
) {
  const { userId } = request.auth.credentials;
  const { campaignId } = request.params;

  const campaign = await usecases.getCampaign({ campaignId, userId });
  return dependencies.campaignReportSerializer.serialize(campaign);
};

const getCampaignDetails = async function (request) {
  const { campaignId } = request.params;
  const campaign = await usecases.getCampaignManagement({ campaignId });
  return campaignManagementSerializer.serialize(campaign);
};

const getTargetProfile = async function (request, _, dependencies = { targetProfileSerializer }) {
  const { campaignId } = request.params;
  const targetProfile = await usecases.getTargetProfile({ campaignId });
  return dependencies.targetProfileSerializer.serialize(targetProfile);
};

const findPaginatedFilteredCampaigns = async function (request, _, dependencies = { campaignReportSerializer }) {
  const { organizationId } = request.params;
  const options = request.query;
  const userId = request.auth.credentials.userId;

  if (options.filter.status === 'archived') {
    options.filter.ongoing = false;
    delete options.filter.status;
  }
  const { models: campaigns, meta } = await usecases.findPaginatedFilteredOrganizationCampaigns({
    organizationId,
    filter: options.filter,
    page: options.page,
    userId,
  });
  return dependencies.campaignReportSerializer.serialize(campaigns, meta);
};

const getCsvAssessmentResults = async function (request, h) {
  const locale = getUserLocale(request);

  const { campaignId } = request.params;

  const { fileName, csvChunks } = await usecases.exportCampaignAssessmentResults({
    campaignId,
    locale,
  });
  const escapedFileName = escapeFileName(fileName);

  return (
    h
      // WHY: objectMode must be disabled, Hapi refuses to reply with an object mode stream
      .response(Readable.from(csvChunks, { objectMode: false }))
      .header('content-type', 'text/csv;charset=utf-8')
      // WHY: to avoid compression because when compressing, the server buffers
      // for too long causing a response timeout.
      .header('content-encoding', 'identity')
      .header('content-disposition', `attachment; filename="${escapedFileName}"`)
  );
};

const getCsvProfilesCollectionResults = async function (request, h) {
  const locale = getUserLocale(request);

  const { campaignId } = request.params;

  const { fileName, csvChunks } = await usecases.exportCampaignProfilesCollectionResults({
    campaignId,
    locale,
  });
  const escapedFileName = escapeFileName(fileName);

  return (
    h
      // WHY: objectMode must be disabled, Hapi refuses to reply with an object mode stream
      .response(Readable.from(csvChunks, { objectMode: false }))
      .header('content-type', 'text/csv;charset=utf-8')
      // WHY: to avoid compression because when compressing, the server buffers
      // for too long causing a response timeout.
      .header('content-encoding', 'identity')
      .header('content-disposition', `attachment; filename="${escapedFileName}"`)
  );
};
const findParticipantsActivity = async function (
  request,
  h,
  dependencies = {
    campaignParticipantsActivitySerializer: campaignParticipantActivitySerializer,
  },
) {
  const { campaignId } = request.params;

  const { page, filter } = request.query;
  const { extra: extraFilters = {}, ...filters } = filter;

  // TODO Migrate this filters logic in ParticipantActivityFilters model
  if (filters.divisions && !Array.isArray(filters.divisions)) {
    filters.divisions = [filters.divisions];
  }
  if (filters.groups && !Array.isArray(filters.groups)) {
    filters.groups = [filters.groups];
  }

  const { userId } = request.auth.credentials;
  const paginatedParticipations = await usecases.findPaginatedCampaignParticipantActivities({
    userId,
    campaignId,
    page,
    filters,
    extraFilters,
  });

  return dependencies.campaignParticipantsActivitySerializer.serialize(paginatedParticipations);
};

const campaignDetailController = {
  getByCode,
  getById,
  findParticipantsActivity,
  findPaginatedFilteredCampaigns,
  getCsvAssessmentResults,
  getCsvProfilesCollectionResults,
  getCampaignDetails,
  getTargetProfile,
};

export { campaignDetailController };
