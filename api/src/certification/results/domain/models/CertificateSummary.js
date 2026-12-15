import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';
import { Frameworks, isEduFramework } from '../../../shared/domain/models/Frameworks.js';
import { JuryComment, JuryCommentContexts } from '../../../shared/domain/models/JuryComment.js';
import { CERTIFICATION_RESULT_STATUSES, PENDING_CERTIFICATION_RESULT_STATUS } from '../constants.ts';
import { CertificateMeshLevel } from './v3/CertificateMeshLevel.js';

export const CERTIFICATE_STATUSES = {
  WAITING_FOR_RESULTS: 'WAITING_FOR_RESULTS',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  CANCELLED_BY_JURY: 'CANCELLED_BY_JURY',
  VALIDATED: 'VALIDATED',
};

export const EXTRA_CERTIFICATE_STATUSES = {
  WAITING_FOR_RESULTS: 'WAITING_FOR_RESULTS',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
  ACQUIRED: 'ACQUIRED',
  NOT_ACQUIRED: 'NOT_ACQUIRED',
};

export const CERTIFICATE_TYPES = {
  CERTIFICATE: 'CERTIFICATE',
  ATTESTATION: 'ATTESTATION',
};

export class CertificateSummary {
  #certificateMeshLevel;

  constructor({
    id,
    verificationCode,
    certificationStartedAt,
    certificationFramework,
    certificationCenterName,
    pixScore,
    juryComment,
    status,
    extraCertificationStatus,
    certificateType,
    reachedMeshLevel,
    certificateMeshLevel,
  }) {
    this.id = id;
    this.verificationCode = verificationCode;
    this.certificationStartedAt = certificationStartedAt;
    this.certificationFramework = certificationFramework;
    this.certificationCenterName = certificationCenterName;
    this.pixScore = pixScore;
    this.juryComment = juryComment;
    this.status = status;
    this.extraCertificationStatus = extraCertificationStatus;
    this.certificateType = certificateType;
    this.reachedMeshLevel = reachedMeshLevel;
    this.#certificateMeshLevel = certificateMeshLevel ?? null;
  }

  get badgeUrl() {
    return this.#certificateMeshLevel?.badgeUrl ?? null;
  }

  static buildFrom({
    certificationCourseId,
    verificationCode,
    startedAt,
    framework,
    certificationCenter,
    pixScore,
    commentForCandidate,
    commentByAutoJury,
    status,
    hasAcquiredClea,
    v2ComplementaryVoletPixAcquired,
    v2EduVoletExterneAcquired,
    algorithmEngineVersion,
    reachedMeshIndex,
    v3EduExternalJuryResult,
  }) {
    const isExtraCertificationAcquired = CertificateSummary.#isExtraCertificationAcquired({
      algorithmEngineVersion,
      framework,
      hasAcquiredClea,
      v2ComplementaryVoletPixAcquired,
      v2EduVoletExterneAcquired,
    });

    const mappingCertificationResultStatuses = {
      [CERTIFICATION_RESULT_STATUSES.CANCELLED]: CERTIFICATE_STATUSES.CANCELLED,
      [CERTIFICATION_RESULT_STATUSES.CANCELLED_BY_JURY]: CERTIFICATE_STATUSES.CANCELLED_BY_JURY,
      [CERTIFICATION_RESULT_STATUSES.VALIDATED]: CERTIFICATE_STATUSES.VALIDATED,
      [CERTIFICATION_RESULT_STATUSES.REJECTED]: CERTIFICATE_STATUSES.REJECTED,
    };

    const mappingExtraCertificationStatus = {
      [true]: EXTRA_CERTIFICATE_STATUSES.ACQUIRED,
      [false]: EXTRA_CERTIFICATE_STATUSES.NOT_ACQUIRED,
      [null]: EXTRA_CERTIFICATE_STATUSES.NOT_APPLICABLE,
    };

    const isWaitingForResult = status === PENDING_CERTIFICATION_RESULT_STATUS;
    const isRejectedV3 =
      AlgorithmEngineVersion.isV3(algorithmEngineVersion) && status === CERTIFICATION_RESULT_STATUSES.REJECTED;

    let certificateStatus, extraCertificationStatus;
    if (isWaitingForResult) {
      certificateStatus = CERTIFICATE_STATUSES.WAITING_FOR_RESULTS;
      extraCertificationStatus = null;
    } else {
      certificateStatus = mappingCertificationResultStatuses[status];
      const isCancelled = CertificateSummary.#isCancelled(status);
      extraCertificationStatus = isCancelled ? null : mappingExtraCertificationStatus[isExtraCertificationAcquired];
    }

    const juryComment = new JuryComment({
      commentByAutoJury,
      fallbackComment: commentForCandidate,
      context: JuryCommentContexts.CANDIDATE,
    });

    const certificateType = AlgorithmEngineVersion.isV3(algorithmEngineVersion)
      ? CERTIFICATE_TYPES.CERTIFICATE
      : CERTIFICATE_TYPES.ATTESTATION;

    const certificateMeshLevel =
      isRejectedV3 || isWaitingForResult
        ? null
        : new CertificateMeshLevel({
            reachedMeshIndex,
            certificationFramework: framework,
            eduV3ExternalJuryResult: v3EduExternalJuryResult,
          });

    return new CertificateSummary({
      id: certificationCourseId,
      verificationCode,
      certificationStartedAt: startedAt,
      certificationFramework: framework,
      certificationCenterName: certificationCenter,
      pixScore,
      juryComment: juryComment,
      status: certificateStatus,
      extraCertificationStatus,
      certificateType,
      reachedMeshLevel: certificateMeshLevel?.meshLevel ?? null,
      certificateMeshLevel,
    });
  }

  static #isExtraCertificationAcquired({
    algorithmEngineVersion,
    framework,
    hasAcquiredClea,
    v2ComplementaryVoletPixAcquired,
    v2EduVoletExterneAcquired,
  }) {
    if (framework === Frameworks.CLEA) {
      return hasAcquiredClea;
    }
    if (!AlgorithmEngineVersion.isV2(algorithmEngineVersion)) {
      return null;
    }
    if ([Frameworks.DROIT, Frameworks.PRO_SANTE].includes(framework)) {
      return v2ComplementaryVoletPixAcquired;
    }
    if (isEduFramework(framework)) {
      return v2ComplementaryVoletPixAcquired && (v2EduVoletExterneAcquired ?? true);
    }
    return null;
  }

  static #isCancelled(status) {
    return [CERTIFICATION_RESULT_STATUSES.CANCELLED_BY_JURY, CERTIFICATION_RESULT_STATUSES.CANCELLED].includes(status);
  }
}
