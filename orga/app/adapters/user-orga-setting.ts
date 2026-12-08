import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';
import type { Snapshot } from '@warp-drive/legacy/compat/-private';

import ApplicationAdapter from './application';

export default class UserOrgaSettingAdapter extends ApplicationAdapter {
  updateRecord(store: Store, type: ModelSchema, snapshot: Snapshot & { adapterOptions: { userId: string } }) {
    const url = this.apiUrl(`user-orga-settings/${snapshot.adapterOptions.userId}`);
    return this.ajax(url, 'PUT', { data: this.serialize(snapshot, {}) });
  }
}
