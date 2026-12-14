import { DomainTransaction } from '../../../../shared/domain/DomainTransaction.js';
import { CertificationCandidatesError, NotFoundError } from '../../../../shared/domain/errors.js';
import { type CertificationCpfCity } from '../../../shared/domain/models/CertificationCpfCity.js';
import { type CertificationCpfCountry } from '../../../shared/domain/models/CertificationCpfCountry.js';
import { type CpfBirthInformationValidation } from '../../../shared/domain/services/certification-cpf-service.js';
import { type CandidateIdentity } from '../models/CandidateIdentity.ts';

type CandidateIdentityRepository = {
  get: (params: { certificationCourseId: number }) => Promise<CandidateIdentity | null>;
  save: (params: { candidateIdentity: CandidateIdentity }) => Promise<void>;
};

type CertificationCpfCountryRepository = {
  getByMatcher: (params: { matcher: string }) => Promise<CertificationCpfCountry | null>;
};

type CertificationCpfCityRepository = {
  findByINSEECode: (params: { INSEECode: string }) => Promise<CertificationCpfCity[]>;
  findByPostalCode: (params: { postalCode: string }) => Promise<CertificationCpfCity[]>;
};

type CertificationCpfService = {
  getBirthInformation: (params: {
    birthCountry: string | null | undefined;
    birthCity: string | null | undefined;
    birthPostalCode: string | null | undefined;
    birthINSEECode: string | null | undefined;
    certificationCpfCountryRepository: CertificationCpfCountryRepository;
    certificationCpfCityRepository: CertificationCpfCityRepository;
  }) => Promise<CpfBirthInformationValidation>;
};

type CertificationResultAdapter = {
  updateCertificationResultIdentity: (params: { candidateIdentity: CandidateIdentity }) => Promise<void>;
};

type CorrectCandidateIdentityCommand = {
  certificationCourseId: number;
  firstName: string | null | undefined;
  lastName: string | null | undefined;
  birthdate: string | null | undefined;
  birthplace: string | null | undefined;
  sex: string | null | undefined;
  birthCountry: string | null | undefined;
  birthPostalCode: string | null | undefined;
  birthINSEECode: string | null | undefined;
};

export async function correctCandidateIdentityInCertificationCourse({
  command: {
    certificationCourseId,
    firstName,
    lastName,
    birthdate,
    birthplace,
    sex,
    birthCountry,
    birthPostalCode,
    birthINSEECode,
  },
  candidateIdentityRepository,
  certificationCpfService,
  certificationCpfCountryRepository,
  certificationCpfCityRepository,
  certificationResultAdapter,
}: {
  command: CorrectCandidateIdentityCommand;
  candidateIdentityRepository: CandidateIdentityRepository;
  certificationCpfService: CertificationCpfService;
  certificationCpfCountryRepository: CertificationCpfCountryRepository;
  certificationCpfCityRepository: CertificationCpfCityRepository;
  certificationResultAdapter: CertificationResultAdapter;
}): Promise<CandidateIdentity> {
  const cpfBirthInformation = await certificationCpfService.getBirthInformation({
    birthCountry,
    birthCity: birthplace,
    birthPostalCode,
    birthINSEECode,
    certificationCpfCountryRepository,
    certificationCpfCityRepository,
  });

  if (cpfBirthInformation.hasFailed()) {
    throw new CertificationCandidatesError({ message: cpfBirthInformation.firstErrorMessage });
  }

  return DomainTransaction.execute(async () => {
    const candidateIdentity = await candidateIdentityRepository.get({ certificationCourseId });
    if (!candidateIdentity) {
      throw new NotFoundError(`Certification course of id ${certificationCourseId} does not exist.`);
    }

    candidateIdentity.correct({
      firstName,
      lastName,
      birthdate,
      sex,
      birthCountry: cpfBirthInformation.birthCountry ?? null,
      birthCity: cpfBirthInformation.birthCity ?? null,
      birthPostalCode: cpfBirthInformation.birthPostalCode ?? null,
      birthINSEECode: cpfBirthInformation.birthINSEECode ?? null,
    });

    await candidateIdentityRepository.save({ candidateIdentity });
    await certificationResultAdapter.updateCertificationResultIdentity({ candidateIdentity });

    return candidateIdentity;
  });
}
