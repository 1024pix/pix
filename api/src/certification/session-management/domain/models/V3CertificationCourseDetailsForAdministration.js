import { computeMaximumDurationInMs } from '../services/maximum-duration-service.ts';

export class V3CertificationCourseDetailsForAdministration {
  constructor({
    certificationCourseId,
    certificationChallengesForAdministration = [],
    isRejectedForFraud,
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
    assessmentDuration = null,
    extraTimePercentage = null,
  }) {
    this.certificationCourseId = certificationCourseId;
    this.isRejectedForFraud = isRejectedForFraud;
    this.certificationChallengesForAdministration = certificationChallengesForAdministration;
    this.createdAt = createdAt;
    this.assessmentState = assessmentState;
    this.assessmentResultStatus = assessmentResultStatus;
    this.abortReason = abortReason;
    this.pixScore = pixScore;
    this.reachedMeshIndex = reachedMeshIndex;
    this.eduV3ExternalJuryResult = eduV3ExternalJuryResult;
    this.numberOfChallenges = numberOfChallenges;
    this.certificationFramework = certificationFramework;
    this.versionId = versionId;
    this.lastAnswerAt = lastAnswerAt;
    this.assessmentDuration = assessmentDuration;
    this.extraTimePercentage = extraTimePercentage;
  }

  get maximumDurationInMs() {
    return computeMaximumDurationInMs({
      assessmentDuration: this.assessmentDuration,
      extraTimePercentage: this.extraTimePercentage,
    });
  }

  get reachedResultKey() {
    const resultKey = this.eduV3ExternalJuryResult || (this.reachedMeshIndex ?? 'BELOW_MINIMUM');
    return `${this.certificationFramework}.${resultKey}`;
  }

  setCompetencesDetails(competenceList) {
    this.certificationChallengesForAdministration.forEach((challenge) => {
      challenge.setCompetenceDetails(competenceList);
    });
  }
}
