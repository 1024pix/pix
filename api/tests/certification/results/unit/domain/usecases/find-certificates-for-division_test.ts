import { expect } from 'chai';
import sinon from 'sinon';

import { type CertificationAttestation } from '../../../../../../src/certification/results/domain/models/CertificationAttestation.js';
import { Learner } from '../../../../../../src/certification/results/domain/models/Learner.ts';
import { findCertificatesForDivision } from '../../../../../../src/certification/results/domain/usecases/find-certificates-for-division.ts';
import { NoCertificateForDivisionError } from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr, preventStubsToBeCalledUnexpectedly } from '../../../../../tooling/test-utils/error.ts';

const resultsDomainBuilder = domainBuilder as {
  buildCertificationAttestation: (params: { id: number }) => CertificationAttestation;
};

describe('Certification | Results | Unit | Domain | UseCases | find-certificates-for-division', function () {
  const organizationId = 1234;
  const division = '3b';
  const locale = 'fr';
  let organizationLearnerAdapter: { findInOrganizationByDivision: sinon.SinonStub };
  let certificateForPdfRepository: { findMostRecentByLearners: sinon.SinonStub };

  beforeEach(function () {
    organizationLearnerAdapter = { findInOrganizationByDivision: sinon.stub() };
    certificateForPdfRepository = { findMostRecentByLearners: sinon.stub() };
    preventStubsToBeCalledUnexpectedly([
      organizationLearnerAdapter.findInOrganizationByDivision,
      certificateForPdfRepository.findMostRecentByLearners,
    ]);
  });

  it('returns the most recent certificates of the learners of the division', async function () {
    // given
    const certificates = [
      resultsDomainBuilder.buildCertificationAttestation({ id: 123 }),
      resultsDomainBuilder.buildCertificationAttestation({ id: 456 }),
    ];
    organizationLearnerAdapter.findInOrganizationByDivision
      .withArgs({ organizationId, division })
      .resolves([new Learner({ id: 1 }), new Learner({ id: 2 })]);
    certificateForPdfRepository.findMostRecentByLearners
      .withArgs({ learnerIds: [1, 2], locale })
      .resolves(certificates);

    // when
    const result = await findCertificatesForDivision({
      organizationId,
      division,
      locale,
      organizationLearnerAdapter,
      certificateForPdfRepository,
    });

    // then
    expect(result).to.equal(certificates);
  });

  it('throws a NoCertificateForDivisionError when the division has no learner', async function () {
    // given
    organizationLearnerAdapter.findInOrganizationByDivision.withArgs({ organizationId, division }).resolves([]);

    // when
    const error = await catchErr(findCertificatesForDivision)({
      organizationId,
      division,
      locale,
      organizationLearnerAdapter,
      certificateForPdfRepository,
    });

    // then
    expect(error).to.be.an.instanceOf(NoCertificateForDivisionError);
    sinon.assert.notCalled(certificateForPdfRepository.findMostRecentByLearners);
  });

  it('throws a NoCertificateForDivisionError when the learners have no certificate', async function () {
    // given
    organizationLearnerAdapter.findInOrganizationByDivision
      .withArgs({ organizationId, division })
      .resolves([new Learner({ id: 1 })]);
    certificateForPdfRepository.findMostRecentByLearners.withArgs({ learnerIds: [1], locale }).resolves([]);

    // when
    const error = await catchErr(findCertificatesForDivision)({
      organizationId,
      division,
      locale,
      organizationLearnerAdapter,
      certificateForPdfRepository,
    });

    // then
    expect(error).to.be.an.instanceOf(NoCertificateForDivisionError);
  });
});
