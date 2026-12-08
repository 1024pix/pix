import ApplicationAdapter from './application';

export default class CertificationCandidateAdapter extends ApplicationAdapter {
  urlForQuery(query) {
    const sessionId = query.sessionId;
    if (sessionId) {
      delete query.sessionId;
      return `${this.host}/${this.namespace}/sessions/${sessionId}/certification-candidates`;
    }
    return super.urlForQuery(...arguments);
  }

  urlForCreateRecord(modelName, { adapterOptions }) {
    const url = super.urlForCreateRecord(...arguments);

    if (adapterOptions && adapterOptions.registerToSession) {
      delete adapterOptions.registerToSession;
      const sessionId = adapterOptions.sessionId;
      delete adapterOptions.sessionId;
      return `${this.host}/${this.namespace}/sessions/${sessionId}/certification-candidates`;
    }

    return url;
  }

  urlForDeleteRecord(id, modelName, { adapterOptions }) {
    const url = super.urlForDeleteRecord(...arguments);

    if (adapterOptions && adapterOptions.sessionId) {
      const sessionId = adapterOptions.sessionId;
      delete adapterOptions.sessionId;
      return `${this.host}/${this.namespace}/sessions/${sessionId}/certification-candidates/${id}`;
    }

    return url;
  }

  urlForQueryRecord(params) {
    return `${this.host}/${this.namespace}/sessions/${params.sessionId}/certification-candidates/${params.id}`;
  }

  updateRecord(store, type, snapshot) {
    const { sessionId } = snapshot.adapterOptions;
    const payload = this.serialize(snapshot);

    const url = `${this.host}/${this.namespace}/sessions/${sessionId}/certification-candidates/${snapshot.id}`;
    return this.ajax(url, 'PATCH', { data: payload });
  }
}
