import { adminCampaignParticipationRoute } from './application/admin-campaign-participation-route.js';
import { campaignParticipationRoute } from './application/campaign-participation-route.js';
import { learnerParticipationRoute } from './application/learner-participation-route.js';

const campaignParticipationsRoutes = [
  adminCampaignParticipationRoute,
  learnerParticipationRoute,
  campaignParticipationRoute,
];

export { campaignParticipationsRoutes };
