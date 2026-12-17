import { expect } from 'chai';
import sinon from 'sinon';

import { SendingEmailToRefererError } from '../../../../../../src/certification/results/domain/errors.js';
import type { ResultRecipient } from '../../../../../../src/certification/results/domain/read-models/ResultRecipient.ts';
import type { SessionForResultsSharing } from '../../../../../../src/certification/results/domain/read-models/SessionForResultsSharing.ts';
import { sendCleaResultsToReferers } from '../../../../../../src/certification/results/domain/usecases/send-clea-results-to-referers.ts';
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

describe('Certification | Results | Unit | Domain | UseCases | send-clea-results-to-referers', function () {
  const sessionId = 123;
  let newCertificationResultRepository: { hasSomeCleaAcquiredBySessionId: sinon.SinonStub };
  let resultRecipientRepository: { findCleaReferersBySession: sinon.SinonStub };
  let sessionForResultsSharingRepository: { get: sinon.SinonStub };
  let mailService: { sendCleaResultsToReferer: sinon.SinonStub };
  let logger: { error: sinon.SinonStub };

  beforeEach(function () {
    newCertificationResultRepository = { hasSomeCleaAcquiredBySessionId: sinon.stub() };
    resultRecipientRepository = { findCleaReferersBySession: sinon.stub() };
    sessionForResultsSharingRepository = { get: sinon.stub() };
    mailService = { sendCleaResultsToReferer: sinon.stub() };
    logger = { error: sinon.stub() };

    sessionForResultsSharingRepository.get
      .withArgs(sessionId)
      .resolves(
        certificationDomainBuilder.results.buildSessionForResultsSharing({ id: sessionId, date: '2026-01-10' }),
      );
  });

  it('sends the CléA results notification to every referer when the session has acquired CléA', async function () {
    // given
    newCertificationResultRepository.hasSomeCleaAcquiredBySessionId.withArgs(sessionId).resolves(true);
    resultRecipientRepository.findCleaReferersBySession
      .withArgs({ sessionId })
      .resolves([
        certificationDomainBuilder.results.buildResultRecipient({ email: 'referent1@example.net' }),
        certificationDomainBuilder.results.buildResultRecipient({ email: 'referent2@example.net' }),
      ]);
    mailService.sendCleaResultsToReferer.callsFake(({ email }: { email: string }) =>
      Promise.resolve(EmailingAttempt.success(email)),
    );

    // when
    await sendCleaResultsToReferers({
      sessionId,
      newCertificationResultRepository,
      resultRecipientRepository,
      sessionForResultsSharingRepository,
      mailService,
      logger,
    });

    // then
    expect(mailService.sendCleaResultsToReferer).to.have.callCount(2);
    expect(mailService.sendCleaResultsToReferer.firstCall).to.have.been.calledWithExactly({
      email: 'referent1@example.net',
      sessionId,
      sessionDate: '2026-01-10',
    });
    expect(mailService.sendCleaResultsToReferer.secondCall).to.have.been.calledWithExactly({
      email: 'referent2@example.net',
      sessionId,
      sessionDate: '2026-01-10',
    });
    expect(logger.error).to.have.callCount(0);
  });

  it('does not send any email when the session has no acquired CléA', async function () {
    // given
    newCertificationResultRepository.hasSomeCleaAcquiredBySessionId.withArgs(sessionId).resolves(false);

    // when
    await sendCleaResultsToReferers({
      sessionId,
      newCertificationResultRepository,
      resultRecipientRepository,
      sessionForResultsSharingRepository,
      mailService,
      logger,
    });

    // then
    expect(mailService.sendCleaResultsToReferer).to.have.callCount(0);
    expect(logger.error).to.have.callCount(0);
  });

  it('logs an error without sending any email when the certification center has no referer', async function () {
    // given
    newCertificationResultRepository.hasSomeCleaAcquiredBySessionId.withArgs(sessionId).resolves(true);
    resultRecipientRepository.findCleaReferersBySession.withArgs({ sessionId }).resolves([]);

    // when
    await sendCleaResultsToReferers({
      sessionId,
      newCertificationResultRepository,
      resultRecipientRepository,
      sessionForResultsSharingRepository,
      mailService,
      logger,
    });

    // then
    expect(mailService.sendCleaResultsToReferer).to.have.callCount(0);
    expect(logger.error).to.have.been.calledOnceWithExactly(
      'Session with acquired CléA certifications but no referer in its certification center: no email sent',
    );
  });

  it('sends to every referer, then throws a SendingEmailToRefererError when some emails failed', async function () {
    // given
    newCertificationResultRepository.hasSomeCleaAcquiredBySessionId.withArgs(sessionId).resolves(true);
    resultRecipientRepository.findCleaReferersBySession
      .withArgs({ sessionId })
      .resolves([
        certificationDomainBuilder.results.buildResultRecipient({ email: 'en-echec@example.net' }),
        certificationDomainBuilder.results.buildResultRecipient({ email: 'referent@example.net' }),
      ]);
    mailService.sendCleaResultsToReferer
      .withArgs(sinon.match({ email: 'en-echec@example.net' }))
      .resolves(EmailingAttempt.failure('en-echec@example.net', 'PROVIDER_ERROR', 'timeout'));
    mailService.sendCleaResultsToReferer
      .withArgs(sinon.match({ email: 'referent@example.net' }))
      .resolves(EmailingAttempt.success('referent@example.net'));

    // when
    const error = await catchErr(sendCleaResultsToReferers)({
      sessionId,
      newCertificationResultRepository,
      resultRecipientRepository,
      sessionForResultsSharingRepository,
      mailService,
      logger,
    });

    // then
    expect(mailService.sendCleaResultsToReferer).to.have.callCount(2);
    expect(error).to.be.instanceOf(SendingEmailToRefererError);
    expect(error.message).to.equal(
      "Échec lors de l'envoi du mail au(x) référent(s) du centre de certification : en-echec@example.net (PROVIDER_ERROR: timeout)",
    );
  });

  it('throws a NotFoundError when the session does not exist', async function () {
    // given
    newCertificationResultRepository.hasSomeCleaAcquiredBySessionId.withArgs(sessionId).resolves(true);
    resultRecipientRepository.findCleaReferersBySession
      .withArgs({ sessionId })
      .resolves([certificationDomainBuilder.results.buildResultRecipient({ email: 'referent@example.net' })]);
    sessionForResultsSharingRepository.get.withArgs(sessionId).resolves(null);

    // when
    const error = await catchErr(sendCleaResultsToReferers)({
      sessionId,
      newCertificationResultRepository,
      resultRecipientRepository,
      sessionForResultsSharingRepository,
      mailService,
      logger,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(mailService.sendCleaResultsToReferer).to.have.callCount(0);
  });
});
