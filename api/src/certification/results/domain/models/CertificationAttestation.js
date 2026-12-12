import { COMPETENCES_COUNT, PIX_COUNT_BY_LEVEL } from '../../../../shared/constants.js';

class CertificationAttestation {
  constructor({
    id,
    firstName,
    lastName,
    birthdate,
    birthplace,
    birthCountry,
    isPublished,
    userId,
    date,
    deliveredAt,
    certificationCenter,
    pixScore,
    certifiedBadges,
    resultCompetenceTree,
    verificationCode,
    maxReachableLevelOnCertificationDate,
    version,
  } = {}) {
    this.id = id;
    this.firstName = firstName;
    this.lastName = lastName;
    this.birthdate = birthdate;
    this.birthplace = birthplace || birthCountry;
    this.isPublished = isPublished;
    this.userId = userId;
    this.date = date;
    this.deliveredAt = deliveredAt;
    this.certificationCenter = certificationCenter;
    this.pixScore = pixScore;
    this.certifiedBadges = certifiedBadges;
    this.resultCompetenceTree = resultCompetenceTree ?? null;
    this.verificationCode = verificationCode;
    this.maxReachableLevelOnCertificationDate = maxReachableLevelOnCertificationDate;
    this.version = version;
    this.maxReachableScore = this.maxReachableLevelOnCertificationDate * PIX_COUNT_BY_LEVEL * COMPETENCES_COUNT;
  }

  setResultCompetenceTree(resultCompetenceTree) {
    this.resultCompetenceTree = resultCompetenceTree;
  }

  hasAcquiredAnyComplementaryCertifications() {
    return this.certifiedBadges.length > 0;
  }
}

export { CertificationAttestation };
