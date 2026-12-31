import { expect } from 'chai';
import sinon from 'sinon';

import { authorizeCandidateToResume } from '../../../../../../src/certification/session-management/domain/usecases/authorize-candidate-to-resume.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | authorize-candidate-to-resume', function () {
  it('should authorize the candidate and log the event at the authorization date', async function () {
    // given
    const authorizedToStartAt = new Date('2021-02-03');
    const dependencies = {
      supervisedCandidateRepository: { authorizeToStart: sinon.stub() },
      eventAdapter: { onCandidateAuthorizedToResume: sinon.stub().resolves() },
    };
    dependencies.supervisedCandidateRepository.authorizeToStart.withArgs(99).resolves(authorizedToStartAt);

    // when
    await authorizeCandidateToResume({ candidateId: 99, ...dependencies });

    // then
    expect(dependencies.supervisedCandidateRepository.authorizeToStart).to.have.been.calledOnceWithExactly(99);
    expect(dependencies.eventAdapter.onCandidateAuthorizedToResume).to.have.been.calledOnceWithExactly({
      candidateId: 99,
      authorizedToStartAt,
    });
  });
});
