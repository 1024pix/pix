import isEmpty from '../../../../shared/infrastructure/utils/is-empty.js';
import { normalizeAndSortChars } from '../../../../shared/infrastructure/utils/string-utils.js';
import { CERTIFICATION_CANDIDATES_ERRORS } from '../constants/certification-candidates-errors.js';

/**
 * @typedef {import('../models/CertificationCpfCountry.js').CertificationCpfCountry} CertificationCpfCountry
 * @typedef {import('../models/CertificationCpfCity.js').CertificationCpfCity} CertificationCpfCity
 */

/**
 * @typedef {object} CertificationCpfCountryRepository
 * @property {(params: { matcher: string }) => Promise<CertificationCpfCountry | null>} getByMatcher
 */

/**
 * @typedef {object} CertificationCpfCityRepository
 * @property {(params: { INSEECode: string }) => Promise<Array<CertificationCpfCity>>} findByINSEECode
 * @property {(params: { postalCode: string }) => Promise<Array<CertificationCpfCity>>} findByPostalCode
 */

export const CpfValidationStatus = {
  FAILURE: 'FAILURE',
  SUCCESS: 'SUCCESS',
};

export class CpfBirthInformationValidation {
  /**
   * @param {object} [params]
   * @param {string | null} [params.birthCountry]
   * @param {string | null} [params.birthINSEECode]
   * @param {string | null} [params.birthPostalCode]
   * @param {string | null} [params.birthCity]
   * @param {Array<{ message: string, code: string }>} [params.errors]
   */
  constructor({ birthCountry, birthINSEECode, birthPostalCode, birthCity, errors = [] } = { errors: [] }) {
    this.birthCountry = birthCountry;
    this.birthINSEECode = birthINSEECode;
    this.birthPostalCode = birthPostalCode;
    this.birthCity = birthCity;
    this.errors = errors;
  }

  get status() {
    return this.errors.length === 0 ? CpfValidationStatus.SUCCESS : CpfValidationStatus.FAILURE;
  }

  /**
   * @param {object} params
   * @param {{ code: string, getMessage: (data?: object) => string }} params.certificationCandidateError
   * @param {object} [params.data]
   */
  failure({ certificationCandidateError, data }) {
    const message = certificationCandidateError.getMessage(data);
    this.errors.push({ message, code: certificationCandidateError.code });
  }

  /**
   * @param {object} params
   * @param {string | null} params.birthCountry
   * @param {string | null} params.birthINSEECode
   * @param {string | null} params.birthPostalCode
   * @param {string | null} params.birthCity
   */
  success({ birthCountry, birthINSEECode, birthPostalCode, birthCity }) {
    this.birthCountry = birthCountry;
    this.birthINSEECode = birthINSEECode;
    this.birthPostalCode = birthPostalCode;
    this.birthCity = birthCity;
  }

  hasFailed() {
    return this.status === CpfValidationStatus.FAILURE;
  }

  get firstErrorMessage() {
    return this.errors?.[0]?.message;
  }

  get firstErrorCode() {
    return this.errors?.[0]?.code;
  }
}

function _getForeignCountryBirthInformation({
  birthCity,
  birthINSEECode,
  birthPostalCode,
  country,
  cpfBirthInformationValidation,
}) {
  if (!birthCity) {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_FOREIGN_BIRTH_CITY_REQUIRED,
    });
  }

  if (birthPostalCode) {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_FOREIGN_POSTAL_CODE_MUST_BE_EMPTY,
    });
  }

  if (birthINSEECode !== '99') {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_FOREIGN_INSEE_CODE_NOT_VALID,
    });
  }

  if (!cpfBirthInformationValidation.hasFailed()) {
    cpfBirthInformationValidation.success({
      birthCountry: country.commonName,
      birthINSEECode: country.code,
      birthPostalCode: null,
      birthCity,
    });
  }
}

async function _getBirthInformationByINSEECode({
  birthINSEECode,
  country,
  cpfBirthInformationValidation,
  certificationCpfCityRepository,
}) {
  const cities = await certificationCpfCityRepository.findByINSEECode({ INSEECode: birthINSEECode });

  if (isEmpty(cities)) {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_INSEE_CODE_NOT_VALID,
      data: { birthINSEECode },
    });
  }

  if (!cpfBirthInformationValidation.hasFailed()) {
    cpfBirthInformationValidation.success({
      birthCountry: country.commonName,
      birthINSEECode,
      birthPostalCode: null,
      birthCity: _getActualCity(cities),
    });
  }
}

async function _getBirthInformationByPostalCode({
  birthCity,
  birthPostalCode,
  country,
  cpfBirthInformationValidation,
  certificationCpfCityRepository,
}) {
  const cities = await certificationCpfCityRepository.findByPostalCode({ postalCode: birthPostalCode });
  if (isEmpty(cities)) {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_POSTAL_CODE_NOT_FOUND,
      data: { birthPostalCode },
    });
    return;
  }

  const normalizedAndSortedCity = normalizeAndSortChars(birthCity);
  const matchedCity = cities.find((city) => normalizeAndSortChars(city.name) === normalizedAndSortedCity);

  if (!matchedCity) {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_POSTAL_CODE_CITY_NOT_VALID,
      data: { birthPostalCode, birthCity },
    });
  }

  if (!cpfBirthInformationValidation.hasFailed()) {
    cpfBirthInformationValidation.success({
      birthCountry: country.commonName,
      birthINSEECode: null,
      birthPostalCode,
      birthCity: matchedCity.name,
    });
  }
}

/**
 * Checks the candidate's birth information against the CPF referential (countries and cities)
 * and returns the normalized birth information, or the validation errors.
 *
 * @param {object} params
 * @param {string | null | undefined} params.birthCountry
 * @param {string | null | undefined} params.birthCity
 * @param {string | null | undefined} params.birthPostalCode
 * @param {string | null | undefined} params.birthINSEECode
 * @param {CertificationCpfCountryRepository} params.certificationCpfCountryRepository
 * @param {CertificationCpfCityRepository} params.certificationCpfCityRepository
 * @returns {Promise<CpfBirthInformationValidation>}
 */
export async function getBirthInformation({
  birthCountry,
  birthCity,
  birthPostalCode,
  birthINSEECode,
  certificationCpfCountryRepository,
  certificationCpfCityRepository,
}) {
  const cpfBirthInformationValidation = new CpfBirthInformationValidation({
    birthCountry,
    birthCity,
    birthPostalCode,
    birthINSEECode,
  });

  if (!birthCountry && !birthINSEECode && !birthPostalCode && !birthCity) {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_INFORMATION_REQUIRED,
    });
    return cpfBirthInformationValidation;
  }

  if (!birthCountry) {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_COUNTRY_REQUIRED,
    });
    return cpfBirthInformationValidation;
  }

  const foundCountry = await _getCountry({ birthCountry, certificationCpfCountryRepository });
  if (!foundCountry) {
    cpfBirthInformationValidation.failure({
      certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_COUNTRY_NOT_FOUND,
      data: { birthCountry },
    });
    return cpfBirthInformationValidation;
  }

  if (foundCountry.isForeign()) {
    _getForeignCountryBirthInformation({
      birthCity,
      birthINSEECode,
      birthPostalCode,
      country: foundCountry,
      cpfBirthInformationValidation,
    });
  } else {
    if (
      (!birthINSEECode && !birthPostalCode && !birthCity) ||
      (birthINSEECode && birthPostalCode) ||
      (birthINSEECode && birthCity)
    ) {
      cpfBirthInformationValidation.failure({
        certificationCandidateError:
          CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_INSEE_CODE_OR_BIRTH_POSTAL_CODE_AND_BIRTH_CITY_REQUIRED,
      });
      return cpfBirthInformationValidation;
    }

    if (birthCity && !birthPostalCode) {
      cpfBirthInformationValidation.failure({
        certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_POSTAL_CODE_REQUIRED,
      });
      return cpfBirthInformationValidation;
    }

    if (!birthCity && birthPostalCode) {
      cpfBirthInformationValidation.failure({
        certificationCandidateError: CERTIFICATION_CANDIDATES_ERRORS.CANDIDATE_BIRTH_CITY_REQUIRED,
      });
      return cpfBirthInformationValidation;
    }

    if (birthINSEECode) {
      await _getBirthInformationByINSEECode({
        birthINSEECode,
        country: foundCountry,
        cpfBirthInformationValidation,
        certificationCpfCityRepository,
      });
    }

    if (birthPostalCode) {
      await _getBirthInformationByPostalCode({
        birthCity,
        birthPostalCode,
        country: foundCountry,
        cpfBirthInformationValidation,
        certificationCpfCityRepository,
      });
    }
  }

  return cpfBirthInformationValidation;
}

async function _getCountry({ birthCountry, certificationCpfCountryRepository }) {
  const matcher = normalizeAndSortChars(birthCountry);
  return certificationCpfCountryRepository.getByMatcher({ matcher });
}

function _getActualCity(cities) {
  const actualCity = cities.find((city) => city.isActualName);
  return actualCity.name;
}
