import ApplicationAdapter from './application';

export default class ScoOrganizationInvitationAdapter extends ApplicationAdapter {
  urlForCreateRecord(): string {
    return this.apiUrl('organization-invitations/sco');
  }
}
