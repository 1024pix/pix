import Controller from '@ember/controller';
import { action } from '@ember/object';
import { service } from '@ember/service';

const TRANSLATE_PREFIX = 'pages.sessions.detail.candidates';

export default class EditCandidateController extends Controller {
  @service intl;
  @service pixMetrics;
  @service pixToast;
  @service store;

  get pageTitle() {
    return `${this.intl.t(`${TRANSLATE_PREFIX}.edit-form.page-title`)} | Session ${this.model.sessionId} | Pix Certif`;
  }

  @action
  async updateCertificationCandidate(candidate) {
    const certificationCandidate = { ...candidate };
    certificationCandidate.extraTimePercentage = this._fromPercentageStringToDecimal(candidate.extraTimePercentage);

    return this._saveCertificationCandidate(certificationCandidate);
  }

  async _saveCertificationCandidate(certificationCandidateData) {
    try {
      this.model.candidate.setProperties(certificationCandidateData);
      await this.model.candidate.save({
        adapterOptions: { sessionId: this.model.sessionId },
      });
      if (this.model.candidate.accessibilityAdjustmentNeeded) {
        this.pixMetrics.trackEvent('certifCandidateAccessibilityAdjustmentNeeded');
      }
      this.pixToast.sendSuccessNotification({
        message: this.intl.t(`${TRANSLATE_PREFIX}.edit-form.notifications.success`),
      });
      return true;
    } catch (errorResponse) {
      const status = errorResponse?.errors?.[0]?.status;

      const errorText = this._getErrorText({ status, errorResponse });
      this._handleSavingError({ errorText });
      return false;
    }
  }

  _getErrorText({ status, errorResponse }) {
    switch (status) {
      case '409':
        return this.intl.t(`${TRANSLATE_PREFIX}.add-form.notifications.error-add-duplicate`);
      case '422':
        return this._handleEntityValidationError(errorResponse);
      case '400':
        return this._handleMissingQueryParamError(errorResponse);
      case '412':
      case '403':
        return this._handleApiError(errorResponse);
      default:
        return this.intl.t(`${TRANSLATE_PREFIX}.add-form.notifications.error-add-unknown`);
    }
  }

  _handleEntityValidationError(errorResponse) {
    const error = errorResponse?.errors?.[0];
    if (error?.code) {
      return this.intl.t(`common.api-error-messages.certification-candidate.${error.code}`, {
        ...error?.meta,
      });
    }
  }

  _handleApiError(errorResponse) {
    const error = errorResponse?.errors?.[0];
    if (error?.code) {
      return this.intl.t(`common.api-error-messages.${error.code}`, {
        ...error?.meta,
      });
    }
  }

  _handleMissingQueryParamError(errorResponse) {
    const error = errorResponse?.errors?.[0];
    if (error?.detail === 'CANDIDATE_BIRTHDATE_FORMAT_NOT_VALID') {
      return this.intl.t(`common.api-error-messages.certification-candidate.${error.detail}`);
    }
  }

  _handleSavingError({ errorText }) {
    const error = errorText ?? this.intl.t(`common.api-error-messages.internal-server-error`);
    this.pixToast.sendErrorNotification({ message: error });
    this.model.candidate.rollbackAttributes();
  }

  _fromPercentageStringToDecimal(value) {
    return value ? Number(value) / 100 : value;
  }
}
