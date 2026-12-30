import Model, { attr } from '@warp-drive/legacy/model';

export default class CorrectionResponse extends Model {
  @attr('string') status;
  @attr() feedback;
  @attr() solution;

  get isOk() {
    return this.status === 'ok';
  }

  get isKo() {
    return this.status === 'ko';
  }
}
