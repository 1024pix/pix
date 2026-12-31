import { expect } from 'chai';
import sinon from 'sinon';

import { authorizeCandidateToStart } from '../../../../../../src/certification/session-management/domain/usecases/authorize-candidate-to-start.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | authorize-candidate-to-start', function () {
  it('should authorize the candidate and log the event at the authorization date', async function () {
    // given
    const authorizedToStartAt = new Date('2021-02-03');
    const dependencies = {
      supervisedCandidateRepository: { authorizeToStart: sinon.stub() },
      eventAdapter: { onCandidateAuthorizedToStart: sinon.stub().resolves() },
    };
    dependencies.supervisedCandidateRepository.authorizeToStart.withArgs(99).resolves(authorizedToStartAt);

    // when
    await authorizeCandidateToStart({ candidateId: 99, ...dependencies });

    // then
    expect(dependencies.supervisedCandidateRepository.authorizeToStart).to.have.been.calledOnceWithExactly(99);
    expect(dependencies.eventAdapter.onCandidateAuthorizedToStart).to.have.been.calledOnceWithExactly({
      candidateId: 99,
      authorizedToStartAt,
    });
  });
});
