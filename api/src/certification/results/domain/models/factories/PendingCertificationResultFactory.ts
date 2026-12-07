import type { UUID } from 'node:crypto';

import { UserCertificationResult } from '../NewCertificationResult.ts';
import { PendingCertificationResult } from '../PendingCertificationResult.ts';
import type { PendingCertificationResultSourceData } from './CertificationResultSourceData.ts';

export class PendingCertificationResultFactory {
  static buildAll({ certificationData, learnerData }: PendingCertificationResultSourceData, uuidGenerator: () => UUID) {
    const errors: Record<number, string> = {};
    const pendingCertificationResults: PendingCertificationResult[] = [];
    const userCertificationResults: UserCertificationResult[] = [];
    const learnerItemByLearnerId = new Map(learnerData.map((item) => [item.organizationLearnerId, item]));

    for (const certificationItem of certificationData) {
      const learnerItem = certificationItem.organizationLearnerId
        ? learnerItemByLearnerId.get(certificationItem.organizationLearnerId)
        : undefined;
      const id = certificationItem.certificationResultId ?? uuidGenerator();
      const pendingCertificationResult = new PendingCertificationResult({
        id,
        algorithmEngineVersion: certificationItem.algorithmEngineVersion,
        firstName: certificationItem.firstName,
        middleName: learnerItem?.middleName ?? null,
        thirdName: learnerItem?.thirdName ?? null,
        lastName: certificationItem.lastName,
        externalId: certificationItem.externalId,
        nationalStudentId: learnerItem?.nationalStudentId ?? null,
        birthdate: certificationItem.birthdate,
        birthplace: certificationItem.birthplace,
        birthPostalCode: certificationItem.birthPostalCode,
        birthINSEECode: certificationItem.birthINSEECode,
        birthCountry: certificationItem.birthCountry,
        verificationCode: certificationItem.verificationCode,
        certificationCenter: certificationItem.certificationCenter,
        startedAt: certificationItem.startedAt,
        framework: certificationItem.framework,
      });
      const validationError = pendingCertificationResult.validate();
      if (validationError) {
        errors[certificationItem.certificationCourseId] = validationError;
        continue;
      }
      pendingCertificationResults.push(pendingCertificationResult);
      userCertificationResults.push(
        new UserCertificationResult({
          certificationCourseId: certificationItem.certificationCourseId,
          sessionId: certificationItem.sessionId,
          organizationLearnerId: learnerItem?.organizationLearnerId ?? null,
          userId: certificationItem.userId,
          certificationResultId: id,
        }),
      );
    }

    return { pendingCertificationResults, userCertificationResults, errors };
  }
}
