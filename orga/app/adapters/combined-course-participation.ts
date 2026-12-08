import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';

import ApplicationAdapter from './application';

export default class CombinedCourseParticipationAdapter extends ApplicationAdapter {
  query(store: Store, type: ModelSchema, query: { combinedCourseId: string }) {
    const { combinedCourseId, ...params } = query;
    const url = this.apiUrl(`combined-courses/${combinedCourseId}/participations`);
    return this.ajax(url, 'GET', { data: this.sortQueryParams(params) });
  }
}
