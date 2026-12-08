import Model, { attr } from '@warp-drive/legacy/model';
import ENV from 'pix-certif/config/environment';

export const CREATED = 'created';
export const TO_FINALIZE = 'to_finalize';
export const FINALIZED = 'finalized';
export const IN_PROCESS = 'in_process';
export const PROCESSED = 'processed';

export default class Session extends Model {
  @attr() certificationCenterId;
  @attr('string') address;
  @attr('string') room;
  @attr('date-only') date;
  @attr('string') time;
  @attr('string') examiner;
  @attr('string') description;
  @attr('string') accessCode;
  @attr('string') invigilatorPassword;
  @attr('number') version;
  @attr('string') status;
  @attr('boolean') hasSomeCleaAcquired;

  get isFinalized() {
    return this.status === FINALIZED || this.status === PROCESSED;
  }

  get canEnrolCandidates() {
    return this.status === CREATED;
  }

  get urlToDownloadAttendanceSheet() {
    return `${ENV.APP.API_HOST}/api/sessions/${this.id}/attendance-sheet`;
  }

  get urlToDownloadCandidatesImportTemplate() {
    return `${ENV.APP.API_HOST}/api/sessions/${this.id}/candidates-import-sheet`;
  }

  get urlToUpload() {
    return `${ENV.APP.API_HOST}/api/sessions/${this.id}/certification-candidates/import`;
  }

  get urlToDownloadInvigilatorKitPdf() {
    return `${ENV.APP.API_HOST}/api/sessions/${this.id}/invigilator-kit`;
  }
}
