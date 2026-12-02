import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class EditCandidateRoute extends Route {
  @service store;

  async model(params) {
    const candidate = await this.store.queryRecord('certification-candidate', {
      id: params.candidate_id,
      sessionId: params.session_id,
    });

    return {
      sessionId: params.session_id,
      candidate,
    };
  }
}
