import { expect } from 'chai';

import { EnrolledCandidate } from '../../../../../../src/certification/enrolment/domain/read-models/EnrolledCandidate.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Certification | Enrolment | Domain | Read-Models | EnrolledCandidate', function () {
  describe('#fromCandidate', function () {
    it('keeps the candidate data', function () {
      // given
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().withParameters({ id: 123 }).build();
      const sessionAuthorization = _buildSessionAuthorization('created');

      // when
      const enrolledCandidate = EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization });

      // then
      expect(enrolledCandidate).to.deep.include({ ...candidate });
      expect(enrolledCandidate.isLinked).to.equal(candidate.isLinked);
    });

    it('allows update and deletion when the session authorization allows them', function () {
      // given
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().build();
      const sessionAuthorization = _buildSessionAuthorization('started');

      // when
      const enrolledCandidate = EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization });

      // then
      expect(enrolledCandidate.canBeUpdated).to.be.true;
      expect(enrolledCandidate.canBeDeleted).to.be.true;
    });

    it('forbids update and deletion when the session authorization forbids them', function () {
      // given
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().build();
      const sessionAuthorization = _buildSessionAuthorization('finalized');

      // when
      const enrolledCandidate = EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization });

      // then
      expect(enrolledCandidate.canBeUpdated).to.be.false;
      expect(enrolledCandidate.canBeDeleted).to.be.false;
    });

    it('forbids update and deletion when there is no session authorization', function () {
      // given
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().build();

      // when
      const enrolledCandidate = EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization: null });

      // then
      expect(enrolledCandidate.canBeUpdated).to.be.false;
      expect(enrolledCandidate.canBeDeleted).to.be.false;
    });
  });
});

function _buildSessionAuthorization(status) {
  const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder()[status]().build();
  return domainBuilder.certification.enrolment
    .sessionAuthorizationBuilder()
    .withParameters({ id: 456, sessionStatus, certificationCenterArchived: false })
    .build();
}
