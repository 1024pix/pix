import { expect } from 'chai';
import dayjs from 'dayjs';
import sinon from 'sinon';

import { certificateController } from '../../../../../src/certification/results/application/certificate-controller.js';
import { NoCertificationResultsToDownloadError } from '../../../../../src/certification/results/domain/errors.js';
import { CERTIFICATE_LABEL_CONTEXTS } from '../../../../../src/certification/results/domain/models/v3/CertificateMeshLevel.js';
import { CertificationCourseVersion } from '../../../../../src/certification/results/domain/read-models/CertificationCourseVersion.js';
import { usecases } from '../../../../../src/certification/results/domain/usecases/index.js';
import { AlgorithmEngineVersion } from '../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import { JobTeam } from '../../../../../src/shared/application/jobs/job-controller.js';
import {
  CORRELATION_METADATA,
  executeInContext,
  getCorrelationInfo,
} from '../../../../../src/shared/infrastructure/execution-context-manager.js';
import { getI18nFromRequest } from '../../../../../src/shared/infrastructure/i18n/i18n.js';
import { domainBuilder } from '../../../../tooling/domain-builder/domain-builder.js';
import { hFake } from '../../../../tooling/mocks/hapi.mock.js';

describe('Certification | Results | Unit | Application | certificate-controller', function () {
  describe('#getCertificateByVerificationCode', function () {
    describe('when certification course version is V3', function () {
      it('should return serialized V3 certificate data', async function () {
        // given
        const locale = 'fr-fr';
        const request = { payload: { verificationCode: 'P-123456BB' } };

        const certificateSerializerStub = { serialize: sinon.stub() };

        const certificationCourse = domainBuilder.buildCertificationCourse({ version: AlgorithmEngineVersion.V3 });

        sinon.stub(usecases, 'getCertificationCourseByVerificationCode');
        usecases.getCertificationCourseByVerificationCode.resolves(certificationCourse);

        sinon.stub(usecases, 'getCertificate');
        const certificate = Symbol('certificate');
        usecases.getCertificate.resolves(certificate);

        sinon.stub(usecases, 'getShareableCertificate');

        // when
        await certificateController.getCertificateByVerificationCode(request, hFake, {
          certificateSerializer: certificateSerializerStub,
        });

        // then
        expect(usecases.getCertificationCourseByVerificationCode).calledOnceWithExactly({
          verificationCode: 'P-123456BB',
        });
        expect(usecases.getCertificate).calledOnceWithExactly({
          certificationCourseId: certificationCourse.getId(),
          locale,
        });
        expect(usecases.getShareableCertificate).to.not.have.been.calledOnce;
        const translate = getI18nFromRequest(request).__;
        expect(certificateSerializerStub.serialize).to.have.been.calledWithExactly({
          certificate,
          translate,
          context: CERTIFICATE_LABEL_CONTEXTS.SHAREABLE,
        });
      });
    });

    describe('when certification course version is V2', function () {
      it('should return a serialized shareable certificate given by verification code', async function () {
        // given
        const locale = 'fr-fr';
        const request = { payload: { verificationCode: 'P-123456BB' } };
        const certificateSerializerStub = { serialize: sinon.stub() };
        sinon.stub(usecases, 'getShareableCertificate');
        sinon.stub(usecases, 'getCertificationCourseByVerificationCode');
        sinon.stub(usecases, 'getCertificate');
        usecases.getShareableCertificate
          .withArgs({ verificationCode: 'P-123456BB', locale })
          .resolves(Symbol('certificate'));
        const certificationCourse = domainBuilder.buildCertificationCourse({ version: AlgorithmEngineVersion.V2 });
        usecases.getCertificationCourseByVerificationCode.resolves(certificationCourse);

        // when
        await certificateController.getCertificateByVerificationCode(request, hFake, {
          certificateSerializer: certificateSerializerStub,
        });

        // then
        expect(usecases.getCertificationCourseByVerificationCode).calledOnceWithExactly({
          verificationCode: 'P-123456BB',
        });
        expect(usecases.getShareableCertificate).calledOnceWithExactly({
          certificationCourseId: certificationCourse.getId(),
          locale,
        });
        expect(usecases.getCertificate).to.not.have.been.calledOnce;
      });
    });

    it('should add the team and the hashed verification code as correlation info', async function () {
      // given
      const request = { payload: { verificationCode: 'P-123456BB' } };
      let correlationInfo;
      sinon.stub(usecases, 'getCertificationCourseByVerificationCode').callsFake(async () => {
        correlationInfo = getCorrelationInfo();
        return domainBuilder.buildCertificationCourse({ version: AlgorithmEngineVersion.V3 });
      });
      sinon.stub(usecases, 'getCertificate').resolves(Symbol('certificate'));

      // when
      await executeInContext({}, () =>
        certificateController.getCertificateByVerificationCode(request, hFake, {
          certificateSerializer: { serialize: sinon.stub() },
        }),
      );

      // then
      expect(correlationInfo.team).to.equal(JobTeam.CERTIFICATION);
      expect(correlationInfo[CORRELATION_METADATA]).to.have.all.keys('hashedVerificationCode');
    });
  });

  describe('#getCertificate', function () {
    describe('when certification course version is V2', function () {
      it('should return a serialized private certificate', async function () {
        // given
        const userId = 1;
        const certificationCourseId = 2;
        const locale = 'fr-fr';
        const request = {
          auth: { credentials: { userId } },
          params: { certificationCourseId },
        };
        const certificationCourseVersion = new CertificationCourseVersion({
          version: AlgorithmEngineVersion.V2,
        });
        const certificate = Symbol('V2 private certificate');
        sinon.stub(usecases, 'getCertificationCourseVersion');
        usecases.getCertificationCourseVersion.withArgs({ certificationCourseId }).resolves(certificationCourseVersion);
        sinon.stub(usecases, 'getPrivateCertificate');
        usecases.getPrivateCertificate.withArgs({ certificationCourseId, locale }).resolves(certificate);

        const privateCertificateSerializerStub = {
          serialize: sinon.stub(),
        };

        const dependencies = { privateCertificateSerializer: privateCertificateSerializerStub };

        // when
        await certificateController.getCertificate(request, hFake, dependencies);

        // then
        const translate = getI18nFromRequest(request).__;
        expect(dependencies.privateCertificateSerializer.serialize).to.have.been.calledWithExactly(certificate, {
          translate,
        });
      });
    });

    describe('when certification course version is V3', function () {
      it('should return a serialized certificate', async function () {
        // given
        const userId = 1;
        const certificationCourseId = 2;
        const locale = 'fr-fr';
        const request = {
          auth: { credentials: { userId } },
          params: { certificationCourseId },
        };

        const certificationCourseVersion = new CertificationCourseVersion({
          version: AlgorithmEngineVersion.V3,
        });
        const certificate = Symbol('V3 certificate');

        sinon.stub(usecases, 'getCertificationCourseVersion');
        usecases.getCertificationCourseVersion.withArgs({ certificationCourseId }).resolves(certificationCourseVersion);

        sinon.stub(usecases, 'getCertificate');
        usecases.getCertificate.withArgs({ certificationCourseId, locale }).resolves(certificate);

        const certificateSerializerStub = {
          serialize: sinon.stub(),
        };

        const dependencies = { certificateSerializer: certificateSerializerStub };

        // when
        await certificateController.getCertificate(request, hFake, dependencies);

        // then
        const translate = getI18nFromRequest(request).__;
        expect(dependencies.certificateSerializer.serialize).to.have.been.calledWithExactly({
          translate,
          certificate,
          context: CERTIFICATE_LABEL_CONTEXTS.USER,
        });
      });
    });
  });

  describe('#getPDFCertificate', function () {
    it('should return attestation in PDF binary format', async function () {
      // given
      const userId = 1;

      const request = {
        auth: { credentials: { userId } },
        params: { certificationCourseId: 9 },
        query: { lang: 'fr', isFrenchDomainExtension: 'true' },
      };

      const filename = 'some-filename.pdf';
      const pdfSymbol = Symbol('pdf-content');

      const getCertificatePDFStub = sinon.stub(usecases, 'getCertificatePDF').resolves({
        filename,
        content: pdfSymbol,
      });

      // when
      const response = await certificateController.getPDFCertificate(request, hFake);

      // then
      expect(getCertificatePDFStub).calledOnceWithExactly({
        certificationCourseId: request.params.certificationCourseId,
        i18n: getI18nFromRequest(request),
        isFrenchDomainExtension: 'true',
      });
      expect(response.headers['Content-Disposition']).to.contains(`attachment; filename=${filename}`);
    });
  });

  describe('#getSessionCertificates', function () {
    it('should return attestation in PDF binary format', async function () {
      // given
      const userId = 1;

      const session = domainBuilder.certification.sessionManagement.buildSessionManagement.finalized({ id: 12 });

      const filename = 'some-filename.pdf';
      const generatedPdf = Symbol('Stream');

      const getCertificatesForSessionStub = sinon.stub(usecases, 'getCertificatesForSession').resolves({
        filename,
        content: generatedPdf,
      });

      const request = {
        auth: { credentials: { userId } },
        params: { sessionId: session.id },
        query: { isFrenchDomainExtension: 'true' },
      };

      // when
      const response = await certificateController.getSessionCertificates(request, hFake);

      // then
      expect(getCertificatesForSessionStub).calledOnceWithExactly({
        sessionId: session.id,
        i18n: getI18nFromRequest(request),
        isFrenchDomainExtension: 'true',
      });
      expect(response.headers['Content-Disposition']).to.contains(`attachment; filename=${filename}`);
    });
  });

  describe('#downloadDivisionCertificates', function () {
    const now = new Date('2019-01-01T05:06:07Z');

    beforeEach(function () {
      sinon.useFakeTimers({ now, toFake: ['Date'] });
    });

    describe('when there are at least one v3 attestation', function () {
      it('should return only v3 division attestations in PDF binary format', async function () {
        // given
        const userId = 1;

        const v3Certificate = domainBuilder.certification.results.buildCertificate();
        const v2Certificate = domainBuilder.buildCertificationAttestation({
          version: AlgorithmEngineVersion.V2,
        });
        const generatedPdf = Symbol('Stream');

        const organizationId = domainBuilder.buildOrganization().id;
        const division = '3ème b';

        const request = {
          auth: { credentials: { userId } },
          params: { organizationId },
          query: { division, isFrenchDomainExtension: true, lang: 'fr' },
        };

        sinon
          .stub(usecases, 'findCertificatesForDivision')
          .withArgs({
            division,
            organizationId,
            locale: 'fr',
          })
          .resolves([v3Certificate, v3Certificate, v2Certificate]);

        const generatePdfStub = {
          generate: sinon.stub().returns(generatedPdf),
        };

        // when
        const response = await certificateController.downloadDivisionCertificates(request, hFake, {
          v3CertificationAttestationPdf: generatePdfStub,
        });

        // then
        expect(generatePdfStub.generate).calledOnceWithExactly({
          certificates: [v3Certificate, v3Certificate],
          i18n: getI18nFromRequest(request),
        });
        expect(response.source).to.deep.equal(generatedPdf);
        expect(response.headers['Content-Disposition']).to.contains(
          `attachment; filename=3eme-b-certification-pix-${dayjs(v3Certificate.deliveredAt).format('YYYYMMDD')}.pdf`,
        );
      });
    });

    describe('when attestations are for v2', function () {
      it('should return binary attestations', async function () {
        // given
        const certificates = [
          domainBuilder.buildPrivateCertificateWithCompetenceTree(),
          domainBuilder.buildPrivateCertificateWithCompetenceTree(),
        ];
        const generatedPdf = Symbol('Stream');
        const organizationId = domainBuilder.buildOrganization().id;
        const division = '3b';
        const userId = 1;
        const lang = 'fr';

        const request = {
          auth: { credentials: { userId } },
          params: { organizationId },
          query: { division, isFrenchDomainExtension: true, lang },
        };

        sinon
          .stub(usecases, 'findCertificatesForDivision')
          .withArgs({
            division,
            organizationId,
            locale: 'fr',
          })
          .resolves(certificates);

        const generatePdfStub = {
          generate: sinon.stub().returns(generatedPdf),
        };

        // when
        const response = await certificateController.downloadDivisionCertificates(request, hFake, {
          v2CertificationAttestationPdf: generatePdfStub,
        });

        // then
        expect(generatePdfStub.generate).calledOnceWithExactly({
          certificates,
          i18n: getI18nFromRequest(request),
          isFrenchDomainExtension: true,
        });
        expect(response.source).to.deep.equal(generatedPdf);
        expect(response.headers['Content-Disposition']).to.contains(
          'attachment; filename=20190101_attestations_3b.pdf',
        );
      });
    });
  });

  describe('#downloadSelectedSessionsCertificates', function () {
    const now = Date.now();

    beforeEach(function () {
      sinon.useFakeTimers({ now, toFake: ['Date'] });
    });

    it('should return a a .zip file in a stream', async function () {
      const request = {
        query: { sessionIds: [1, 10, 18], lang: 'fr', isFrenchDomainExtension: 'true' },
      };

      const fileName = `pix-sessions-certificates-${now}.zip`;
      const zipSymbol = Symbol('zip');

      const useCaseStub = sinon.stub(usecases, 'getCertificatesForSession');
      const createZipStreamStub = sinon.stub();

      createZipStreamStub
        .withArgs({
          callbackFnc: useCaseStub,
          callbackArgs: [
            {
              sessionId: 1,
              i18n: getI18nFromRequest(request),
              isFrenchDomainExtension: 'true',
            },
            {
              sessionId: 10,
              i18n: getI18nFromRequest(request),
              isFrenchDomainExtension: 'true',
            },
            {
              sessionId: 18,
              i18n: getI18nFromRequest(request),
              isFrenchDomainExtension: 'true',
            },
          ],
          allowedErrs: [NoCertificationResultsToDownloadError],
        })
        .returns(zipSymbol);

      // when
      const response = await certificateController.downloadSelectedSessionsCertificates(request, hFake, {
        createZipStream: createZipStreamStub,
      });

      expect(response.statusCode).to.equal(200);
      expect(response.headers).to.deep.equal({
        'Content-Disposition': `attachment; filename=${fileName}`,
        'Content-Type': 'application/zip',
      });

      expect(response.source).to.equal(zipSymbol);
    });
  });
});
