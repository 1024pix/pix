import { expect } from 'chai';
import sinon from 'sinon';

import { SendingEmailToResultRecipientError } from '../../../../../../src/certification/results/domain/errors.js';
import type { ResultRecipient } from '../../../../../../src/certification/results/domain/read-models/ResultRecipient.ts';
import type { SessionForResultsSharing } from '../../../../../../src/certification/results/domain/read-models/SessionForResultsSharing.ts';
import { sendResultsToPrescribers } from '../../../../../../src/certification/results/domain/usecases/send-results-to-prescribers.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { EmailingAttempt } from '../../../../../../src/shared/mail/domain/models/EmailingAttempt.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const certificationDomainBuilder = domainBuilder.certification as {
  results: {
    buildSessionForResultsSharing: (params: Partial<SessionForResultsSharing>) => SessionForResultsSharing;
    buildResultRecipient: (params: { email: string }) => ResultRecipient;
  };
};

describe('Certification | Results | Unit | Domain | UseCases | send-results-to-prescribers', function () {
  const sessionId = 123;
  const publishedAt = new Date('2026-01-15T10:00:00Z');
  let sessionForResultsSharingRepository: { get: sinon.SinonStub; flagResultsAsSentToPrescriber: sinon.SinonStub };
  let resultRecipientRepository: { findBySession: sinon.SinonStub };
  let mailService: { sendResultsLinkToRecipient: sinon.SinonStub };

  beforeEach(function () {
    sessionForResultsSharingRepository = { get: sinon.stub(), flagResultsAsSentToPrescriber: sinon.stub() };
    resultRecipientRepository = { findBySession: sinon.stub() };
    mailService = { sendResultsLinkToRecipient: sinon.stub() };

    sessionForResultsSharingRepository.get.withArgs(sessionId).resolves(
      certificationDomainBuilder.results.buildSessionForResultsSharing({
        id: sessionId,
        date: '2026-01-10',
        certificationCenter: 'Centre des Anges',
      }),
    );
  });

  it('sends the results link to every result recipient and flags the results as sent at the publication date', async function () {
    // given
    resultRecipientRepository.findBySession
      .withArgs({ sessionId })
      .resolves([
        certificationDomainBuilder.results.buildResultRecipient({ email: 'prescripteur1@example.net' }),
        certificationDomainBuilder.results.buildResultRecipient({ email: 'prescripteur2@example.net' }),
      ]);
    mailService.sendResultsLinkToRecipient.callsFake(({ email }: { email: string }) =>
      Promise.resolve(EmailingAttempt.success(email)),
    );

    // when
    await sendResultsToPrescribers({
      sessionId,
      publishedAt,
      sessionForResultsSharingRepository,
      resultRecipientRepository,
      mailService,
    });

    // then
    expect(mailService.sendResultsLinkToRecipient).to.have.callCount(2);
    expect(mailService.sendResultsLinkToRecipient.firstCall).to.have.been.calledWithExactly({
      email: 'prescripteur1@example.net',
      sessionId,
      sessionDate: '2026-01-10',
      certificationCenterName: 'Centre des Anges',
    });
    expect(mailService.sendResultsLinkToRecipient.secondCall).to.have.been.calledWithExactly({
      email: 'prescripteur2@example.net',
      sessionId,
      sessionDate: '2026-01-10',
      certificationCenterName: 'Centre des Anges',
    });
    expect(sessionForResultsSharingRepository.flagResultsAsSentToPrescriber).to.have.been.calledOnceWithExactly({
      sessionId,
      resultsSentToPrescriberAt: publishedAt,
    });
  });

  it('neither sends an email nor flags the results as sent when there is no result recipient', async function () {
    // given
    resultRecipientRepository.findBySession.withArgs({ sessionId }).resolves([]);

    // when
    await sendResultsToPrescribers({
      sessionId,
      publishedAt,
      sessionForResultsSharingRepository,
      resultRecipientRepository,
      mailService,
    });

    // then
    expect(mailService.sendResultsLinkToRecipient).to.have.callCount(0);
    expect(sessionForResultsSharingRepository.flagResultsAsSentToPrescriber).to.have.callCount(0);
  });

  it('sends to every recipient, then throws a SendingEmailToResultRecipientError without flagging the results as sent when some emails failed', async function () {
    // given
    resultRecipientRepository.findBySession
      .withArgs({ sessionId })
      .resolves([
        certificationDomainBuilder.results.buildResultRecipient({ email: 'en-echec@example.net' }),
        certificationDomainBuilder.results.buildResultRecipient({ email: 'prescripteur@example.net' }),
      ]);
    mailService.sendResultsLinkToRecipient
      .withArgs(sinon.match({ email: 'en-echec@example.net' }))
      .resolves(EmailingAttempt.failure('en-echec@example.net', 'INVALID_DOMAIN', 'no MX record'));
    mailService.sendResultsLinkToRecipient
      .withArgs(sinon.match({ email: 'prescripteur@example.net' }))
      .resolves(EmailingAttempt.success('prescripteur@example.net'));

    // when
    const error = await catchErr(sendResultsToPrescribers)({
      sessionId,
      publishedAt,
      sessionForResultsSharingRepository,
      resultRecipientRepository,
      mailService,
    });

    // then
    expect(mailService.sendResultsLinkToRecipient).to.have.callCount(2);
    expect(error).to.be.instanceOf(SendingEmailToResultRecipientError);
    expect(error.message).to.equal(
      "Échec lors de l'envoi des résultats au(x) destinataire(s) : en-echec@example.net (INVALID_DOMAIN: no MX record)",
    );
    expect(sessionForResultsSharingRepository.flagResultsAsSentToPrescriber).to.have.callCount(0);
  });

  it('throws a NotFoundError when the session does not exist', async function () {
    // given
    sessionForResultsSharingRepository.get.withArgs(sessionId).resolves(null);

    // when
    const error = await catchErr(sendResultsToPrescribers)({
      sessionId,
      publishedAt,
      sessionForResultsSharingRepository,
      resultRecipientRepository,
      mailService,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(mailService.sendResultsLinkToRecipient).to.have.callCount(0);
    expect(sessionForResultsSharingRepository.flagResultsAsSentToPrescriber).to.have.callCount(0);
  });
});
