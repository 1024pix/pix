import { expect } from 'chai';

import { JurySession } from '../../../../../../src/certification/session-management/domain/models/JurySession.ts';
import type {
  JurySessionCounters,
  JurySessionCountersProps,
} from '../../../../../../src/certification/session-management/domain/read-models/JurySessionCounters.ts';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { CERTIFICATION_CENTER_TYPES } from '../../../../../../src/shared/constants.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';

const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: { buildJurySessionCounters: (data?: JurySessionCountersProps) => JurySessionCounters };
};

describe('Unit | Certification | Session-Management | Domain | Models | JurySession', function () {
  it('should return a jury session', function () {
    // given

    // when
    const jurySession = new JurySession({
      id: 123,
      certificationCenterName: 'centerName',
      certificationCenterType: CERTIFICATION_CENTER_TYPES.SCO,
      certificationCenterId: 456,
      certificationCenterExternalId: 'externalId',
      address: 'adress',
      room: 'room',
      examiner: 'examiner',
      date: '2025-03-05',
      time: '12:00:00',
      accessCode: 'SCOS12',
      description: 'description',
      examinerGlobalComment: 'examinerComment',
      createdAt: new Date('2025-02-01'),
      finalizedAt: new Date('2025-03-01'),
      resultsSentToPrescriberAt: new Date('2025-03-02'),
      publishedAt: new Date('2025-03-03'),
      assignedCertificationOfficer: domainBuilder.buildCertificationOfficer({
        id: 2,
        firstName: 'Certif',
        lastName: 'Officer',
      }),
      juryComment: 'AJuryComment',
      juryCommentedAt: new Date('2025-01-01'),
      juryCommentAuthor: domainBuilder.buildCertificationOfficer({
        id: 3,
        firstName: 'JuryComment',
        lastName: 'Author',
      }),
      hasIncident: false,
      hasJoiningIssue: false,
      version: 3,
      sessionStatus: new SessionStatus({ status: SESSION_STATUSES.PROCESSED }),
      counters: certificationDomainBuilder.sessionManagement.buildJurySessionCounters({
        startedCertifications: 1,
        certificationsWithScoringError: 2,
      }),
      hasValidatedCertification: true,
    });

    // then
    expect(jurySession.status).to.equal(SESSION_STATUSES.PROCESSED);
    expect(jurySession).to.deep.equal({
      id: 123,
      certificationCenterName: 'centerName',
      certificationCenterType: CERTIFICATION_CENTER_TYPES.SCO,
      certificationCenterId: 456,
      certificationCenterExternalId: 'externalId',
      address: 'adress',
      room: 'room',
      examiner: 'examiner',
      date: '2025-03-05',
      time: '12:00:00',
      accessCode: 'SCOS12',
      description: 'description',
      examinerGlobalComment: 'examinerComment',
      createdAt: new Date('2025-02-01'),
      finalizedAt: new Date('2025-03-01'),
      resultsSentToPrescriberAt: new Date('2025-03-02'),
      publishedAt: new Date('2025-03-03'),
      assignedCertificationOfficer: {
        id: 2,
        firstName: 'Certif',
        lastName: 'Officer',
      },
      juryComment: 'AJuryComment',
      juryCommentedAt: new Date('2025-01-01'),
      juryCommentAuthor: {
        id: 3,
        firstName: 'JuryComment',
        lastName: 'Author',
      },
      hasIncident: false,
      hasJoiningIssue: false,
      version: 3,
      numberOfStartedCertifications: 1,
      numberOfScoringErrors: 2,
      totalNumberOfIssueReports: 0,
      numberOfImpactfullIssueReports: 0,
      status: SESSION_STATUSES.PROCESSED,
      canDownloadPdfCertificates: true,
    });
  });

  context('#canDownloadPdfCertificates', function () {
    [
      { status: SESSION_STATUSES.PROCESSED, hasValidatedCertification: true, expected: true },
      { status: SESSION_STATUSES.PROCESSED, hasValidatedCertification: false, expected: false },
      { status: SESSION_STATUSES.IN_PROCESS, hasValidatedCertification: true, expected: false },
    ].forEach(({ status, hasValidatedCertification, expected }) => {
      it(`should be ${expected} when session is ${status} and hasValidatedCertification is ${hasValidatedCertification}`, function () {
        // when
        const jurySession = domainBuilder.buildJurySession({
          sessionStatus: new SessionStatus({ status }),
          hasValidatedCertification,
        });

        // then
        expect(jurySession.canDownloadPdfCertificates).to.equal(expected);
      });
    });
  });

  context('should return the correct status', function () {
    it('should return a processed status', function () {
      // given

      // when
      const jurySession = domainBuilder.buildJurySession({
        publishedAt: new Date('2025-03-03'),
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.PROCESSED }),
      });

      // then
      expect(jurySession.status).to.equal(SESSION_STATUSES.PROCESSED);
    });

    it('should return a in process status', function () {
      // given

      // when
      const jurySession = domainBuilder.buildJurySession({
        publishedAt: null,
        assignedCertificationOfficer: domainBuilder.buildCertificationOfficer({
          id: 2,
          firstName: 'Certif',
          lastName: 'Officer',
        }),
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.IN_PROCESS }),
      });

      // then
      expect(jurySession.status).to.equal(SESSION_STATUSES.IN_PROCESS);
    });

    it('should return a finalized status', function () {
      // given

      // when
      const jurySession = domainBuilder.buildJurySession({
        finalizedAt: new Date('2025-03-03'),
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.FINALIZED }),
      });

      // then
      expect(jurySession.status).to.equal(SESSION_STATUSES.FINALIZED);
    });

    it('should return a created status by default', function () {
      // given

      // when
      const jurySession = domainBuilder.buildJurySession({
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.CREATED }),
      });

      // then
      expect(jurySession.status).to.equal(SESSION_STATUSES.CREATED);
    });
  });
});
