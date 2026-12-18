import { service } from '@ember/service';
import Model, { attr } from '@warp-drive/legacy/model';

export default class CertificationCandidate extends Model {
  @service intl;
  @attr('string') firstName;
  @attr('string') lastName;
  @attr('date-only') birthdate;
  @attr('string') birthCity;
  @attr('string') birthProvinceCode;
  @attr('string') birthCountry;
  @attr('string') birthPostalCode;
  @attr('string') birthInseeCode;
  @attr('string') resultRecipientEmail;
  @attr('string') externalId;
  @attr('number') extraTimePercentage;
  @attr('boolean') isLinked;
  @attr('boolean') hasStartedTest;
  @attr('boolean') canBeUpdated;
  @attr('boolean') canBeDeleted;
  @attr('string') organizationLearnerId;
  @attr('string') sex;
  @attr('string') billingMode;
  @attr('string') prepaymentCode;
  @attr('boolean') accessibilityAdjustmentNeeded;
  @attr('string') subscription;

  get genderLabel() {
    const candidateGender = this.sex;

    if (candidateGender === 'M') {
      return this.intl.t('common.labels.candidate.gender.man');
    }
    if (candidateGender === 'F') {
      return this.intl.t('common.labels.candidate.gender.woman');
    }
    return '-';
  }

  get billingModeLabel() {
    const candidateBillingMode = this.billingMode;
    if (candidateBillingMode) {
      return this.intl.t(`common.labels.billing-mode.${candidateBillingMode.toLowerCase()}`);
    }

    return '-';
  }

  get accessibilityAdjustmentNeededLabel() {
    if (this.accessibilityAdjustmentNeeded) {
      return this.intl.t('common.labels.candidate.accessibility-adjusted-certification-needed');
    }

    return '-';
  }

  get hasCoreScopeSubscription() {
    return this.subscription === 'CORE' || this.subscription === 'CLEA';
  }
}
