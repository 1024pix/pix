import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';
import type { Snapshot } from '@warp-drive/legacy/compat/-private';

import ApplicationAdapter from './application';

export default class OrganizationInvitationAdapter extends ApplicationAdapter {
  urlForDeleteRecord(
    id: string,
    modelName: string,
    snapshot: Snapshot & { adapterOptions: { organizationId: string; organizationInvitationId: string } },
  ): string {
    const { organizationId, organizationInvitationId } = snapshot.adapterOptions;
    return this.apiUrl(`organizations/${organizationId}/invitations/${organizationInvitationId}`);
  }

  urlForUpdateRecord(
    id: string,
    modelName: string,
    snapshot: Snapshot & { adapterOptions?: { resendInvitation?: boolean; organizationId: string } },
  ): string {
    if (!snapshot.adapterOptions?.resendInvitation) {
      return super.urlForUpdateRecord(id, modelName, snapshot);
    }

    const { organizationId } = snapshot.adapterOptions;
    return this.apiUrl(`organizations/${organizationId}/resend-invitation`);
  }

  queryRecord(store: Store, type: ModelSchema, query: { invitationId: string; code: string }) {
    const { invitationId, ...params } = query;
    const url = this.apiUrl(`organization-invitations/${invitationId}`);
    return this.ajax(url, 'GET', { data: this.sortQueryParams(params) });
  }

  // The API answers with a list of invitations (one per email); the store expects a single resource.
  async createRecord(
    store: Store,
    type: ModelSchema,
    snapshot: Snapshot & { adapterOptions: { organizationId: string } },
  ) {
    const url = this.apiUrl(`organizations/${snapshot.adapterOptions.organizationId}/invitations`);
    const payload = this.serialize(snapshot, {});
    const response = (await this.ajax(url, 'POST', { data: payload })) as { data: unknown[] };
    return { ...response, data: response.data[0] };
  }
}
