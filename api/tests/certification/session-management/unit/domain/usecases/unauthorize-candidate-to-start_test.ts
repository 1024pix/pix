import { expect } from 'chai';
import sinon from 'sinon';

import { unauthorizeCandidateToStart } from '../../../../../../src/certification/session-management/domain/usecases/unauthorize-candidate-to-start.ts';

describe('Certification | Session-management | Unit | Domain | UseCases | unauthorize-candidate-to-start', function () {
  it('should unauthorize the candidate and log the event', async function () {
    // given
    const dependencies = {
      supervisedCandidateRepository: { unauthorizeToStart: sinon.stub().resolves() },
      eventAdapter: { onCandidateUnauthorizedToStart: sinon.stub().resolves() },
    };

    // when
    await unauthorizeCandidateToStart({ candidateId: 99, ...dependencies });

    // then
    expect(dependencies.supervisedCandidateRepository.unauthorizeToStart).to.have.been.calledOnceWithExactly(99);
    expect(dependencies.eventAdapter.onCandidateUnauthorizedToStart).to.have.been.calledOnceWithExactly({
      candidateId: 99,
    });
  });
});
