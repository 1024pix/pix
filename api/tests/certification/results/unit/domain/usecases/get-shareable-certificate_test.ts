import { expect } from 'chai';
import sinon from 'sinon';

import { type ShareableCertificate } from '../../../../../../src/certification/results/domain/models/ShareableCertificate.js';
import { getShareableCertificate } from '../../../../../../src/certification/results/domain/usecases/get-shareable-certificate.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const buildShareableCertificate = domainBuilder.buildShareableCertificate as (
  data: Record<string, unknown>,
) => ShareableCertificate;

describe('Certification | Results | Unit | Domain | UseCases | get-shareable-certificate', function () {
  it('returns the certificate having the verification code', async function () {
    // given
    const shareableCertificate = buildShareableCertificate({ id: 123 });
    const userCertificateRepository = { getShareableByVerificationCode: sinon.stub() };
    userCertificateRepository.getShareableByVerificationCode
      .withArgs({ verificationCode: 'P-AAAAAAAA', locale: 'fr' })
      .resolves(shareableCertificate);

    // when
    const certificate = await getShareableCertificate({
      verificationCode: 'P-AAAAAAAA',
      locale: 'fr',
      userCertificateRepository,
    });

    // then
    expect(certificate).to.equal(shareableCertificate);
  });

  it('throws a NotFoundError when no certificate has the verification code', async function () {
    // given
    const userCertificateRepository = { getShareableByVerificationCode: sinon.stub() };
    userCertificateRepository.getShareableByVerificationCode
      .withArgs({ verificationCode: 'P-AAAAAAAA', locale: 'fr' })
      .resolves(null);

    // when
    const error = await catchErr(getShareableCertificate)({
      verificationCode: 'P-AAAAAAAA',
      locale: 'fr',
      userCertificateRepository,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
  });
});
