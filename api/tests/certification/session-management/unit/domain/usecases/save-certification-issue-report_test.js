import { expect } from 'chai';
import sinon from 'sinon';

import { SessionAlreadyFinalizedError } from '../../../../../../src/certification/session-management/domain/errors.js';
import { saveCertificationIssueReport } from '../../../../../../src/certification/session-management/domain/usecases/save-certification-issue-report.js';
import { CertificationIssueReport } from '../../../../../../src/certification/shared/domain/models/CertificationIssueReport.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | UseCase | save-certification-issue-report', function () {
  describe('#saveCertificationIssueReport', function () {
    const certificationCourseId = 123;
    const sessionId = 456;
    let certificationCourseRepository;
    let sessionManagementRepository;

    beforeEach(function () {
      certificationCourseRepository = { get: sinon.stub() };
      sessionManagementRepository = { isFinalized: sinon.stub() };

      certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(
        domainBuilder.certification.sessionManagement.buildCertificationCourse({
          id: certificationCourseId,
          sessionId,
        }),
      );
      sessionManagementRepository.isFinalized.withArgs({ id: sessionId }).resolves(false);
    });

    describe('when the session is finalized', function () {
      it('should throw a SessionAlreadyFinalizedError and not save the report', async function () {
        // given
        const certificationIssueReportRepository = { save: sinon.stub() };
        const issueReportCategoryRepository = { get: sinon.stub().resolves({ id: 1234, name: 'FRAUD' }) };
        sessionManagementRepository.isFinalized.withArgs({ id: sessionId }).resolves(true);

        // when
        const error = await catchErr(saveCertificationIssueReport)({
          certificationIssueReportDTO: { certificationCourseId, category: 'FRAUD' },
          certificationCourseRepository,
          certificationIssueReportRepository,
          issueReportCategoryRepository,
          sessionManagementRepository,
        });

        // then
        expect(error).to.be.instanceOf(SessionAlreadyFinalizedError);
        expect(certificationIssueReportRepository.save).not.to.have.been.called;
      });
    });

    describe('when the certification course does not exist', function () {
      it('should throw a NotFoundError and not save the report', async function () {
        // given
        const certificationIssueReportRepository = { save: sinon.stub() };
        const issueReportCategoryRepository = { get: sinon.stub().resolves({ id: 1234, name: 'FRAUD' }) };
        certificationCourseRepository.get.withArgs({ id: certificationCourseId }).resolves(null);

        // when
        const error = await catchErr(saveCertificationIssueReport)({
          certificationIssueReportDTO: { certificationCourseId, category: 'FRAUD' },
          certificationCourseRepository,
          certificationIssueReportRepository,
          issueReportCategoryRepository,
          sessionManagementRepository,
        });

        // then
        expect(error).to.be.instanceOf(NotFoundError);
        expect(certificationIssueReportRepository.save).not.to.have.been.called;
      });
    });

    describe('when there is a category of issue report', function () {
      describe('when the category of issue report exists', function () {
        it('should save the certification issue report', async function () {
          // given
          const certificationIssueReportRepository = { save: sinon.stub() };
          const issueReportCategoryRepository = { get: sinon.stub() };
          const certificationIssueReportDTO = {
            certificationCourseId,
            category: 'FRAUD',
            description: 'une description',
          };
          const expectedCertificationIssueReport = new CertificationIssueReport(certificationIssueReportDTO);
          issueReportCategoryRepository.get
            .withArgs({ name: certificationIssueReportDTO.category })
            .resolves({ id: 1234, name: certificationIssueReportDTO.category });
          certificationIssueReportRepository.save.resolves(expectedCertificationIssueReport);

          // when
          const certifIssueReportResult = await saveCertificationIssueReport({
            certificationIssueReportDTO,
            certificationCourseRepository,
            certificationIssueReportRepository,
            issueReportCategoryRepository,
            sessionManagementRepository,
          });

          // then
          expect(certifIssueReportResult).to.deep.equal(expectedCertificationIssueReport);
        });
      });

      describe('when the category of issue report does not exist', function () {
        it('should throw a Not Found domain error', async function () {
          // given
          const issueReportCategoryRepository = { get: sinon.stub() };
          const issueReportCategoryName = 'NON_EXISTING_CATEGORY_NAME';
          const certificationIssueReportDTO = {
            certificationCourseId,
            category: issueReportCategoryName,
            description: 'une description',
          };
          issueReportCategoryRepository.get.throws(
            new NotFoundError(`The category issue report name ${issueReportCategoryName} does not exist`),
          );

          // when
          const error = await catchErr(saveCertificationIssueReport)({
            certificationIssueReportDTO,
            certificationCourseRepository,
            issueReportCategoryRepository,
            sessionManagementRepository,
          });

          // then
          expect(error).to.be.instanceOf(NotFoundError);
          expect(error.message).to.equal(`The category issue report name ${issueReportCategoryName} does not exist`);
        });
      });
    });

    describe('when there is a subcategory of issue report', function () {
      describe('when the subcategory of issue report exists', function () {
        it('should save the certification issue report', async function () {
          // given
          const certificationIssueReportRepository = { save: sinon.stub() };
          const issueReportCategoryRepository = { get: sinon.stub() };
          const certificationIssueReportDTO = {
            certificationCourseId,
            category: 'IN_CHALLENGE',
            subcategory: 'EMBED_NOT_WORKING',
            description: 'une description',
            questionNumber: 1,
          };
          const expectedCertificationIssueReport = new CertificationIssueReport(certificationIssueReportDTO);
          issueReportCategoryRepository.get
            .withArgs({ name: certificationIssueReportDTO.subcategory })
            .resolves({ id: 1234, name: certificationIssueReportDTO.subcategory });
          certificationIssueReportRepository.save.resolves(expectedCertificationIssueReport);

          // when
          const certifIssueReportResult = await saveCertificationIssueReport({
            certificationIssueReportDTO,
            certificationCourseRepository,
            certificationIssueReportRepository,
            issueReportCategoryRepository,
            sessionManagementRepository,
          });

          // then
          expect(certifIssueReportResult).to.deep.equal(expectedCertificationIssueReport);
        });
      });
    });
  });
});
