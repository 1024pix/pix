import ApplicationAdapter from './application';

export default class LtiCampaignAdapter extends ApplicationAdapter {
  urlForFindAll(): string {
    return '/api/lti/campaigns';
  }
}
