import { expect } from 'chai';

import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

describe('Unit | Certification | Enrolment | Domain | Models | SessionAuthorization', function () {
  describe('#get canEnrollCandidateIndividually', function () {
    it('returns true when session accepts individual enrolment and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canEnrollCandidateIndividually).to.be.true;
    });

    it('returns false when session does not accept individual enrolment', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canEnrollCandidateIndividually).to.be.false;
    });

    it('returns false when certification center is archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: true })
        .build();

      expect(sessionAuthorization.canEnrollCandidateIndividually).to.be.false;
    });
  });

  describe('#get canEnrollScoCandidate', function () {
    it('returns true when session accepts SCO enrolment and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canEnrollScoCandidate).to.be.true;
    });

    it('returns false when session does not accept SCO enrolment', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canEnrollScoCandidate).to.be.false;
    });

    it('returns false when certification center is archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: true })
        .build();

      expect(sessionAuthorization.canEnrollScoCandidate).to.be.false;
    });
  });

  describe('#get canEnrollCandidateViaODS', function () {
    it('returns true when session accepts ODS enrolment and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canEnrollCandidateViaODS).to.be.true;
    });

    it('returns false when session does not accept ODS enrolment', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canEnrollCandidateViaODS).to.be.false;
    });

    it('returns false when certification center is archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: true })
        .build();

      expect(sessionAuthorization.canEnrollCandidateViaODS).to.be.false;
    });
  });

  describe('#get canEnrollCandidateViaMassImport', function () {
    it('returns true when session accepts mass import enrolment and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canEnrollCandidateViaMassImport).to.be.true;
    });

    it('returns false when session does not accept mass import enrolment', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canEnrollCandidateViaMassImport).to.be.false;
    });

    it('returns false when certification center is archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: true })
        .build();

      expect(sessionAuthorization.canEnrollCandidateViaMassImport).to.be.false;
    });
  });

  describe('#get canJoinSession', function () {
    it('returns true when session can be joined by a candidate and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canJoinSession).to.be.true;
    });

    it('returns false when session cannot be joined by a candidate', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canJoinSession).to.be.false;
    });

    it('returns false when certification center is archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: true })
        .build();

      expect(sessionAuthorization.canJoinSession).to.be.false;
    });
  });

  describe('#get canUpdateEnrolledCandidate', function () {
    it('returns true when session is created and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canUpdateEnrolledCandidate).to.be.true;
    });

    it('returns true when session is started and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().started().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canUpdateEnrolledCandidate).to.be.true;
    });

    it('returns false when session is to finalize', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canUpdateEnrolledCandidate).to.be.false;
    });

    it('returns false when certification center is archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: true })
        .build();

      expect(sessionAuthorization.canUpdateEnrolledCandidate).to.be.false;
    });
  });

  describe('#get canDeleteEnrolledCandidate', function () {
    it('returns true when session is created and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canDeleteEnrolledCandidate).to.be.true;
    });

    it('returns true when session is started and certification center is not archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().started().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canDeleteEnrolledCandidate).to.be.true;
    });

    it('returns false when session is to finalize', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();

      expect(sessionAuthorization.canDeleteEnrolledCandidate).to.be.false;
    });

    it('returns false when certification center is archived', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: true })
        .build();

      expect(sessionAuthorization.canDeleteEnrolledCandidate).to.be.false;
    });
  });

  describe('#canUpdateCandidate', function () {
    it('returns true when candidate is not reconciled and session is at most started', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().started().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().build();

      expect(sessionAuthorization.canUpdateCandidate(candidate)).to.be.true;
    });

    it('returns false when candidate is reconciled', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().asReconciled({ userId: 456 }).build();

      expect(sessionAuthorization.canUpdateCandidate(candidate)).to.be.false;
    });

    it('returns false when session has expired', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().build();

      expect(sessionAuthorization.canUpdateCandidate(candidate)).to.be.false;
    });
  });

  describe('#canDeleteCandidate', function () {
    it('returns true when candidate is not reconciled and session is at most started', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().started().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().build();

      expect(sessionAuthorization.canDeleteCandidate(candidate)).to.be.true;
    });

    it('returns false when candidate is reconciled', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().created().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().asReconciled({ userId: 456 }).build();

      expect(sessionAuthorization.canDeleteCandidate(candidate)).to.be.false;
    });

    it('returns false when session has expired', function () {
      const sessionStatus = domainBuilder.certification.shared.sessionStatusBuilder().toFinalize().build();
      const sessionAuthorization = domainBuilder.certification.enrolment
        .sessionAuthorizationBuilder()
        .withParameters({ id: 123, sessionStatus, certificationCenterArchived: false })
        .build();
      const candidate = domainBuilder.certification.enrolment.candidateBuilder().build();

      expect(sessionAuthorization.canDeleteCandidate(candidate)).to.be.false;
    });
  });
});
