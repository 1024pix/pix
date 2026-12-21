import dayjs from 'dayjs';
import lodash from 'lodash';

import {
  coerceLanguage,
  getDefaultLocale,
  getNearestSupportedLocale,
} from '../../../shared/domain/services/locale-service.js';
import { anonymizeGeneralizeDate } from '../../../shared/infrastructure/utils/date-utils.ts';
import { NON_OIDC_IDENTITY_PROVIDERS } from '../constants/identity-providers.js';
import { AuthenticationMethod } from './AuthenticationMethod.js';

const { toLower } = lodash;

export class User {
  constructor({
    id,
    createdAt,
    email,
    emailConfirmedAt,
    username,
    firstName,
    lastName,
    pixCertifTermsOfServiceAccepted,
    lastPixCertifTermsOfServiceValidatedAt,
    lastDataProtectionPolicySeenAt,
    hasSeenAssessmentInstructions,
    hasSeenNewDashboardInfo,
    lang,
    locale,
    isAnonymous,
    updatedAt,
    hasBeenAnonymised,
    hasBeenAnonymisedBy,
    memberships = [],
    authenticationMethods = [],
  } = {}) {
    this.id = id;
    this.firstName = firstName;
    this.lastName = lastName;
    this.username = username;
    this.email = email && toLower(email);
    this.emailConfirmedAt = emailConfirmedAt;
    this.emailConfirmed = !!emailConfirmedAt && dayjs(emailConfirmedAt).isValid();
    this.createdAt = createdAt;
    this.lastPixCertifTermsOfServiceValidatedAt = lastPixCertifTermsOfServiceValidatedAt;
    this.lastDataProtectionPolicySeenAt = lastDataProtectionPolicySeenAt;
    this.pixCertifTermsOfServiceAccepted = pixCertifTermsOfServiceAccepted;
    this.hasSeenAssessmentInstructions = hasSeenAssessmentInstructions;
    this.hasSeenNewDashboardInfo = hasSeenNewDashboardInfo;
    this.lang = coerceLanguage(lang);
    this.locale = getNearestSupportedLocale(locale);
    this.isAnonymous = isAnonymous;
    this.memberships = memberships;
    this.updatedAt = updatedAt;
    this.authenticationMethods = authenticationMethods;
    this.hasBeenAnonymised = hasBeenAnonymised;
    this.hasBeenAnonymisedBy = hasBeenAnonymisedBy;
  }

  get isActive() {
    return this.isAnonymous || this.hasBeenAnonymised;
  }

  get shouldChangePassword() {
    const pixAuthenticationMethod = this.authenticationMethods.find(
      (authenticationMethod) => authenticationMethod.identityProvider === NON_OIDC_IDENTITY_PROVIDERS.PIX.code,
    );

    return pixAuthenticationMethod ? pixAuthenticationMethod.authenticationComplement?.shouldChangePassword : null;
  }

  get hasRevokedPassword() {
    const pixAuthenticationMethod = this.authenticationMethods.find(
      (authenticationMethod) => authenticationMethod.identityProvider === NON_OIDC_IDENTITY_PROVIDERS.PIX.code,
    );

    if (!pixAuthenticationMethod) {
      return false;
    }

    return new AuthenticationMethod.PixAuthenticationComplement(pixAuthenticationMethod.authenticationComplement)
      .hasRevokedPassword;
  }

  get passwordHash() {
    const pixAuthenticationMethod = this.authenticationMethods.find(
      (authenticationMethod) => authenticationMethod.identityProvider === NON_OIDC_IDENTITY_PROVIDERS.PIX.code,
    );

    return pixAuthenticationMethod ? pixAuthenticationMethod.authenticationComplement?.password : null;
  }

  changeLocale(newLocale) {
    if (!newLocale) {
      this.locale = getDefaultLocale();
      return true;
    }
    if (!this.locale || this.locale !== newLocale) {
      this.locale = getNearestSupportedLocale(newLocale);
      return true;
    }

    return false;
  }

  hasSameEmailAs(email) {
    return this.email?.toLowerCase() === email?.toLowerCase();
  }

  markEmailAsValid() {
    this.emailConfirmedAt = new Date();
  }

  anonymize(anonymizedByUserId) {
    return new User({
      ...this,
      createdAt: anonymizeGeneralizeDate(this.createdAt),
      updatedAt: anonymizeGeneralizeDate(new Date()),
      firstName: '(anonymised)',
      lastName: '(anonymised)',
      email: null,
      emailConfirmedAt: null,
      username: null,
      hasBeenAnonymised: true,
      hasBeenAnonymisedBy: anonymizedByUserId,
      lastPixCertifTermsOfServiceValidatedAt: null,
      lastDataProtectionPolicySeenAt: null,
    });
  }

  convertAnonymousToRealUser(userAttributes) {
    const date = new Date();
    return new User({
      ...this,
      ...userAttributes,
      isAnonymous: false,
      lastDataProtectionPolicySeenAt: date,
    });
  }

  mapToDatabaseDto() {
    return {
      id: this.id,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      firstName: this.firstName,
      lastName: this.lastName,
      username: this.username,
      email: this.email,
      emailConfirmedAt: this.emailConfirmedAt,
      lastPixCertifTermsOfServiceValidatedAt: this.lastPixCertifTermsOfServiceValidatedAt,
      lastDataProtectionPolicySeenAt: this.lastDataProtectionPolicySeenAt,
      pixCertifTermsOfServiceAccepted: this.pixCertifTermsOfServiceAccepted,
      hasSeenAssessmentInstructions: this.hasSeenAssessmentInstructions,
      hasSeenNewDashboardInfo: this.hasSeenNewDashboardInfo,
      lang: this.lang,
      locale: this.locale,
      isAnonymous: this.isAnonymous,
      hasBeenAnonymised: this.hasBeenAnonymised,
      hasBeenAnonymisedBy: this.hasBeenAnonymisedBy,
    };
  }
}
