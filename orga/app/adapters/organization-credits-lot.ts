import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';

import ApplicationAdapter from './application';

export default class OrganizationCreditsLotAdapter extends ApplicationAdapter {
  query(store: Store, type: ModelSchema, query: { filter: { organizationId: string } }) {
    const url = this.apiUrl(`organizations/${query.filter.organizationId}/credits-lots`);
    return this.ajax(url, 'GET');
  }
}
