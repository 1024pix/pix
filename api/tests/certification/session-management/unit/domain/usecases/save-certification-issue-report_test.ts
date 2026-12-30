import { expect } from 'chai';
import sinon from 'sinon';

import { saveCertificationIssueReport } from '../../../../../../src/certification/session-management/domain/usecases/save-certification-issue-report.ts';
import { type CertificationIssueReport } from '../../../../../../src/certification/shared/domain/models/CertificationIssueReport.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const { buildCertificationIssueReport } = domainBuilder as {
  buildCertificationIssueReport: (data: {
    id: number;
    certificationCourseId: number;
    category: string;
    categoryId: number;
    subcategory: string | null;
    description: string;
    questionNumber?: number;
  }) => CertificationIssueReport;
};

describe('Certification | Session-management | Unit | Domain | UseCases | save-certification-issue-report', function () {
  let certificationIssueReportRepository: { save: sinon.SinonStub };
  let issueReportCategoryRepository: { get: sinon.SinonStub };
  let dependencies: {
    certificationIssueReportRepository: typeof certificationIssueReportRepository;
    issueReportCategoryRepository: typeof issueReportCategoryRepository;
  };

  beforeEach(function () {
    certificationIssueReportRepository = { save: sinon.stub() };
    issueReportCategoryRepository = { get: sinon.stub() };
    dependencies = { certificationIssueReportRepository, issueReportCategoryRepository };
  });

  it('should save the issue report with the id of its category', async function () {
    // given
    const certificationIssueReportDTO = {
      certificationCourseId: 123,
      category: 'FRAUD',
      description: 'une description',
    };
    const savedCertificationIssueReport = buildCertificationIssueReport({
      ...certificationIssueReportDTO,
      id: 456,
      categoryId: 1234,
      subcategory: null,
    });
    issueReportCategoryRepository.get.withArgs({ name: 'FRAUD' }).resolves({ id: 1234 });
    certificationIssueReportRepository.save.resolves(savedCertificationIssueReport);

    // when
    const result = await saveCertificationIssueReport({ certificationIssueReportDTO, ...dependencies });

    // then
    expect(certificationIssueReportRepository.save).to.have.been.calledOnceWithExactly({
      certificationIssueReport: sinon.match({ ...certificationIssueReportDTO, categoryId: 1234 }),
    });
    expect(result).to.deep.equal(savedCertificationIssueReport);
  });

  it('should save the issue report with the id of its subcategory when there is one', async function () {
    // given
    const certificationIssueReportDTO = {
      certificationCourseId: 123,
      category: 'IN_CHALLENGE',
      subcategory: 'EMBED_NOT_WORKING',
      description: 'une description',
      questionNumber: 1,
    };
    const savedCertificationIssueReport = buildCertificationIssueReport({
      ...certificationIssueReportDTO,
      id: 456,
      categoryId: 1234,
    });
    issueReportCategoryRepository.get.withArgs({ name: 'EMBED_NOT_WORKING' }).resolves({ id: 1234 });
    certificationIssueReportRepository.save.resolves(savedCertificationIssueReport);

    // when
    const result = await saveCertificationIssueReport({ certificationIssueReportDTO, ...dependencies });

    // then
    expect(certificationIssueReportRepository.save).to.have.been.calledOnceWithExactly({
      certificationIssueReport: sinon.match({ ...certificationIssueReportDTO, categoryId: 1234 }),
    });
    expect(result).to.deep.equal(savedCertificationIssueReport);
  });

  it('should throw a NotFoundError and not save the issue report when the category does not exist', async function () {
    // given
    const certificationIssueReportDTO = {
      certificationCourseId: 123,
      category: 'NON_EXISTING_CATEGORY_NAME',
      description: 'une description',
    };
    issueReportCategoryRepository.get
      .withArgs({ name: 'NON_EXISTING_CATEGORY_NAME' })
      .rejects(new NotFoundError('The issue report category name does not exist'));

    // when
    const error = await catchErr(saveCertificationIssueReport)({ certificationIssueReportDTO, ...dependencies });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
    expect(certificationIssueReportRepository.save).to.have.callCount(0);
  });
});
