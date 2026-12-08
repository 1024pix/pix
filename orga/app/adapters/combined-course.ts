import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';

import ApplicationAdapter from './application';

export default class CombinedCourseAdapter extends ApplicationAdapter {
  query(store: Store, type: ModelSchema, query: { organizationId: string }) {
    const { organizationId, ...params } = query;
    const url = this.apiUrl(`organizations/${organizationId}/combined-courses`);
    return this.ajax(url, 'GET', { data: this.sortQueryParams(params) });
  }
}
