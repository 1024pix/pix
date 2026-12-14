/**
 * @typedef {import ('../../read-models/CertifiedBadge.js').CertifiedBadge} CertifiedBadge
 */
import { CORE_LEVELS } from '../../../../shared/domain/constants/mesh-configuration.js';
import { MAX_REACHABLE_SCORE } from '../../constants.ts';
import { CertificateMeshLevel } from './CertificateMeshLevel.js';

export class Certificate {
  /**
   * @param {object} props
   * @param {number} props.id - certification course id
   * @param {string} props.firstName
   * @param {string} props.lastName
   * @param {string} props.birthdate
   * @param {string | null} props.birthplace
   * @param {string | null} props.birthCountry
   * @param {string} props.certificationCenter - center name
   * @param {Date} props.deliveredAt
   * @param {number | null} props.pixScore
   * @param {number | null} props.reachedMeshIndex
   * @param {string | null} [props.eduV3ExternalJuryResult]
   * @param {string} props.verificationCode
   * @param {ResultCompetenceTree} props.resultCompetenceTree
   * @param {AlgorithmEngineVersion} props.algorithmEngineVersion
   * @param {Date} props.certificationDate - date of certification
   * @param {string} props.certificationFramework
   * @param {CertifiedBadge | null} props.acquiredComplementaryCertification
   */
  constructor({
    id,
    firstName,
    lastName,
    birthdate,
    birthplace,
    birthCountry,
    certificationCenter,
    deliveredAt,
    pixScore,
    reachedMeshIndex,
    eduV3ExternalJuryResult,
    verificationCode,
    resultCompetenceTree,
    algorithmEngineVersion,
    certificationDate,
    certificationFramework,
    acquiredComplementaryCertification,
  } = {}) {
    this.id = id;
    this.firstName = firstName;
    this.lastName = lastName;
    this.birthdate = birthdate;
    this.birthplace = birthplace || birthCountry;
    this.deliveredAt = deliveredAt;
    this.certificationCenter = certificationCenter;
    this.pixScore = pixScore;
    this.globalLevel = this.#findLevel({ reachedMeshIndex, certificationFramework, eduV3ExternalJuryResult });
    this.verificationCode = verificationCode;
    this.maxReachableScore = MAX_REACHABLE_SCORE;
    this.resultCompetenceTree = this.globalLevel?.meshLevel && this.pixScore ? resultCompetenceTree : null;
    this.algorithmEngineVersion = algorithmEngineVersion;
    this.certificationDate = certificationDate;
    this.acquiredComplementaryCertification = acquiredComplementaryCertification;
    this.certificationFramework = certificationFramework;
  }

  get badgeUrl() {
    return this.globalLevel?.badgeUrl ?? null;
  }

  #findLevel({ reachedMeshIndex, certificationFramework, eduV3ExternalJuryResult }) {
    const globalCertificationLevel = new CertificateMeshLevel({
      reachedMeshIndex,
      certificationFramework,
      eduV3ExternalJuryResult,
    });

    return globalCertificationLevel.meshLevel === CORE_LEVELS[0] ? null : globalCertificationLevel;
  }
}
