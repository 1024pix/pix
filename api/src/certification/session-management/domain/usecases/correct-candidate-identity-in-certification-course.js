import { CertificationCandidatesError } from '../../../../../src/shared/domain/errors.js';
/**
 * @typedef {import('../../domain/usecases/index.js').SharedCertificationCourseRepository} SharedCertificationCourseRepository
 * @typedef {import('../../domain/usecases/index.js').CertificationCpfService} CertificationCpfService
 * @typedef {import('../../domain/usecases/index.js').CertificationCpfCountryRepository} CertificationCpfCountryRepository
 * @typedef {import('../../domain/usecases/index.js').CertificationCpfCityRepository} CertificationCpfCityRepository
 */

/**
 * @param {object} params
 * @param {SharedCertificationCourseRepository} params.sharedCertificationCourseRepository
 * @param {CertificationCpfService} params.certificationCpfService
 * @param {CertificationCpfCountryRepository} params.certificationCpfCountryRepository
 * @param {CertificationCpfCityRepository} params.certificationCpfCityRepository
 **/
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

  sharedCertificationCourseRepository,
  certificationCpfService,
  certificationCpfCountryRepository,
  certificationCpfCityRepository,
}) {
  const certificationCourse = await sharedCertificationCourseRepository.get({ id: certificationCourseId });
  certificationCourse.correctFirstName(firstName);
  certificationCourse.correctLastName(lastName);
  certificationCourse.correctBirthdate(birthdate);
  certificationCourse.correctBirthplace(birthplace);
  certificationCourse.correctSex(sex);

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

  certificationCourse.correctBirthInformation(cpfBirthInformation);

  const updatedCertificationCourse = await sharedCertificationCourseRepository.update({ certificationCourse });

  return updatedCertificationCourse;
}
