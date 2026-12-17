import Controller from '@ember/controller';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { runTask } from 'ember-lifeline';
import ENV from 'pix-certif/config/environment';

export default class ImportController extends Controller {
  @service fileSaver;
  @service session;
  @service pixToast;
  @service intl;
  @service currentUser;
  @service store;
  @service router;

  @tracked file = null;
  @tracked isImportDisabled = true;
  @tracked isImportStepOne = true;
  @tracked sessionsReport;

  @tracked sessionsCount;
  @tracked sessionsWithoutCandidatesCount;
  @tracked candidatesCount;

  @tracked errorReports;
  @tracked importErrorMessage = null;
  @tracked isImportInError = false;
  @tracked isLoading = false;

  get filename() {
    return this.file.name;
  }

  @action
  async downloadSessionImportTemplate() {
    const certificationCenterId = this.currentUser.currentAllowedCertificationCenterAccess.id;
    const url = `/api/certification-centers/${certificationCenterId}/import`;
    const token = this.session.data.authenticated.access_token;
    try {
      await this.fileSaver.save({ url, token });
    } catch (error) {
      if (error[0]?.code === 403) {
        this.importErrorMessage = this.intl.t('pages.sessions.import.step-one.errors.forbidden');
        return;
      }
      this.importErrorMessage = this.intl.t('pages.sessions.import.step-one.errors.download');
    }
  }

  @action
  preImportSessions() {
    this.file = document.getElementById('file-upload').files[0];
    this.isImportDisabled = false;
    this.importErrorMessage = null;
  }

  @action
  async validateSessions(isValidationInStepOne) {
    const adapter = this.store.adapterFor('validate-sessions-for-mass-import');
    const certificationCenterId = this.currentUser.currentAllowedCertificationCenterAccess.id;
    this.isImportDisabled = true;
    try {
      if (!this.file) {
        return;
      }
      const {
        sessionsCount,
        sessionsWithoutCandidatesCount,
        candidatesCount,
        cachedValidatedSessionsKey,
        errorReports,
      } = await adapter.validateSessionsForMassImport(this.file, certificationCenterId);
      this.sessionsCount = sessionsCount;
      this.sessionsWithoutCandidatesCount = sessionsWithoutCandidatesCount;
      this.candidatesCount = candidatesCount;
      this.cachedValidatedSessionsKey = cachedValidatedSessionsKey;
      this.errorReports = errorReports;
    } catch (responseError) {
      if (responseError.errors[0].code === 403) {
        this.importErrorMessage = this.intl.t('pages.sessions.import.step-one.errors.forbidden');
        return;
      }
      this.importErrorMessage = this._handleApiError(responseError);
      return;
    }

    if (isValidationInStepOne) {
      this.isImportStepOne = false;
    } else {
      this.isLoading = true;
      runTask(this, () => (this.isLoading = false), 1000);
    }
    this.removeImport();
  }
  @action
  async createSessions() {
    try {
      const adapter = await this.store.adapterFor('sessions-mass-import-report');
      await adapter.confirm({ cachedValidatedSessionsKey: this.cachedValidatedSessionsKey });
      this.pixToast.sendSuccessNotification({
        message: this.intl.t('pages.sessions.import.success', {
          sessionsCount: this.sessionsCount,
          sessionsWithoutCandidatesCount: this.sessionsWithoutCandidatesCount,
          candidatesCount: this.candidatesCount,
        }),
      });
    } catch {
      this.isImportStepOne = true;
      this.pixToast.sendErrorNotification({ message: this.intl.t('common.api-error-messages.internal-server-error') });
    }
    this.router.transitionTo('authenticated.sessions');
  }

  @action
  removeImport() {
    this.file = null;
    this.isImportDisabled = true;
    this.importErrorMessage = null;
  }

  reset() {
    this.isImportStepOne = true;
  }

  _handleApiError(responseError) {
    const errorCodes = ['CSV_HEADERS_NOT_VALID', 'CSV_DATA_REQUIRED', 'CSV_HEADERS_MISSING'];
    const error = responseError?.errors[0];

    if (!errorCodes.includes(error?.code)) {
      return this.intl.t(ENV.APP.API_ERROR_MESSAGES.INTERNAL_SERVER_ERROR.I18N_KEY);
    }

    if (error.code === 'CSV_HEADERS_MISSING') {
      const missingHeaders = error.meta?.missingHeaders ?? [];
      return this.intl.t('pages.sessions.import.step-one.errors.CSV_HEADERS_MISSING', {
        missingHeaders: missingHeaders.join(', '),
      });
    }

    return this.intl.t(`pages.sessions.import.step-one.errors.${error.code}`);
  }
}
