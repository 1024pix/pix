import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';

import ApplicationAdapter from './application';

export default class OrganizationPlacesLotAdapter extends ApplicationAdapter {
  query(store: Store, type: ModelSchema, query: { filter: { organizationId: string } }) {
    const {
      filter: { organizationId, ...filter },
      ...params
    } = query;
    const url = this.apiUrl(`organizations/${organizationId}/places-lots`);
    return this.ajax(url, 'GET', { data: this.sortQueryParams({ ...params, filter }) });
  }
}
