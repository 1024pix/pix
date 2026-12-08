import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';
import type { Snapshot } from '@warp-drive/legacy/compat/-private';

import ApplicationAdapter from './application';

type PrescriberSnapshot = Snapshot & { adapterOptions?: { acceptPixOrgaTermsOfService?: boolean } };

export default class PrescriberAdapter extends ApplicationAdapter {
  urlForFindRecord(id: string): string {
    return this.apiUrl(`prescription/prescribers/${id}`);
  }

  updateRecord(store: Store, type: ModelSchema, snapshot: PrescriberSnapshot) {
    if (!snapshot.adapterOptions?.acceptPixOrgaTermsOfService) {
      return super.updateRecord(store, type, snapshot);
    }

    // The API answers 204 without a body: the store keeps the local attributes.
    const url = this.apiUrl(`users/${snapshot.id}/pix-orga-terms-of-service-acceptance`);
    return this.ajax(url, 'PATCH');
  }
}
