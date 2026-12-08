import Model, { attr, hasMany } from '@warp-drive/legacy/model';

import { FINALIZED, IN_PROCESS, PROCESSED } from './session';

export default class SessionManagement extends Model {
  @attr('string') status;
  @attr('string') examinerGlobalComment;
  @attr('boolean') hasIncident;
  @attr('boolean') hasJoiningIssue;
  @attr('number') version;
  @hasMany('certification-report', { async: true, inverse: null }) certificationReports;

  get isFinalized() {
    return this.status === FINALIZED || this.status === IN_PROCESS || this.status === PROCESSED;
  }

  get completedCertificationReports() {
    return this.hasMany('certificationReports')
      .value()
      .filter((certificationReport) => certificationReport.isCompleted);
  }

  get uncompletedCertificationReports() {
    return this.hasMany('certificationReports')
      .value()
      .filter((certificationReport) => !certificationReport.isCompleted);
  }
}
