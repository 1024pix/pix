import ApplicationAdapter from './application';

export default class Module extends ApplicationAdapter {
  queryRecord(store, type, query) {
    if (query.shortId) {
      const url = `${this.host}/${this.namespace}/modules/v2/${query.shortId}`;
      return this.ajax(url, 'GET');
    }

    return super.queryRecord(...arguments);
  }
}
