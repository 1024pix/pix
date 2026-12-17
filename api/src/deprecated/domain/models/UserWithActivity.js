import dayjs from 'dayjs';

import { config } from '../../../../config/config.js';
import { STATUS } from '../../../legal-documents/domain/models/LegalDocumentStatus.js';

class UserWithActivity {
  constructor({ user, tosStatus, hasAssessmentParticipations, codeForLastProfileToShare, hasRecommendedTrainings }) {
    Object.assign(this, user);

    this.hasAssessmentParticipations = hasAssessmentParticipations;
    this.codeForLastProfileToShare = codeForLastProfileToShare;
    this.hasRecommendedTrainings = hasRecommendedTrainings;
    this.pixAppTermsOfServiceStatus = tosStatus.status;
    this.pixAppTermsOfServiceDocumentPath = tosStatus.documentPath;
  }

  get shouldSeeDataProtectionPolicyInformationBanner() {
    const isLearner = this.pixAppTermsOfServiceStatus === STATUS.NOT_APPLICABLE;
    if (isLearner) {
      return false;
    }
    const parsedDate = new Date(this.lastDataProtectionPolicySeenAt);
    return dayjs(parsedDate).isBefore(dayjs(config.dataProtectionPolicy.updateDate));
  }
}

export { UserWithActivity };
