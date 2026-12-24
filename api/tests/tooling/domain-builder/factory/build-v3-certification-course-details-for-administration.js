import { V3CertificationCourseDetailsForAdministration } from '../../../../src/certification/session-management/domain/models/V3CertificationCourseDetailsForAdministration.js';

export const buildV3CertificationCourseDetailsForAdministration = ({
  certificationCourseId,
  isRejectedForFraud = false,
  certificationChallengesForAdministration = [],
  createdAt,
  assessmentState,
  assessmentResultStatus,
  abortReason,
  pixScore,
  reachedMeshIndex,
  eduV3ExternalJuryResult,
  numberOfChallenges,
  certificationFramework,
  versionId,
  lastAnswerAt,
  assessmentDuration,
  extraTimePercentage,
}) => {
  return new V3CertificationCourseDetailsForAdministration({
    certificationCourseId,
    isRejectedForFraud,
    createdAt,
    assessmentState,
    assessmentResultStatus,
    abortReason,
    pixScore,
    reachedMeshIndex,
    eduV3ExternalJuryResult,
    certificationChallengesForAdministration,
    numberOfChallenges,
    certificationFramework,
    versionId,
    lastAnswerAt,
    assessmentDuration,
    extraTimePercentage,
  });
};
