import { z } from 'zod';

import { EntityValidationError } from '../../../../shared/domain/errors.js';
import { AlgorithmEngineVersion } from '../../../shared/domain/models/AlgorithmEngineVersion.js';
import { SessionStatus } from '../../../shared/domain/value-objects/SessionStatus.ts';
import { SessionAlreadyStartedError } from '../errors.js';
import { CertificationAssessment } from './CertificationAssessment.js';
import { type CertificationCourse } from './CertificationCourse.ts';

const SessionInformationSchema = z.object({
  address: z.string().min(1),
  room: z.string().min(1),
  date: z.iso.date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/),
  examiner: z.string().min(1),
  description: z.string().nullable(),
});

type SessionInformation = {
  address: string;
  room: string;
  date: string;
  time: string;
  examiner: string;
  description?: string | null;
};

export type SessionProps = {
  id: number | null;
  certificationCenterId: number;
  certificationCenterName: string | null;
  createdBy: number | null;
  address: string;
  room: string;
  date: string;
  time: string;
  examiner: string;
  description: string | null;
  accessCode: string;
  invigilatorPassword: string;
  version: number;
  finalizedAt: Date | null;
  publishedAt: Date | null;
  assignedCertificationOfficerId: number | null;
  firstCertificationStartedAt: Date | null;
  examinerGlobalComment: string | null;
  hasIncident: boolean;
  hasJoiningIssue: boolean;
  certificationCourses: CertificationCourse[];
};

type CertificationReport = {
  certificationCourseId: number;
  abortReason: string | null;
};

export class Session {
  readonly id: SessionProps['id'];
  readonly certificationCenterId: SessionProps['certificationCenterId'];
  readonly certificationCenterName: SessionProps['certificationCenterName'];
  readonly createdBy: SessionProps['createdBy'];
  address: SessionProps['address'];
  room: SessionProps['room'];
  date: SessionProps['date'];
  time: SessionProps['time'];
  examiner: SessionProps['examiner'];
  description: SessionProps['description'];
  readonly accessCode: SessionProps['accessCode'];
  readonly invigilatorPassword: SessionProps['invigilatorPassword'];
  readonly version: SessionProps['version'];
  finalizedAt: SessionProps['finalizedAt'];
  readonly publishedAt: SessionProps['publishedAt'];
  readonly assignedCertificationOfficerId: SessionProps['assignedCertificationOfficerId'];
  readonly firstCertificationStartedAt: SessionProps['firstCertificationStartedAt'];
  examinerGlobalComment: SessionProps['examinerGlobalComment'];
  hasIncident: SessionProps['hasIncident'];
  hasJoiningIssue: SessionProps['hasJoiningIssue'];
  readonly certificationCourses: SessionProps['certificationCourses'];

  constructor({
    id,
    certificationCenterId,
    certificationCenterName,
    createdBy,
    address,
    room,
    date,
    time,
    examiner,
    description,
    accessCode,
    invigilatorPassword,
    version,
    finalizedAt,
    publishedAt,
    assignedCertificationOfficerId,
    firstCertificationStartedAt,
    examinerGlobalComment,
    hasIncident,
    hasJoiningIssue,
    certificationCourses,
  }: SessionProps) {
    this.id = id;
    this.certificationCenterId = certificationCenterId;
    this.certificationCenterName = certificationCenterName;
    this.createdBy = createdBy;
    this.address = address;
    this.room = room;
    this.date = date;
    this.time = time;
    this.examiner = examiner;
    this.description = description;
    this.accessCode = accessCode;
    this.invigilatorPassword = invigilatorPassword;
    this.version = version;
    this.finalizedAt = finalizedAt;
    this.publishedAt = publishedAt;
    this.assignedCertificationOfficerId = assignedCertificationOfficerId;
    this.firstCertificationStartedAt = firstCertificationStartedAt;
    this.examinerGlobalComment = examinerGlobalComment;
    this.hasIncident = hasIncident;
    this.hasJoiningIssue = hasJoiningIssue;
    this.certificationCourses = certificationCourses;
  }

  static create({
    certificationCenterId,
    createdBy,
    address,
    room,
    date,
    time,
    examiner,
    description,
    accessCode,
    invigilatorPassword,
  }: SessionInformation & {
    certificationCenterId: number;
    createdBy: number;
    accessCode: string;
    invigilatorPassword: string;
  }): Session {
    const session = new Session({
      id: null,
      certificationCenterId,
      certificationCenterName: null,
      createdBy,
      address,
      room,
      date,
      time,
      examiner,
      description: description ?? null,
      accessCode,
      invigilatorPassword,
      version: AlgorithmEngineVersion.V3,
      finalizedAt: null,
      publishedAt: null,
      assignedCertificationOfficerId: null,
      firstCertificationStartedAt: null,
      examinerGlobalComment: null,
      hasIncident: false,
      hasJoiningIssue: false,
      certificationCourses: [],
    });
    session.validate();
    return session;
  }

  get status(): SessionStatus {
    return SessionStatus.build({
      finalizedAt: this.finalizedAt,
      publishedAt: this.publishedAt,
      assignedCertificationOfficerId: this.assignedCertificationOfficerId,
      firstCertificationStartedAt: this.firstCertificationStartedAt,
    });
  }

  get isFinalized(): boolean {
    return !!this.finalizedAt;
  }

  get hasExaminerGlobalComment(): boolean {
    return !!this.examinerGlobalComment;
  }

  get hasStarted(): boolean {
    return this.certificationCourses.length > 0;
  }

  get uncompletedCertificationCount(): number {
    const uncompletedAssessmentStates: string[] = CertificationAssessment.uncompletedAssessmentStates;
    return this.certificationCourses.filter((certificationCourse) =>
      uncompletedAssessmentStates.includes(certificationCourse.assessmentState),
    ).length;
  }

  update({ address, room, date, time, examiner, description }: SessionInformation): void {
    if (!this.status.isCreated()) {
      throw new SessionAlreadyStartedError();
    }
    this.address = address;
    this.room = room;
    this.date = date;
    this.time = time;
    this.examiner = examiner;
    this.description = description ?? null;
    this.validate();
  }

  finalize({
    examinerGlobalComment,
    hasIncident,
    hasJoiningIssue,
    certificationReports,
  }: {
    examinerGlobalComment: string | null;
    hasIncident: boolean;
    hasJoiningIssue: boolean;
    certificationReports: CertificationReport[];
  }): void {
    this.examinerGlobalComment = examinerGlobalComment;
    this.hasIncident = hasIncident;
    this.hasJoiningIssue = hasJoiningIssue;
    this.finalizedAt = new Date();
    for (const certificationCourse of this.certificationCourses) {
      if (certificationCourse.isV3) {
        certificationCourse.endDueToFinalization();
      }
      const certificationReport = certificationReports.find(
        ({ certificationCourseId }) => certificationCourseId === certificationCourse.id,
      );
      if (!certificationReport) {
        continue;
      }
      certificationCourse.finalize({ certificationReport });
    }
  }

  private validate(): void {
    const result = SessionInformationSchema.safeParse({
      address: this.address,
      room: this.room,
      date: this.date,
      time: this.time,
      examiner: this.examiner,
      description: this.description,
    });

    if (!result.success) {
      throw new EntityValidationError({
        invalidAttributes: result.error.issues.map((issue) => ({
          attribute: String(issue.path[0]),
          message: issue.message,
        })),
      });
    }
  }
}
