import { expect } from 'chai';
import sinon from 'sinon';

import { NoCertificationResultsToDownloadError } from '../../../../../../src/certification/results/domain/errors.js';
import { SessionAuthorization } from '../../../../../../src/certification/results/domain/models/SessionAuthorization.js';
import { getCertificatesForSession } from '../../../../../../src/certification/results/domain/usecases/get-certificates-for-session.js';
import { AlgorithmEngineVersion } from '../../../../../../src/certification/shared/domain/models/AlgorithmEngineVersion.js';
import {
  SESSION_STATUSES,
  SessionStatus,
} from '../../../../../../src/certification/shared/domain/value-objects/SessionStatus.ts';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

describe('Unit | UseCase | get-certificates-for-session', function () {
  const sessionId = 11;
  const locale = 'fr';
  let i18n;
  let sessionAuthorizationAdapter;
  let certificateForPdfRepository;
  let getCertificatesPDF;

  beforeEach(function () {
    i18n = {
      getLocale: sinon.stub().returns(locale),
      __: sinon.stub().withArgs('certification.certificate.session-pdf-file-name', { sessionId }).returns('filename'),
    };
    sessionAuthorizationAdapter = { find: sinon.stub() };
    sessionAuthorizationAdapter.find.withArgs({ sessionId }).resolves(
      new SessionAuthorization({
        id: sessionId,
        sessionStatus: new SessionStatus({ status: SESSION_STATUSES.PROCESSED }),
      }),
    );
    certificateForPdfRepository = { findBySessionId: sinon.stub() };
    getCertificatesPDF = sinon.stub();
  });

  context('when the session is published', function () {
    it('returns the V3 certificates PDF of the session', async function () {
      // given
      const certificates = [
        domainBuilder.certification.results.buildCertificate({ id: 1 }),
        domainBuilder.certification.results.buildCertificate({ id: 2 }),
      ];
      certificateForPdfRepository.findBySessionId.withArgs({ sessionId, locale }).resolves(certificates);
      const pdf = Symbol('pdf');
      getCertificatesPDF
        .withArgs({
          certificates,
          algorithmEngineVersion: AlgorithmEngineVersion.V3,
          i18n,
          isFrenchDomainExtension: true,
        })
        .resolves(pdf);

      // when
      const result = await getCertificatesForSession({
        sessionId,
        isFrenchDomainExtension: true,
        i18n,
        sessionAuthorizationAdapter,
        certificateForPdfRepository,
        dependencies: { getCertificatesPDF },
      });

      // then
      expect(result).to.deep.equal({ filename: 'filename', content: pdf });
    });

    it('returns the V2 attestations PDF of the session', async function () {
      // given
      const certificates = [domainBuilder.buildCertificationAttestation({ id: 1 })];
      certificateForPdfRepository.findBySessionId.withArgs({ sessionId, locale }).resolves(certificates);
      const pdf = Symbol('pdf');
      getCertificatesPDF
        .withArgs({
          certificates,
          algorithmEngineVersion: AlgorithmEngineVersion.V2,
          i18n,
          isFrenchDomainExtension: true,
        })
        .resolves(pdf);

      // when
      const result = await getCertificatesForSession({
        sessionId,
        isFrenchDomainExtension: true,
        i18n,
        sessionAuthorizationAdapter,
        certificateForPdfRepository,
        dependencies: { getCertificatesPDF },
      });

      // then
      expect(result).to.deep.equal({ filename: 'filename', content: pdf });
    });

    it('throws NoCertificationResultsToDownloadError when the session has no certificate', async function () {
      // given
      certificateForPdfRepository.findBySessionId.withArgs({ sessionId, locale }).resolves([]);

      // when
      const error = await catchErr(getCertificatesForSession)({
        sessionId,
        isFrenchDomainExtension: true,
        i18n,
        sessionAuthorizationAdapter,
        certificateForPdfRepository,
        dependencies: { getCertificatesPDF },
      });

      // then
      expect(error).to.be.instanceOf(NoCertificationResultsToDownloadError);
      expect(getCertificatesPDF).not.to.have.been.called;
    });
  });

  it('throws NoCertificationResultsToDownloadError when the session does not exist', async function () {
    // given
    sessionAuthorizationAdapter.find.withArgs({ sessionId }).resolves(null);

    // when
    const error = await catchErr(getCertificatesForSession)({
      sessionId,
      isFrenchDomainExtension: true,
      i18n,
      sessionAuthorizationAdapter,
      certificateForPdfRepository,
      dependencies: { getCertificatesPDF },
    });

    // then
    expect(error).to.be.instanceOf(NoCertificationResultsToDownloadError);
    expect(certificateForPdfRepository.findBySessionId).not.to.have.been.called;
    expect(getCertificatesPDF).not.to.have.been.called;
  });

  [
    SESSION_STATUSES.CREATED,
    SESSION_STATUSES.STARTED,
    SESSION_STATUSES.TO_FINALIZE,
    SESSION_STATUSES.FINALIZED,
    SESSION_STATUSES.IN_PROCESS,
  ].forEach((status) => {
    it(`throws NoCertificationResultsToDownloadError when the session is ${status}`, async function () {
      // given
      sessionAuthorizationAdapter.find
        .withArgs({ sessionId })
        .resolves(new SessionAuthorization({ id: sessionId, sessionStatus: new SessionStatus({ status }) }));

      // when
      const error = await catchErr(getCertificatesForSession)({
        sessionId,
        isFrenchDomainExtension: true,
        i18n,
        sessionAuthorizationAdapter,
        certificateForPdfRepository,
        dependencies: { getCertificatesPDF },
      });

      // then
      expect(error).to.be.instanceOf(NoCertificationResultsToDownloadError);
      expect(certificateForPdfRepository.findBySessionId).not.to.have.been.called;
      expect(getCertificatesPDF).not.to.have.been.called;
    });
  });
});
