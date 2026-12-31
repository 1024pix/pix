import { expect } from 'chai';
import sinon from 'sinon';

import { FinalizedSession } from '../../../../../../src/certification/session-management/domain/models/FinalizedSession.js';
import { unpublishSession } from '../../../../../../src/certification/session-management/domain/usecases/unpublish-session.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Session-Management | Unit | Domain | Use Cases | unpublish-session', function () {
  let certificationRepository;
  let sessionManagementRepository;
  let finalizedSessionRepository;
  let certificationResultAdapter;

  beforeEach(function () {
    sinon.stub(DomainTransaction, 'execute').callsFake((lambda) => lambda());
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
      deleteCertificationResults: sinon.stub().resolves(),
    };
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
    });

    // then
    expect(error).to.deepEqualInstance(new NotFoundError("La session n'existe pas ou son accès est restreint"));
    expect(certificationResultAdapter.deleteCertificationResults).to.not.have.been.called;
  });

  it('unpublishes the session, deletes its certification results and returns it', async function () {
    // given
    const sessionId = 123;
    const publishedSession = domainBuilder.certification.sessionManagement.buildSessionManagement({
      id: sessionId,
      publishedAt: new Date('2020-01-01'),
    });
    const unpublishedSession = domainBuilder.certification.sessionManagement.buildSessionManagement({
      id: sessionId,
      publishedAt: null,
    });
    const getSession = sessionManagementRepository.get.withArgs({ id: sessionId });
    getSession.onFirstCall().resolves(publishedSession);
    getSession.onSecondCall().resolves(unpublishedSession);
    const finalizedSession = new FinalizedSession({ sessionId, publishSession: new Date('2020-01-01') });
    finalizedSessionRepository.get.withArgs({ sessionId }).resolves(finalizedSession);

    // when
    const actualSession = await unpublishSession({
      sessionId,
      certificationRepository,
      sessionManagementRepository,
      finalizedSessionRepository,
      certificationResultAdapter,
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
    expect(actualSession).to.equal(unpublishedSession);
  });
});
