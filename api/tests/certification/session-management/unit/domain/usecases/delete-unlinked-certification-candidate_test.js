import { expect } from 'chai';
import sinon from 'sinon';

import { CertificationCandidateForbiddenDeletionError } from '../../../../../../src/certification/enrolment/domain/errors.js';
import { deleteUnlinkedCertificationCandidate } from '../../../../../../src/certification/enrolment/domain/usecases/delete-unlinked-certification-candidate.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | UseCase | delete-unlinked-certification-candidate', function () {
  let candidateId;
  let sessionId;
  let candidateRepository;
  let sessionAuthorizationAdapter;

  beforeEach(async function () {
    candidateId = 'dummy certification candidate id';
    sessionId = 456;
    candidateRepository = {
      get: sinon.stub(),
      remove: sinon.stub(),
    };
    sessionAuthorizationAdapter = {
      find: sinon.stub(),
    };
    candidateRepository.remove.withArgs({ id: candidateId }).resolves(true);
  });

  context('When the certification candidate is not linked to a user', function () {
    beforeEach(function () {
      candidateRepository.get
        .withArgs({ certificationCandidateId: candidateId })
        .resolves(domainBuilder.certification.enrolment.candidateBuilder().withParameters({ sessionId }).build());
    });

    context('When the session is created', function () {
      it('should delete the certification candidate', async function () {
        // given
        sessionAuthorizationAdapter.find.withArgs({ sessionId }).resolves(_buildSessionAuthorization('created'));

        // when
        const res = await deleteUnlinkedCertificationCandidate({
          sessionId,
          candidateId,
          candidateRepository,
          sessionAuthorizationAdapter,
        });

        // then
        expect(res).to.deep.equal(true);
      });
    });

    context('When the session is started', function () {
      it('should delete the certification candidate', async function () {
        // given
        sessionAuthorizationAdapter.find.withArgs({ sessionId }).resolves(_buildSessionAuthorization('started'));

        // when
        const res = await deleteUnlinkedCertificationCandidate({
          sessionId,
          candidateId,
          candidateRepository,
          sessionAuthorizationAdapter,
        });

        // then
        expect(res).to.deep.equal(true);
      });
    });

    context('When the session is finalized', function () {
      it('should throw a forbidden deletion error', async function () {
        // given
        sessionAuthorizationAdapter.find.withArgs({ sessionId }).resolves(_buildSessionAuthorization('finalized'));

        // when
        const err = await catchErr(deleteUnlinkedCertificationCandidate)({
          sessionId,
          candidateId,
          candidateRepository,
          sessionAuthorizationAdapter,
        });

        // then
        expect(err).to.be.instanceOf(CertificationCandidateForbiddenDeletionError);
        expect(err.message).to.equal("Il n'est plus possible de supprimer le candidat");
        expect(candidateRepository.remove).to.not.have.been.called;
      });
    });

    context('When the session does not exist', function () {
      it('should throw a not found error', async function () {
        // given
        sessionAuthorizationAdapter.find.withArgs({ sessionId }).resolves(null);

        // when
        const err = await catchErr(deleteUnlinkedCertificationCandidate)({
          sessionId,
          candidateId,
          candidateRepository,
          sessionAuthorizationAdapter,
        });

        // then
        expect(err).to.be.instanceOf(NotFoundError);
        expect(candidateRepository.remove).to.not.have.been.called;
      });
    });
  });

  context('When the certification candidate does not exist', function () {
    it('should throw an error', async function () {
      // given
      candidateRepository.get.withArgs({ certificationCandidateId: candidateId }).resolves(null);

      // when
      const error = await catchErr(deleteUnlinkedCertificationCandidate)({
        sessionId,
        candidateId,
        candidateRepository,
        sessionAuthorizationAdapter,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
    });
  });

  context('When the certification candidate is enrolled in another session', function () {
    it('should throw a not found error and not delete the candidate', async function () {
      // given
      candidateRepository.get
        .withArgs({ certificationCandidateId: candidateId })
        .resolves(domainBuilder.certification.enrolment.candidateBuilder().withParameters({ sessionId: 789 }).build());

      // when
      const error = await catchErr(deleteUnlinkedCertificationCandidate)({
        sessionId,
        candidateId,
        candidateRepository,
        sessionAuthorizationAdapter,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(candidateRepository.remove).to.not.have.been.called;
    });
  });

  context('When the certification candidate is reconciled', function () {
    it('should throw a forbidden deletion error', async function () {
      candidateRepository.get
        .withArgs({ certificationCandidateId: candidateId })
        .resolves(
          domainBuilder.certification.enrolment
            .candidateBuilder()
            .withParameters({ sessionId })
            .asReconciled({ userId: 123 })
            .build(),
        );

      // when
      const err = await catchErr(deleteUnlinkedCertificationCandidate)({
        sessionId,
        candidateId,
        candidateRepository,
        sessionAuthorizationAdapter,
      });

      // then
      expect(err).to.be.instanceOf(CertificationCandidateForbiddenDeletionError);
    });
  });
});

function _buildSessionAuthorization(status) {
  const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder()[status]().build();
  return domainBuilder.certification.enrolment
    .sessionAuthorizationBuilder()
    .withParameters({ sessionId: 456, sessionStatus, certificationCenterArchived: false })
    .build();
}
