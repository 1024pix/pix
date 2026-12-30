import { expect } from 'chai';
import sinon from 'sinon';

import { SessionAlreadyStartedError } from '../../../../../../src/certification/session-management/domain/errors.js';
import { Session } from '../../../../../../src/certification/session-management/domain/models/Session.ts';
import {
  ABORT_REASONS,
  CERTIFICATION_ASSESSMENT_STATES,
} from '../../../../../../src/certification/shared/domain/constants.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { SESSION_STATUSES } from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { EntityValidationError } from '../../../../../../src/shared/domain/errors.js';
import { Assessment } from '../../../../../../src/shared/domain/models/Assessment.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErrSync } from '../../../../../tooling/test-utils/error.ts';

const sessionInfo = {
  address: '2 avenue des roses',
  room: 'Salle 3C',
  date: '2027-03-04',
  time: '09:30',
  examiner: 'Paul',
  description: 'Une description',
};

describe('Certification | SessionManagement | Unit | Domain | Models | Session', function () {
  context('#get isFinalized', function () {
    it('returns false when session is not finalized', function () {
      const session = domainBuilder.certification.sessionManagement.buildSession({ finalizedAt: null });
      expect(session.isFinalized).to.be.false;
    });

    it('returns true when session is finalized', function () {
      const session = domainBuilder.certification.sessionManagement.buildSession({ finalizedAt: new Date() });
      expect(session.isFinalized).to.be.true;
    });
  });

  context('#get hasExaminerGlobalComment', function () {
    it('returns false when session has no examiner global comment', function () {
      const session = domainBuilder.certification.sessionManagement.buildSession({ examinerGlobalComment: '' });
      expect(session.hasExaminerGlobalComment).to.be.false;
    });

    it('returns true when session has examiner global comment', function () {
      const session = domainBuilder.certification.sessionManagement.buildSession({
        examinerGlobalComment: 'Super stylé',
      });
      expect(session.hasExaminerGlobalComment).to.be.true;
    });
  });

  context('#get hasStarted', function () {
    it('returns false when session has not started', function () {
      const session = domainBuilder.certification.sessionManagement.buildSession({ certificationCourses: [] });
      expect(session.hasStarted).to.be.false;
    });

    it('returns true when session has started', function () {
      const certificationCourse = domainBuilder.certification.sessionManagement.buildCertificationCourse();
      const session = domainBuilder.certification.sessionManagement.buildSession({
        certificationCourses: [certificationCourse],
      });
      expect(session.hasStarted).to.be.true;
    });
  });

  context('#get uncompletedCertificationCount', function () {
    it('counts the certifications in every assessment state but completed', function () {
      const certificationCourses = [
        CERTIFICATION_ASSESSMENT_STATES.COMPLETED,
        CERTIFICATION_ASSESSMENT_STATES.STARTED,
        CERTIFICATION_ASSESSMENT_STATES.ENDED_BY_INVIGILATOR,
        CERTIFICATION_ASSESSMENT_STATES.ENDED_DUE_TO_FINALIZATION,
        CERTIFICATION_ASSESSMENT_STATES.ENDED_DUE_TO_DURATION_EXCEEDED,
      ].map((assessmentState) =>
        domainBuilder.certification.sessionManagement.buildCertificationCourse({ assessmentState }),
      );
      const session = domainBuilder.certification.sessionManagement.buildSession({ certificationCourses });
      expect(session.uncompletedCertificationCount).to.equal(4);
    });
  });

  context('#get status', function () {
    it('returns created when the session has not started yet', function () {
      const session = domainBuilder.certification.sessionManagement.buildSession({
        firstCertificationStartedAt: null,
        finalizedAt: null,
        publishedAt: null,
        assignedCertificationOfficerId: null,
      });
      expect(session.status.status).to.equal(SESSION_STATUSES.CREATED);
    });

    it('returns started when a certification has just started', function () {
      const session = domainBuilder.certification.sessionManagement.buildSession({
        firstCertificationStartedAt: new Date(),
      });
      expect(session.status.status).to.equal(SESSION_STATUSES.STARTED);
    });

    it('returns processed when the session is published', function () {
      const session = domainBuilder.certification.sessionManagement.buildSession({
        finalizedAt: new Date('2026-01-02'),
        publishedAt: new Date('2026-01-03'),
      });
      expect(session.status.status).to.equal(SESSION_STATUSES.PROCESSED);
    });
  });

  context('#static create', function () {
    it('creates a new V3 session, not saved yet', function () {
      // when
      const session = Session.create({
        certificationCenterId: 456,
        createdBy: 789,
        ...sessionInfo,
        accessCode: 'BCDF23',
        invigilatorPassword: 'Y722GA',
      });

      // then
      expect(session).to.deepEqualInstance(
        domainBuilder.certification.sessionManagement.buildSession({
          id: null,
          certificationCenterId: 456,
          certificationCenterName: null,
          createdBy: 789,
          ...sessionInfo,
          accessCode: 'BCDF23',
          invigilatorPassword: 'Y722GA',
          version: AlgorithmEngineVersion.V3,
          finalizedAt: null,
          publishedAt: null,
          assignedCertificationOfficerId: null,
          firstCertificationStartedAt: null,
          examinerGlobalComment: null,
          hasIncident: false,
          hasJoiningIssue: false,
          certificationCourses: [],
        }),
      );
      expect(session.status.status).to.equal(SESSION_STATUSES.CREATED);
    });

    it('throws an EntityValidationError when the information is invalid', function () {
      // when
      const error = catchErrSync(Session.create)({
        certificationCenterId: 456,
        createdBy: 789,
        ...sessionInfo,
        time: '25:00',
        accessCode: 'BCDF23',
        invigilatorPassword: 'Y722GA',
      });

      // then
      expect(error).to.be.instanceOf(EntityValidationError);
    });
  });

  context('#update', function () {
    it('updates the session information when the session has not started yet', function () {
      // given
      const session = domainBuilder.certification.sessionManagement.buildSession({ firstCertificationStartedAt: null });

      // when
      session.update(sessionInfo);

      // then
      expect(session).to.deepEqualInstance(
        domainBuilder.certification.sessionManagement.buildSession({
          firstCertificationStartedAt: null,
          ...sessionInfo,
        }),
      );
    });

    it('throws a SessionAlreadyStartedError and keeps the information when the session has started', function () {
      // given
      const firstCertificationStartedAt = new Date();
      const session = domainBuilder.certification.sessionManagement.buildSession({ firstCertificationStartedAt });

      // when
      const error = catchErrSync(session.update, session)(sessionInfo);

      // then
      expect(error).to.be.instanceOf(SessionAlreadyStartedError);
      expect(session).to.deepEqualInstance(
        domainBuilder.certification.sessionManagement.buildSession({ firstCertificationStartedAt }),
      );
    });

    it('throws an EntityValidationError when the information is invalid', function () {
      // given
      const session = domainBuilder.certification.sessionManagement.buildSession();

      // when
      const error = catchErrSync(session.update, session)({ ...sessionInfo, address: '' });

      // then
      expect(error).to.be.instanceOf(EntityValidationError);
    });
  });

  context('#finalize', function () {
    let now;

    beforeEach(function () {
      now = new Date('2024-11-16');
      sinon.useFakeTimers({ now, toFake: ['Date'] });
    });

    it('finalizes the session and the certification courses', function () {
      const certificationCourseWithLegitAbortReason =
        domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: 1,
          assessmentState: Assessment.states.STARTED,
          abortReason: ABORT_REASONS.CANDIDATE,
        });
      const certificationCourseWithAbortReasonToIgnore =
        domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: 2,
          assessmentState: Assessment.states.COMPLETED,
          abortReason: null,
        });
      const session = domainBuilder.certification.sessionManagement.buildSession({
        finalizedAt: null,
        hasIncident: false,
        hasJoiningIssue: false,
        certificationCourses: [certificationCourseWithLegitAbortReason, certificationCourseWithAbortReasonToIgnore],
      });
      const certificationReports = [
        {
          certificationCourseId: 1,
          abortReason: ABORT_REASONS.CANDIDATE,
        },
        {
          certificationCourseId: 2,
          abortReason: ABORT_REASONS.TECHNICAL,
        },
      ];

      session.finalize({
        examinerGlobalComment: 'coucou',
        hasIncident: true,
        hasJoiningIssue: true,
        certificationReports,
      });

      expect(session).to.deepEqualInstance(
        domainBuilder.certification.sessionManagement.buildSession({
          examinerGlobalComment: 'coucou',
          hasIncident: true,
          hasJoiningIssue: true,
          finalizedAt: now,
          certificationCourses: [
            domainBuilder.certification.sessionManagement.buildCertificationCourse({
              id: 1,
              assessmentState: Assessment.states.STARTED,
              abortReason: ABORT_REASONS.CANDIDATE,
            }),
            domainBuilder.certification.sessionManagement.buildCertificationCourse({
              id: 2,
              assessmentState: Assessment.states.COMPLETED,
              abortReason: null,
            }),
          ],
        }),
      );
    });
  });
});
