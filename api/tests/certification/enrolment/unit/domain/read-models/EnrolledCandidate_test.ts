import { expect } from 'chai';

import { EnrolledCandidate } from '../../../../../../src/certification/enrolment/domain/read-models/EnrolledCandidate.ts';
import { candidateBuilder } from '../../../../../tooling/domain-builder/factory/certification/enrolment/build-candidate.js';
import { sessionAuthorizationBuilder } from '../../../../../tooling/domain-builder/factory/certification/enrolment/build-session-authorization.js';
import { sessionStatusBuilder } from '../../../../../tooling/domain-builder/factory/certification/shared/build-session-status.js';

describe('Unit | Certification | Enrolment | Domain | Read-Models | EnrolledCandidate', function () {
  describe('#fromCandidate', function () {
    it('keeps the candidate data', function () {
      // given
      const candidate = candidateBuilder().withParameters({ id: 123 }).build();
      const sessionAuthorization = _buildSessionAuthorization('created');

      // when
      const enrolledCandidate = EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization });

      // then
      expect(enrolledCandidate).to.deep.include({ ...candidate });
      expect(enrolledCandidate.isLinked).to.equal(candidate.isLinked);
    });

    it('allows update and deletion when the session authorization allows them', function () {
      // given
      const candidate = candidateBuilder().build();
      const sessionAuthorization = _buildSessionAuthorization('started');

      // when
      const enrolledCandidate = EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization });

      // then
      expect(enrolledCandidate.canBeUpdated).to.equal(true);
      expect(enrolledCandidate.canBeDeleted).to.equal(true);
    });

    it('forbids update and deletion when the session authorization forbids them', function () {
      // given
      const candidate = candidateBuilder().build();
      const sessionAuthorization = _buildSessionAuthorization('finalized');

      // when
      const enrolledCandidate = EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization });

      // then
      expect(enrolledCandidate.canBeUpdated).to.equal(false);
      expect(enrolledCandidate.canBeDeleted).to.equal(false);
    });

    it('forbids update and deletion when there is no session authorization', function () {
      // given
      const candidate = candidateBuilder().build();

      // when
      const enrolledCandidate = EnrolledCandidate.fromCandidate({ candidate, sessionAuthorization: null });

      // then
      expect(enrolledCandidate.canBeUpdated).to.equal(false);
      expect(enrolledCandidate.canBeDeleted).to.equal(false);
    });
  });
});

function _buildSessionAuthorization(status: 'created' | 'started' | 'finalized') {
  const sessionStatus = sessionStatusBuilder()[status]().build();
  return sessionAuthorizationBuilder()
    .withParameters({ id: 456, sessionStatus, certificationCenterArchived: false })
    .build();
}
