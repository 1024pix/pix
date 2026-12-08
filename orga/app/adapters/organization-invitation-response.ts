import type { Snapshot } from '@warp-drive/legacy/compat/-private';

import ApplicationAdapter from './application';

export default class OrganizationInvitationResponseAdapter extends ApplicationAdapter {
  urlForCreateRecord(
    modelName: string,
    snapshot: Snapshot & { adapterOptions: { organizationInvitationId: string } },
  ): string {
    const { organizationInvitationId } = snapshot.adapterOptions;
    return this.apiUrl(`organization-invitations/${organizationInvitationId}/response`);
  }
}
