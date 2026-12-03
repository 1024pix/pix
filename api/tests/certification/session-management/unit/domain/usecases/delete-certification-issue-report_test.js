import { expect } from 'chai';
import sinon from 'sinon';

import { deleteCertificationIssueReport } from '../../../../../../src/certification/session-management/domain/usecases/delete-certification-issue-report.js';
import { ForbiddenAccess, NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.js';

describe('Certification | Session-management | Unit | Domain | UseCases | delete-certification-issue-report', function () {
  const certificationIssueReportId = 456;
  const certificationCourseId = 123;
  const sessionId = 159;
  let certificationIssueReportRepository;
  let certificationCourseRepository;
  let sessionManagementRepository;

  beforeEach(function () {
    certificationIssueReportRepository = { get: sinon.stub(), remove: sinon.stub() };
    certificationCourseRepository = { get: sinon.stub() };
    sessionManagementRepository = { isFinalized: sinon.stub() };

    certificationIssueReportRepository.get
      .withArgs({ id: certificationIssueReportId })
      .resolves(domainBuilder.buildCertificationIssueReport({ id: certificationIssueReportId, certificationCourseId }));
  });

  context('when the session is not finalized', function () {
    it('should remove the certification issue report and return the deletion result', async function () {
      // given
      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
        domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          sessionId,
        }),
      );
      sessionManagementRepository.isFinalized.withArgs({ id: sessionId }).resolves(false);
      const deletionResult = Symbol('deletionResult');
      certificationIssueReportRepository.remove.withArgs({ id: certificationIssueReportId }).resolves(deletionResult);

      // when
      const result = await deleteCertificationIssueReport({
        certificationIssueReportId,
        certificationIssueReportRepository,
        certificationCourseRepository,
        sessionManagementRepository,
      });

      // then
      expect(result).to.equal(deletionResult);
      expect(certificationIssueReportRepository.remove).to.have.been.calledOnceWithExactly({
        id: certificationIssueReportId,
      });
    });
  });

  context('when the session is finalized', function () {
    it('should throw a ForbiddenAccess error', async function () {
      // given
      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
        domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          sessionId,
        }),
      );
      sessionManagementRepository.isFinalized.withArgs({ id: sessionId }).resolves(true);

      // when
      const error = await catchErr(deleteCertificationIssueReport)({
        certificationIssueReportId,
        certificationIssueReportRepository,
        certificationCourseRepository,
        sessionManagementRepository,
      });

      // then
      expect(error).to.be.instanceOf(ForbiddenAccess);
      expect(certificationIssueReportRepository.remove).not.to.have.been.called;
    });
  });

  context('when the certification course does not exist', function () {
    it('should throw a NotFoundError', async function () {
      // given
      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(null);

      // when
      const error = await catchErr(deleteCertificationIssueReport)({
        certificationIssueReportId,
        certificationIssueReportRepository,
        certificationCourseRepository,
        sessionManagementRepository,
      });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(certificationIssueReportRepository.remove).not.to.have.been.called;
    });
  });
});
