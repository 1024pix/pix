import { CertificationAssessment } from './CertificationAssessment.js';
import { type CertificationCourse } from './CertificationCourse.ts';

export type SessionProps = {
  id: number;
  finalizedAt: Date | null;
  examinerGlobalComment: string | null;
  hasIncident: boolean;
  hasJoiningIssue: boolean;
  certificationCenterName: string;
  date: string;
  time: string;
  certificationCourses: CertificationCourse[];
};

type CertificationReport = {
  certificationCourseId: number;
  abortReason: string | null;
};

export class Session {
  readonly id: SessionProps['id'];
  finalizedAt: SessionProps['finalizedAt'];
  examinerGlobalComment: SessionProps['examinerGlobalComment'];
  hasIncident: SessionProps['hasIncident'];
  hasJoiningIssue: SessionProps['hasJoiningIssue'];
  readonly certificationCenterName: SessionProps['certificationCenterName'];
  readonly date: SessionProps['date'];
  readonly time: SessionProps['time'];
  readonly certificationCourses: SessionProps['certificationCourses'];

  constructor({
    id,
    finalizedAt,
    examinerGlobalComment,
    hasIncident,
    hasJoiningIssue,
    certificationCenterName,
    date,
    time,
    certificationCourses,
  }: SessionProps) {
    this.id = id;
    this.finalizedAt = finalizedAt;
    this.examinerGlobalComment = examinerGlobalComment;
    this.hasIncident = hasIncident;
    this.hasJoiningIssue = hasJoiningIssue;
    this.certificationCenterName = certificationCenterName;
    this.date = date;
    this.time = time;
    this.certificationCourses = certificationCourses;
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
      const certificationReport = certificationReports.find(
        ({ certificationCourseId }) => certificationCourseId === certificationCourse.id,
      );
      if (!certificationReport) {
        continue;
      }
      certificationCourse.finalize({ certificationReport });
    }
  }
}
