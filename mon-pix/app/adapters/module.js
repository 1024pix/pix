import ApplicationAdapter from './application';

export default class Module extends ApplicationAdapter {
  queryRecord(store, type, query) {
    if (query.shortId) {
      let url = `${this.host}/${this.namespace}/modules/v2/${query.shortId}`;

      if (query.redirectionUrl) {
        const redirectionUrl = encodeURIComponent(query.redirectionUrl);
        url += `?redirectionUrl=${redirectionUrl}`;
      }

      return this.ajax(url, 'GET');
    }

    return super.queryRecord(...arguments);
  }
}
