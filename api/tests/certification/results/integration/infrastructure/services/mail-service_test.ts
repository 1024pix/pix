import { expect } from 'chai';
import type { I18n } from 'i18n';
import sinon from 'sinon';

import { CertificationResultsLinkByEmailToken } from '../../../../../../src/certification/results/domain/models/tokens/CertificationResultsLinkByEmailToken.js';
import * as mailService from '../../../../../../src/certification/results/infrastructure/services/mail-service.ts';
import { getI18n } from '../../../../../../src/shared/infrastructure/i18n/i18n.js';
import { EmailingAttempt } from '../../../../../../src/shared/mail/domain/models/EmailingAttempt.js';
import { mailer } from '../../../../../../src/shared/mail/infrastructure/services/mailer.js';

describe('Certification | Results | Integration | Infrastructure | Services | Mail Service', function () {
  describe('#sendCleaResultsToReferer', function () {
    it('sends the CléA results notification to the referer and returns the emailing attempt', async function () {
      // given
      const emailingAttempt = EmailingAttempt.success('referent@example.net');
      const sendEmail = sinon.stub(mailer, 'sendEmail').resolves(emailingAttempt);

      // when
      const result = await mailService.sendCleaResultsToReferer({
        email: 'referent@example.net',
        sessionId: 123,
        sessionDate: '2022-01-31',
      });

      // then
      expect(sendEmail).to.have.been.calledOnceWithExactly({
        from: 'ne-pas-repondre@pix.fr',
        fromName: 'PIX - Ne pas répondre',
        to: 'referent@example.net',
        template: mailer.acquiredCleaResultTemplateId as string,
        variables: { sessionId: 123, sessionDate: '31/01/2022' },
      });
      expect(result).to.equal(emailingAttempt);
    });
  });

  describe('#sendResultsLinkToRecipient', function () {
    it('sends a link to download the session results, valid for 30 days, and returns the emailing attempt', async function () {
      // given
      const emailingAttempt = EmailingAttempt.success('prescripteur@example.net');
      const sendEmail = sinon.stub(mailer, 'sendEmail').resolves(emailingAttempt);
      sinon
        .stub(CertificationResultsLinkByEmailToken, 'generate')
        .withArgs({ sessionId: 3, resultRecipientEmail: 'prescripteur@example.net', daysBeforeExpiration: 30 })
        .returns('token-1');
      const link = 'https://app.test.pix.org/api/sessions/download-results/token-1';
      const i18nFr = getI18n('fr') as I18n;
      const i18nEn = getI18n('en') as I18n;

      // when
      const result = await mailService.sendResultsLinkToRecipient({
        email: 'prescripteur@example.net',
        sessionId: 3,
        sessionDate: '2020-10-03',
        certificationCenterName: 'Vincennes',
      });

      // then
      expect(sendEmail).to.have.been.calledOnceWithExactly({
        from: 'ne-pas-repondre@pix.fr',
        fromName: 'PIX - Ne pas répondre / PIX - Noreply',
        to: 'prescripteur@example.net',
        template: 'test-certification-result-template-id',
        variables: {
          certificationCenterName: 'Vincennes',
          sessionId: 3,
          sessionDate: '03/10/2020',
          fr: {
            homeName: 'pix.fr',
            homeUrl: 'https://pix.fr',
            homeNameInternational: 'pix.org',
            homeUrlInternational: 'https://pix.org/fr',
            link: `${link}?locale=fr`,
            title: i18nFr.__('certification-result-email.title', { sessionId: '3' }),
            doNotReply: i18nFr.__('certification-result-email.params.doNotReply'),
            download: i18nFr.__('certification-result-email.params.download'),
            emailValidFor: i18nFr.__('certification-result-email.params.emailValidFor'),
            findOutMore: i18nFr.__('certification-result-email.params.findOutMore'),
            findOutMoreFranceSuffix: i18nFr.__('certification-result-email.params.findOutMoreFranceSuffix'),
            findOutMoreInternationalSuffix: i18nFr.__(
              'certification-result-email.params.findOutMoreInternationalSuffix',
            ),
            guidelines: i18nFr.__('certification-result-email.params.guidelines'),
            guidelinesLinkName: i18nFr.__('certification-result-email.params.guidelinesLinkName'),
            overviewText: i18nFr.__('certification-result-email.params.overviewText'),
            resultsAvailable: i18nFr.__('certification-result-email.params.resultsAvailable'),
            subject: i18nFr.__('certification-result-email.params.subject'),
            viewResultsInProfile: i18nFr.__('certification-result-email.params.viewResultsInProfile'),
          },
          en: {
            homeName: 'pix.org',
            homeUrl: 'https://pix.org/en',
            link: `${link}?locale=en`,
            title: i18nEn.__('certification-result-email.title', { sessionId: '3' }),
            doNotReply: i18nEn.__('certification-result-email.params.doNotReply'),
            download: i18nEn.__('certification-result-email.params.download'),
            emailValidFor: i18nEn.__('certification-result-email.params.emailValidFor'),
            findOutMore: i18nEn.__('certification-result-email.params.findOutMore'),
            findOutMoreFranceSuffix: i18nEn.__('certification-result-email.params.findOutMoreFranceSuffix'),
            findOutMoreInternationalSuffix: i18nEn.__(
              'certification-result-email.params.findOutMoreInternationalSuffix',
            ),
            guidelines: i18nEn.__('certification-result-email.params.guidelines'),
            guidelinesLinkName: i18nEn.__('certification-result-email.params.guidelinesLinkName'),
            overviewText: i18nEn.__('certification-result-email.params.overviewText'),
            resultsAvailable: i18nEn.__('certification-result-email.params.resultsAvailable'),
            subject: i18nEn.__('certification-result-email.params.subject'),
            viewResultsInProfile: i18nEn.__('certification-result-email.params.viewResultsInProfile'),
          },
        },
      });
      expect(result).to.equal(emailingAttempt);
    });
  });
});
