import { expect } from 'chai';
import sinon from 'sinon';

import { type PrivateCertificate } from '../../../../../../src/certification/results/domain/models/PrivateCertificate.js';
import { getPrivateCertificate } from '../../../../../../src/certification/results/domain/usecases/get-private-certificate.ts';
import { NotFoundError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

const buildPrivateCertificate = domainBuilder.buildPrivateCertificate as (
  data: Record<string, unknown>,
) => PrivateCertificate;

describe('Certification | Results | Unit | Domain | UseCases | get-private-certificate', function () {
  it('returns the certificate of the certification course', async function () {
    // given
    const privateCertificate = buildPrivateCertificate({ id: 123 });
    const userCertificateRepository = { getPrivateByCertificationCourseId: sinon.stub() };
    userCertificateRepository.getPrivateByCertificationCourseId
      .withArgs({ certificationCourseId: 123, locale: 'fr' })
      .resolves(privateCertificate);

    // when
    const certificate = await getPrivateCertificate({
      certificationCourseId: 123,
      locale: 'fr',
      userCertificateRepository,
    });

    // then
    expect(certificate).to.equal(privateCertificate);
  });

  it('throws a NotFoundError when there is no certificate for the certification course', async function () {
    // given
    const userCertificateRepository = { getPrivateByCertificationCourseId: sinon.stub() };
    userCertificateRepository.getPrivateByCertificationCourseId
      .withArgs({ certificationCourseId: 123, locale: 'fr' })
      .resolves(null);

    // when
    const error = await catchErr(getPrivateCertificate)({
      certificationCourseId: 123,
      locale: 'fr',
      userCertificateRepository,
    });

    // then
    expect(error).to.be.instanceOf(NotFoundError);
  });
});
