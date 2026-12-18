import { expect } from 'chai';
import sinon from 'sinon';

import { EnrolledCandidate } from '../../../../../../src/certification/enrolment/domain/read-models/EnrolledCandidate.js';
import { getEnrolledCandidatesInSession } from '../../../../../../src/certification/enrolment/domain/usecases/get-enrolled-candidates-in-session.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Certification | Enrolment | UseCase | get-enrolled-candidates-in-session', function () {
  it('returns the enrolled candidates sorted by name, with what can be done on them', async function () {
    // given
    const sessionId = 456;
    const zoe = domainBuilder.certification.enrolment
      .candidateBuilder()
      .withIdentity({ firstName: 'Zoé', lastName: 'Martin' })
      .withParameters({ id: 1, sessionId })
      .build();
    const alice = domainBuilder.certification.enrolment
      .candidateBuilder()
      .withIdentity({ firstName: 'Alice', lastName: 'Martin' })
      .withParameters({ id: 2, sessionId })
      .asReconciled({ userId: 789 })
      .build();
    const candidateRepository = { findBySessionId: sinon.stub() };
    candidateRepository.findBySessionId.withArgs({ sessionId }).resolves([zoe, alice]);
    const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().started().build();
    const sessionAuthorization = domainBuilder.certification.enrolment
      .sessionAuthorizationBuilder()
      .withParameters({ id: sessionId, sessionStatus, certificationCenterArchived: false })
      .build();
    const sessionAuthorizationAdapter = { find: sinon.stub() };
    sessionAuthorizationAdapter.find.withArgs({ sessionId }).resolves(sessionAuthorization);

    // when
    const enrolledCandidates = await getEnrolledCandidatesInSession({
      sessionId,
      candidateRepository,
      sessionAuthorizationAdapter,
    });

    // then
    expect(enrolledCandidates).to.deep.equal([
      new EnrolledCandidate({ ...alice, canBeUpdated: false, canBeDeleted: false }),
      new EnrolledCandidate({ ...zoe, canBeUpdated: true, canBeDeleted: true }),
    ]);
    expect(enrolledCandidates[0]).to.be.instanceOf(EnrolledCandidate);
  });
});
