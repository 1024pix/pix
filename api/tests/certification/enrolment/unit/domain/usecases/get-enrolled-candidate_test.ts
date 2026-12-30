import { expect } from 'chai';
import sinon from 'sinon';

import { getEnrolledCandidate } from '../../../../../../src/certification/enrolment/domain/usecases/get-enrolled-candidate.ts';
import { CertificationCandidateNotFoundError } from '../../../../../../src/certification/shared/domain/errors.js';
import { candidateBuilder } from '../../../../../tooling/domain-builder/factory/certification/enrolment/build-candidate.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Certification | Enrolment | Unit | UseCase | get-enrolled-candidate', function () {
  const sessionId = 456;
  const certificationCandidateId = 123;
  let candidateRepository: { get: sinon.SinonStub };

  beforeEach(function () {
    candidateRepository = { get: sinon.stub() };
  });

  it('should return the candidate enrolled in the session', async function () {
    // given
    const candidate = candidateBuilder().withParameters({ id: certificationCandidateId, sessionId }).build();
    candidateRepository.get.withArgs({ certificationCandidateId }).resolves(candidate);

    // when
    const result = await getEnrolledCandidate({ sessionId, certificationCandidateId, candidateRepository });

    // then
    expect(result).to.equal(candidate);
  });

  it('should throw a CertificationCandidateNotFoundError when the candidate does not exist', async function () {
    // given
    candidateRepository.get.resolves(null);

    // when
    const error = await catchErr(getEnrolledCandidate)({ sessionId, certificationCandidateId, candidateRepository });

    // then
    expect(error).to.be.instanceOf(CertificationCandidateNotFoundError);
  });

  it('should throw a CertificationCandidateNotFoundError when the candidate is enrolled in another session', async function () {
    // given
    const candidate = candidateBuilder().withParameters({ id: certificationCandidateId, sessionId: 789 }).build();
    candidateRepository.get.withArgs({ certificationCandidateId }).resolves(candidate);

    // when
    const error = await catchErr(getEnrolledCandidate)({ sessionId, certificationCandidateId, candidateRepository });

    // then
    expect(error).to.be.instanceOf(CertificationCandidateNotFoundError);
  });
});
