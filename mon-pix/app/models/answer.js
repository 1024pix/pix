import Model, { attr, belongsTo } from '@warp-drive/legacy/model';
import { load } from 'js-yaml';

export default class Answer extends Model {
  @attr('string') value;
  @attr('string') result;
  @attr('string') resultDetails;
  @attr('number') timeout;
  @attr('boolean') focusedOut;
  @belongsTo('assessment', { async: true, inverse: 'answers' }) assessment;
  @belongsTo('challenge', { async: true, inverse: 'answer' }) challenge;
  @belongsTo('correction', { async: true, inverse: null }) correction;
  @belongsTo('levelup', { async: false, inverse: null }) levelup;

  get isResultOk() {
    return this.result === 'ok';
  }

  get isResultNotOk() {
    return !this.isResultOk;
  }

  get _valuesAsMap() {
    try {
      return load(this.value);
    } catch {
      return undefined;
    }
  }
}
