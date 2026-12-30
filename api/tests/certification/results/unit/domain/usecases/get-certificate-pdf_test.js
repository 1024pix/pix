import { expect } from 'chai';
import sinon from 'sinon';

import { getCertificatePDF } from '../../../../../../src/certification/results/domain/usecases/get-certificate-pdf.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | UseCase | get-certificate-pdf', function () {
  it('should return PDF and filename (v3)', async function () {
    // given
    const locale = 'fr';
    const certificate = domainBuilder.certification.results.buildCertificate({
      deliveredAt: new Date('2026-10-30T12:00:00Z'),
    });
    const generatedPDF = Symbol('pdf');

    const certificateForPdfRepository = { getByCertificationCourseId: sinon.stub() };
    certificateForPdfRepository.getByCertificationCourseId
      .withArgs({ certificationCourseId: 123, locale })
      .resolves(certificate);
    const getCertificatesPDFStub = sinon.stub().returns(generatedPDF);
    const i18nStub = { getLocale: sinon.stub().returns(locale), __: sinon.stub().returns('filename') };

    // when
    const { filename, content } = await getCertificatePDF({
      certificationCourseId: 123,
      i18n: i18nStub,
      certificateForPdfRepository,
      isFrenchDomainExtension: true,
      dependencies: {
        getCertificatesPDF: getCertificatesPDFStub,
      },
    });

    // then
    expect(getCertificatesPDFStub).to.be.calledOnceWith({
      certificates: [certificate],
      i18n: i18nStub,
      isFrenchDomainExtension: true,
      algorithmEngineVersion: AlgorithmEngineVersion.V3,
    });
    expect(i18nStub.__).to.have.been.calledOnceWithExactly('certification.certificate.file-name', {
      deliveredAt: '2026-10-30',
    });
    expect(content).to.equal(generatedPDF);
    expect(filename).to.equal('filename');
  });

  it('should return PDF and filename (v2)', async function () {
    // given
    const locale = 'fr';
    const certificate = domainBuilder.buildCertificationAttestation({
      algorithmEngineVersion: AlgorithmEngineVersion.V2,
      deliveredAt: new Date('2026-10-30'),
    });
    const generatedPDF = Symbol('pdf');

    const certificateForPdfRepository = { getByCertificationCourseId: sinon.stub() };
    certificateForPdfRepository.getByCertificationCourseId
      .withArgs({ certificationCourseId: 123, locale })
      .resolves(certificate);
    const getCertificatesPDFStub = sinon.stub().returns(generatedPDF);
    const i18nStub = { getLocale: sinon.stub().returns(locale), __: sinon.stub().returns('filename') };

    // when
    const { filename, content } = await getCertificatePDF({
      certificationCourseId: 123,
      i18n: i18nStub,
      certificateForPdfRepository,
      isFrenchDomainExtension: true,
      dependencies: {
        getCertificatesPDF: getCertificatesPDFStub,
      },
    });

    // then
    expect(getCertificatesPDFStub).to.be.calledOnceWith({
      certificates: [certificate],
      i18n: i18nStub,
      isFrenchDomainExtension: true,
      algorithmEngineVersion: AlgorithmEngineVersion.V2,
    });
    expect(content).to.equal(generatedPDF);
    expect(filename).to.equal('filename');
  });

  describe('when there is no certificate', function () {
    it('should throw an error', async function () {
      // given
      const locale = 'fr';

      const certificateForPdfRepository = { getByCertificationCourseId: sinon.stub() };
      certificateForPdfRepository.getByCertificationCourseId
        .withArgs({ certificationCourseId: 123, locale })
        .resolves(null);
      const getCertificatesPDFStub = sinon.stub();
      const i18nStub = { getLocale: sinon.stub().returns(locale) };

      // when
      const error = await catchErr(getCertificatePDF)({
        certificationCourseId: 123,
        i18n: i18nStub,
        certificateForPdfRepository,
        dependencies: {
          getCertificatesPDF: getCertificatesPDFStub,
        },
      });

      // then
      expect(error).to.be.an.instanceOf(NotFoundError);
      expect(getCertificatesPDFStub).not.to.have.been.called;
    });
  });
});
