import { expect } from 'chai';
import sinon from 'sinon';

import type { SessionAuthorization } from '../../../../../../src/certification/results/domain/models/SessionAuthorization.js';
import type { SessionForResultsSharing } from '../../../../../../src/certification/results/domain/read-models/SessionForResultsSharing.ts';
import { getCleaCertifiedCandidateBySession } from '../../../../../../src/certification/results/domain/usecases/get-clea-certified-candidate-by-session.ts';
import type { SessionStatus } from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const certificationBuilder = domainBuilder.certification as {
  shared: {
    sessionStatusBuilder: () => {
      created: () => { build: () => SessionStatus };
      processed: () => { build: () => SessionStatus };
    };
  };
  results: {
    sessionAuthorizationBuilder: () => {
      withParameters: (params: { id: number; sessionStatus: SessionStatus }) => { build: () => SessionAuthorization };
    };
    buildSessionForResultsSharing: (params: { id: number }) => SessionForResultsSharing;
  };
};

describe('Certification | Results | Unit | Domain | UseCases | get-clea-certified-candidate-by-session', function () {
  const sessionId = 123;
  let sessionAuthorizationAdapter: { find: sinon.SinonStub };
  let cleaCertifiedCandidateRepository: { findBySessionId: sinon.SinonStub };
  let sessionForResultsSharingRepository: { get: sinon.SinonStub };

  beforeEach(function () {
    sessionAuthorizationAdapter = { find: sinon.stub() };
    cleaCertifiedCandidateRepository = { findBySessionId: sinon.stub() };
    sessionForResultsSharingRepository = { get: sinon.stub() };
  });

  context('when the session does not exist', function () {
    it('throws a NotFoundError', async function () {
      // given
      sessionAuthorizationAdapter.find.withArgs({ sessionId }).resolves(null);

      // when
      const error = await catchErr(getCleaCertifiedCandidateBySession)({
        sessionId,
        sessionAuthorizationAdapter,
        cleaCertifiedCandidateRepository,
        sessionForResultsSharingRepository,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
    });
  });

  context('when the session is not published', function () {
    it('throws a NotFoundError', async function () {
      // given
      const sessionStatus = certificationBuilder.shared.sessionStatusBuilder().created().build();
      sessionAuthorizationAdapter.find
        .withArgs({ sessionId })
        .resolves(
          certificationBuilder.results
            .sessionAuthorizationBuilder()
            .withParameters({ id: sessionId, sessionStatus })
            .build(),
        );

      // when
      const error = await catchErr(getCleaCertifiedCandidateBySession)({
        sessionId,
        sessionAuthorizationAdapter,
        cleaCertifiedCandidateRepository,
        sessionForResultsSharingRepository,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
    });
  });

  context('when the session is published', function () {
    beforeEach(function () {
      const sessionStatus = certificationBuilder.shared.sessionStatusBuilder().processed().build();
      sessionAuthorizationAdapter.find
        .withArgs({ sessionId })
        .resolves(
          certificationBuilder.results
            .sessionAuthorizationBuilder()
            .withParameters({ id: sessionId, sessionStatus })
            .build(),
        );
    });

    it('returns the session and its CléA certified candidates', async function () {
      // given
      const session = certificationBuilder.results.buildSessionForResultsSharing({ id: sessionId });
      const cleaCertifiedCandidates = [
        domainBuilder.buildCleaCertifiedCandidate({ firstName: 'Jean-Mi' }),
        domainBuilder.buildCleaCertifiedCandidate({ firstName: 'Léane' }),
      ];
      cleaCertifiedCandidateRepository.findBySessionId.withArgs({ sessionId }).resolves(cleaCertifiedCandidates);
      sessionForResultsSharingRepository.get.withArgs(sessionId).resolves(session);

      // when
      const result = await getCleaCertifiedCandidateBySession({
        sessionId,
        sessionAuthorizationAdapter,
        cleaCertifiedCandidateRepository,
        sessionForResultsSharingRepository,
      });

      // then
      expect(result).to.deep.equal({ session, cleaCertifiedCandidateData: cleaCertifiedCandidates });
    });

    it('returns no candidate when nobody acquired CléA', async function () {
      // given
      const session = certificationBuilder.results.buildSessionForResultsSharing({ id: sessionId });
      cleaCertifiedCandidateRepository.findBySessionId.withArgs({ sessionId }).resolves([]);
      sessionForResultsSharingRepository.get.withArgs(sessionId).resolves(session);

      // when
      const result = await getCleaCertifiedCandidateBySession({
        sessionId,
        sessionAuthorizationAdapter,
        cleaCertifiedCandidateRepository,
        sessionForResultsSharingRepository,
      });

      // then
      expect(result).to.deep.equal({ session, cleaCertifiedCandidateData: [] });
    });

    it('throws a NotFoundError when the session information cannot be found', async function () {
      // given
      cleaCertifiedCandidateRepository.findBySessionId.withArgs({ sessionId }).resolves([]);
      sessionForResultsSharingRepository.get.withArgs(sessionId).resolves(null);

      // when
      const error = await catchErr(getCleaCertifiedCandidateBySession)({
        sessionId,
        sessionAuthorizationAdapter,
        cleaCertifiedCandidateRepository,
        sessionForResultsSharingRepository,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
    });
  });
});
