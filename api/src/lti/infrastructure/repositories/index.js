import * as organizationApi from '../../../organizational-entities/application/api/organization-api.js';
import * as campaignsApi from '../../../prescription/campaign/application/api/campaigns-api.js';
import * as campaignParticipationsApi from '../../../prescription/campaign-participation/application/api/campaign-participations-api.js';
import * as combinedCourseApi from '../../../quest/application/api/combined-course-api.js';
import { injectDependencies } from '../../../shared/infrastructure/utils/dependency-injection.js';
import boundedContext from '../../dependencies.json' with { type: 'json' };
import { ltiCampaignRepository } from './lti-campaign.repository.js';
import { ltiCampaignParticipationRepository } from './lti-campaign-participation.repository.js';
import * as organizationRepository from './organization-repository.ts';

const repositoriesWithoutInjectedDependencies = {
  ltiCampaignRepository,
  ltiCampaignParticipationRepository,
  organizationRepository,
};

const dependencies = {
  campaignParticipationsApi,
  campaignsApi,
  combinedCourseApi,
  organizationApi,
};

const repositories = injectDependencies(repositoriesWithoutInjectedDependencies, dependencies, boundedContext);

export { repositories };
