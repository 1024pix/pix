import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';
import type { Snapshot } from '@warp-drive/legacy/compat/-private';

import ApplicationAdapter from './application';

type MembershipSnapshot = Snapshot & { adapterOptions?: { disable?: boolean; updateLastAccessedAt?: boolean } };

export default class MembershipAdapter extends ApplicationAdapter {
  query(store: Store, type: ModelSchema, query: { filter: { organizationId: string } }) {
    const {
      filter: { organizationId, ...filter },
      ...params
    } = query;
    const url = this.apiUrl(`organizations/${organizationId}/memberships`);
    return this.ajax(url, 'GET', { data: this.sortQueryParams({ ...params, filter }) });
  }

  updateRecord(store: Store, type: ModelSchema, snapshot: MembershipSnapshot) {
    if (snapshot.adapterOptions?.disable) {
      const url = this.apiUrl(`memberships/${snapshot.id}/disable`);
      return this.ajax(url, 'POST', { data: this.serialize(snapshot, {}) });
    }

    if (snapshot.adapterOptions?.updateLastAccessedAt) {
      return this.ajax(this.apiUrl(`memberships/${snapshot.id}/access`), 'POST');
    }

    return super.updateRecord(store, type, snapshot);
  }

  leaveOrganization(organizationId: string) {
    return this.ajax(this.apiUrl('memberships/me/disable'), 'POST', { data: { organizationId } });
  }
}
