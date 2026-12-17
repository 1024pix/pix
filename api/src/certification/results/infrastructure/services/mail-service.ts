import type { I18n } from 'i18n';

import { getPixAppUrl, getPixWebsiteDomain, getPixWebsiteUrl } from '../../../../shared/domain/services/url-service.js';
import { getI18n } from '../../../../shared/infrastructure/i18n/i18n.js';
import type { EmailingAttempt } from '../../../../shared/mail/domain/models/EmailingAttempt.js';
import { mailer } from '../../../../shared/mail/infrastructure/services/mailer.js';
import { CertificationResultsLinkByEmailToken } from '../../domain/models/tokens/CertificationResultsLinkByEmailToken.js';

const EMAIL_ADDRESS_NO_RESPONSE = 'ne-pas-repondre@pix.fr';
const RESULTS_LINK_VALIDITY_IN_DAYS = 30;

export async function sendCleaResultsToReferer({
  email,
  sessionId,
  sessionDate,
}: {
  email: string;
  sessionId: number;
  sessionDate: string;
}): Promise<EmailingAttempt> {
  const i18nFr = getI18n('fr') as I18n;

  return mailer.sendEmail({
    from: EMAIL_ADDRESS_NO_RESPONSE,
    fromName: i18nFr.__('email-sender-name.pix-app'),
    to: email,
    template: mailer.acquiredCleaResultTemplateId as string,
    variables: { sessionId, sessionDate: formatSessionDate(sessionDate) },
  });
}

export async function sendResultsLinkToRecipient({
  email,
  sessionId,
  sessionDate,
  certificationCenterName,
}: {
  email: string;
  sessionId: number;
  sessionDate: string;
  certificationCenterName: string;
}): Promise<EmailingAttempt> {
  const token = CertificationResultsLinkByEmailToken.generate({
    sessionId,
    resultRecipientEmail: email,
    daysBeforeExpiration: RESULTS_LINK_VALIDITY_IN_DAYS,
  });
  const pathname = `/api/sessions/download-results/${token}`;
  const i18nFr = getI18n('fr') as I18n;
  const i18nEn = getI18n('en') as I18n;

  return mailer.sendEmail({
    from: EMAIL_ADDRESS_NO_RESPONSE,
    fromName: `${i18nFr.__('email-sender-name.pix-app')} / ${i18nEn.__('email-sender-name.pix-app')}`,
    to: email,
    template: mailer.certificationResultTemplateId as string,
    variables: {
      certificationCenterName,
      sessionId,
      sessionDate: formatSessionDate(sessionDate),
      fr: {
        homeName: getPixWebsiteDomain('fr-FR'),
        homeUrl: getPixWebsiteUrl('fr-FR'),
        homeNameInternational: getPixWebsiteDomain('fr'),
        homeUrlInternational: getPixWebsiteUrl('fr'),
        link: getPixAppUrl('fr', { pathname }),
        ...translateResultsLinkEmail(i18nFr, sessionId),
      },
      en: {
        homeName: getPixWebsiteDomain('en'),
        homeUrl: getPixWebsiteUrl('en'),
        link: getPixAppUrl('en', { pathname }),
        ...translateResultsLinkEmail(i18nEn, sessionId),
      },
    },
  });
}

function translateResultsLinkEmail(i18n: I18n, sessionId: number) {
  return {
    title: i18n.__('certification-result-email.title', { sessionId: String(sessionId) }),
    doNotReply: i18n.__('certification-result-email.params.doNotReply'),
    download: i18n.__('certification-result-email.params.download'),
    emailValidFor: i18n.__('certification-result-email.params.emailValidFor'),
    findOutMore: i18n.__('certification-result-email.params.findOutMore'),
    findOutMoreFranceSuffix: i18n.__('certification-result-email.params.findOutMoreFranceSuffix'),
    findOutMoreInternationalSuffix: i18n.__('certification-result-email.params.findOutMoreInternationalSuffix'),
    guidelines: i18n.__('certification-result-email.params.guidelines'),
    guidelinesLinkName: i18n.__('certification-result-email.params.guidelinesLinkName'),
    overviewText: i18n.__('certification-result-email.params.overviewText'),
    resultsAvailable: i18n.__('certification-result-email.params.resultsAvailable'),
    subject: i18n.__('certification-result-email.params.subject'),
    viewResultsInProfile: i18n.__('certification-result-email.params.viewResultsInProfile'),
  };
}

function formatSessionDate(sessionDate: string): string {
  return sessionDate.split('-').reverse().join('/');
}
