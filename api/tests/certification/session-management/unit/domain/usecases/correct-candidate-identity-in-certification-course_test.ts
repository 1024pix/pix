import { expect } from 'chai';
import sinon from 'sinon';

import type {
  CandidateIdentity,
  CandidateIdentityProps,
} from '../../../../../../src/certification/session-management/domain/models/CandidateIdentity.ts';
import { correctCandidateIdentityInCertificationCourse } from '../../../../../../src/certification/session-management/domain/usecases/correct-candidate-identity-in-certification-course.ts';
import { CpfBirthInformationValidation } from '../../../../../../src/certification/shared/domain/services/certification-cpf-service.js';
import { DomainTransaction } from '../../../../../../src/shared/domain/DomainTransaction.js';
import {
  CertificationCandidatesError,
  EntityValidationError,
  NotFoundError,
} from '../../../../../../src/shared/domain/errors.js';
import { domainBuilder } from '../../../../../tooling/domain-builder/domain-builder.js';
import { catchErr } from '../../../../../tooling/test-utils/error.ts';

// domainBuilder.certification is inferred as `any` (builders import the domainBuilder index: circular inference).
const certificationDomainBuilder = domainBuilder.certification as {
  sessionManagement: {
    buildCandidateIdentity: (data?: Partial<CandidateIdentityProps>) => CandidateIdentity;
  };
};
const { buildCandidateIdentity } = certificationDomainBuilder.sessionManagement;

describe('Certification | Session-management | Unit | Domain | UseCases | correct-candidate-identity-in-certification-course', function () {
  const certificationCourseId = 4;
  const certificationCpfCountryRepository = { getByMatcher: sinon.stub() };
  const certificationCpfCityRepository = { findByINSEECode: sinon.stub(), findByPostalCode: sinon.stub() };
  const command = {
    certificationCourseId,
    firstName: '  Maurice ',
    lastName: 'Dupont',
    birthdate: '2000-01-01',
    sex: 'F',
    birthplace: 'PARIS 15',
    birthINSEECode: null,
    birthCountry: 'FRANCE',
    birthPostalCode: '75015',
  };
  let candidateIdentityRepository: { get: sinon.SinonStub; save: sinon.SinonStub };
  let certificationCpfService: { getBirthInformation: sinon.SinonStub };
  let certificationResultAdapter: { updateCertificationResultIdentity: sinon.SinonStub };
  let dependencies: {
    candidateIdentityRepository: typeof candidateIdentityRepository;
    certificationCpfService: typeof certificationCpfService;
    certificationCpfCountryRepository: typeof certificationCpfCountryRepository;
    certificationCpfCityRepository: typeof certificationCpfCityRepository;
    certificationResultAdapter: typeof certificationResultAdapter;
  };
  let transactionStub: sinon.SinonStub;

  beforeEach(function () {
    candidateIdentityRepository = { get: sinon.stub(), save: sinon.stub() };
    certificationCpfService = { getBirthInformation: sinon.stub() };
    certificationResultAdapter = { updateCertificationResultIdentity: sinon.stub().resolves() };
    dependencies = {
      candidateIdentityRepository,
      certificationCpfService,
      certificationCpfCountryRepository,
      certificationCpfCityRepository,
      certificationResultAdapter,
    };
    transactionStub = sinon.stub(DomainTransaction, 'execute').callsFake((callback: () => unknown) => callback());
  });

  function stubBirthInformation(cpfBirthInformationValidation: CpfBirthInformationValidation) {
    certificationCpfService.getBirthInformation
      .withArgs({
        birthCountry: 'FRANCE',
        birthCity: 'PARIS 15',
        birthPostalCode: '75015',
        birthINSEECode: null,
        certificationCpfCountryRepository,
        certificationCpfCityRepository,
      })
      .resolves(cpfBirthInformationValidation);
  }

  function stubSuccessfulBirthInformation() {
    const cpfBirthInformationValidation = new CpfBirthInformationValidation();
    cpfBirthInformationValidation.success({
      birthCountry: 'FRANCE',
      birthINSEECode: null,
      birthPostalCode: '75015',
      birthCity: 'PARIS 15',
    });
    stubBirthInformation(cpfBirthInformationValidation);
  }

  it('should correct the candidate identity, save it, report it to the certification result and return it', async function () {
    // given
    candidateIdentityRepository.get.withArgs({ certificationCourseId }).resolves(
      buildCandidateIdentity({
        certificationCourseId,
        firstName: 'Peter',
        lastName: 'Parker',
        birthdate: '1990-01-01',
        sex: 'M',
        birthplace: 'New York',
        birthCountry: 'ETATS-UNIS',
        birthPostalCode: null,
        birthINSEECode: '99404',
      }),
    );
    stubSuccessfulBirthInformation();

    // when
    const result = await correctCandidateIdentityInCertificationCourse({ command, ...dependencies });

    // then
    const expectedCandidateIdentity = buildCandidateIdentity({
      certificationCourseId,
      firstName: 'Maurice',
      lastName: 'Dupont',
      birthdate: '2000-01-01',
      sex: 'F',
      birthplace: 'PARIS 15',
      birthCountry: 'FRANCE',
      birthPostalCode: '75015',
      birthINSEECode: null,
    });
    expect(candidateIdentityRepository.save).to.have.been.calledOnceWithExactly({
      candidateIdentity: expectedCandidateIdentity,
    });
    expect(certificationResultAdapter.updateCertificationResultIdentity).to.have.been.calledOnceWithExactly({
      candidateIdentity: expectedCandidateIdentity,
    });
    sinon.assert.calledOnce(transactionStub);
    expect(result).to.deep.equal(expectedCandidateIdentity);
  });

  context('when the certification course does not exist', function () {
    it('should throw a NotFoundError', async function () {
      // given
      stubSuccessfulBirthInformation();
      candidateIdentityRepository.get.withArgs({ certificationCourseId }).resolves(null);

      // when
      const error = await catchErr(correctCandidateIdentityInCertificationCourse)({ command, ...dependencies });

      // then
      expect(error).to.be.instanceOf(NotFoundError);
      expect(candidateIdentityRepository.save).to.have.callCount(0);
      expect(certificationResultAdapter.updateCertificationResultIdentity).to.have.callCount(0);
    });
  });

  context('when a corrected value is invalid', function () {
    it('should throw an EntityValidationError', async function () {
      // given
      stubSuccessfulBirthInformation();
      candidateIdentityRepository.get
        .withArgs({ certificationCourseId })
        .resolves(buildCandidateIdentity({ certificationCourseId }));

      // when
      const error = await catchErr(correctCandidateIdentityInCertificationCourse)({
        command: { ...command, lastName: '   ' },
        ...dependencies,
      });

      // then
      expect(error).to.be.instanceOf(EntityValidationError);
      expect(candidateIdentityRepository.save).to.have.callCount(0);
      expect(certificationResultAdapter.updateCertificationResultIdentity).to.have.callCount(0);
    });
  });

  context('when the birth information validation fails', function () {
    it('should throw a CertificationCandidatesError before reading the candidate identity', async function () {
      // given
      const cpfBirthInformationValidation = new CpfBirthInformationValidation();
      cpfBirthInformationValidation.failure({
        certificationCandidateError: { code: 'SOME_CODE', getMessage: () => 'Failure message' },
      });
      stubBirthInformation(cpfBirthInformationValidation);

      // when
      const error = await catchErr(correctCandidateIdentityInCertificationCourse)({ command, ...dependencies });

      // then
      expect(error).to.be.instanceOf(CertificationCandidatesError);
      expect((error as CertificationCandidatesError).message).to.equal('Failure message');
      expect(candidateIdentityRepository.get).to.have.callCount(0);
      expect(candidateIdentityRepository.save).to.have.callCount(0);
      expect(certificationResultAdapter.updateCertificationResultIdentity).to.have.callCount(0);
    });
  });
});
