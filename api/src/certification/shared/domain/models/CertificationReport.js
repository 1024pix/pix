import Joi from 'joi';

import { InvalidCertificationReportForFinalization } from '../errors.js';

const NO_EXAMINER_COMMENT = null;

const certificationReportSchemaForFinalization = Joi.object({
  id: Joi.string().optional(),
  firstName: Joi.string().optional(),
  lastName: Joi.string().optional(),
  certificationCourseId: Joi.number().required(),
  examinerComment: Joi.string().max(500).allow(null).optional(),
  certificationIssueReports: Joi.array().required(),
  isCompleted: Joi.boolean().required(),
  abortReason: Joi.string().allow(null),
});

class CertificationReport {
  constructor({
    firstName,
    lastName,
    examinerComment,
    certificationIssueReports = [],
    certificationCourseId,
    isCompleted,
    abortReason,
  } = {}) {
    this.id = CertificationReport.idFromCertificationCourseId(certificationCourseId);
    this.firstName = firstName;
    this.lastName = lastName;
    this.certificationIssueReports = certificationIssueReports;
    this.certificationCourseId = certificationCourseId;
    this.isCompleted = isCompleted;
    this.examinerComment = examinerComment;
    if (!this.examinerComment?.trim()) {
      this.examinerComment = NO_EXAMINER_COMMENT;
    }
    this.abortReason = abortReason;
  }

  validateForFinalization() {
    const { error } = certificationReportSchemaForFinalization.validate(this);

    if (error) {
      throw new InvalidCertificationReportForFinalization(error);
    }

    if (!this.isCompleted && !this.abortReason) {
      throw new InvalidCertificationReportForFinalization(
        'Abort reason is required if certificationReport is not completed',
      );
    }
  }

  static idFromCertificationCourseId(certificationCourseId) {
    return `CertificationReport-${certificationCourseId}`;
  }
}

CertificationReport.NO_EXAMINER_COMMENT = NO_EXAMINER_COMMENT;

export { CertificationReport };
