import type { Store } from '@warp-drive/core';
import type { ModelSchema } from '@warp-drive/core/types';

import ApplicationAdapter from './application';

export default class CombinedCourseParticipationDetailAdapter extends ApplicationAdapter {
  queryRecord(store: Store, type: ModelSchema, query: { combinedCourseId: string; participationId: string }) {
    const { combinedCourseId, participationId, ...params } = query;
    const url = this.apiUrl(`combined-courses/${combinedCourseId}/participations/${participationId}`);
    return this.ajax(url, 'GET', { data: this.sortQueryParams(params) });
  }
}
