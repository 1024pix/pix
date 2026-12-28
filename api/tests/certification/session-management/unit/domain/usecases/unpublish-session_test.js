import { expect } from 'chai';
import sinon from 'sinon';

import { FinalizedSession } from '../../../../../../src/certification/session-management/domain/models/FinalizedSession.js';
import { unpublishSession } from '../../../../../../src/certification/session-management/domain/usecases/unpublish-session.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { CertificationResultsDeletedEvent } from '../../../../../../src/shared/domain/events/CertificationResultsDeletedEvent.ts';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session-Management | Unit | Domain | Use Cases | unpublish-session', function () {
  let certificationRepository;
  let sessionManagementRepository;
  let finalizedSessionRepository;
  let certificationResultAdapter;
  let eventJobPublisherService;

  beforeEach(function () {
    certificationRepository = {
      unpublishCertificationCoursesBySessionId: sinon.stub(),
    };
    sessionManagementRepository = {
      get: sinon.stub(),
      updatePublishedAt: sinon.stub(),
    };
    finalizedSessionRepository = {
      get: sinon.stub(),
      save: sinon.stub(),
    };
    sessionManagementRepository.flagResultsAsSentToPrescriber = sinon.stub();
    certificationResultAdapter = {
      deleteCertificationResults: sinon.stub().resolves([]),
    };
    eventJobPublisherService = { publishEvent: sinon.stub().resolves() };
  });

  it('throws a NotFoundError when no session is found', async function () {
    // given
    sessionManagementRepository.get.withArgs({ id: 99 }).resolves(null);

    // when
    const error = await catchErr(unpublishSession)({
      sessionId: 99,
      certificationRepository,
      sessionManagementRepository,
      finalizedSessionRepository,
      certificationResultAdapter,
      eventJobPublisherService,
    });

    // then
    expect(error).to.deepEqualInstance(new NotFoundError("La session n'existe pas ou son accès est restreint"));
    expect(certificationResultAdapter.deleteCertificationResults).to.not.have.been.called;
    expect(eventJobPublisherService.publishEvent).to.not.have.been.called;
  });

  it('unpublishes the session, deletes its certification results and returns it', async function () {
    // given
    const sessionId = 123;
    const expectedSession = domainBuilder.certification.sessionManagement.buildSessionManagement({
      id: sessionId,
      publishedAt: new Date('2020-01-01'),
    });
    sessionManagementRepository.get.withArgs({ id: sessionId }).resolves(expectedSession);
    const finalizedSession = new FinalizedSession({ sessionId, publishSession: new Date('2020-01-01') });
    finalizedSessionRepository.get.withArgs({ sessionId }).resolves(finalizedSession);

    // when
    const actualSession = await unpublishSession({
      sessionId,
      certificationRepository,
      sessionManagementRepository,
      finalizedSessionRepository,
      certificationResultAdapter,
      eventJobPublisherService,
    });

    // then
    expect(certificationRepository.unpublishCertificationCoursesBySessionId).to.have.been.calledWithExactly({
      sessionId,
    });
    expect(sessionManagementRepository.updatePublishedAt).to.have.been.calledWithExactly({
      id: sessionId,
      publishedAt: null,
    });
    expect(finalizedSession.publishedAt).to.be.null;
    expect(finalizedSessionRepository.save).to.be.calledWith({ finalizedSession });
    expect(certificationResultAdapter.deleteCertificationResults).to.have.been.calledOnceWithExactly({
      sessionId,
    });
    expect(actualSession).to.deep.equal({
      ...expectedSession,
      publishedAt: null,
    });
  });

  context('certification results deletion event', function () {
    const sessionId = 123;

    beforeEach(function () {
      sinon.useFakeTimers({ now: new Date('2026-12-28T10:00:00Z'), toFake: ['Date'] });
      sessionManagementRepository.get
        .withArgs({ id: sessionId })
        .resolves(domainBuilder.certification.sessionManagement.buildSessionManagement({ id: sessionId }));
      finalizedSessionRepository.get.withArgs({ sessionId }).resolves(new FinalizedSession({ sessionId }));
    });

    it('publishes the certification results that have been deleted', async function () {
      // given
      const deletedCertificationResults = [
        { certificationResultId: '00000000-0000-4000-8000-000000000001', certificationCourseId: 1 },
      ];
      certificationResultAdapter.deleteCertificationResults
        .withArgs({ sessionId })
        .resolves(deletedCertificationResults);

      // when
      await unpublishSession({
        sessionId,
        certificationRepository,
        sessionManagementRepository,
        finalizedSessionRepository,
        certificationResultAdapter,
        eventJobPublisherService,
      });

      // then
      expect(eventJobPublisherService.publishEvent).to.have.been.calledOnce;
      const event = eventJobPublisherService.publishEvent.firstCall.args[0];
      expect(event).to.be.instanceOf(CertificationResultsDeletedEvent);
      expect(event.payload).to.deep.equal({
        sessionId,
        deletedAt: new Date('2026-12-28T10:00:00Z'),
        deletedCertificationResults,
      });
    });

    it('publishes nothing when no certification result has been deleted', async function () {
      // given
      certificationResultAdapter.deleteCertificationResults.withArgs({ sessionId }).resolves([]);

      // when
      await unpublishSession({
        sessionId,
        certificationRepository,
        sessionManagementRepository,
        finalizedSessionRepository,
        certificationResultAdapter,
        eventJobPublisherService,
      });

      // then
      expect(eventJobPublisherService.publishEvent).to.not.have.been.called;
    });
  });
});
