import type { SessionStatus } from '../../../shared/domain/value-objects/SessionStatus.ts';
import type { JurySessionCounters } from '../read-models/JurySessionCounters.ts';
import type { CertificationOfficer } from './CertificationOfficer.ts';

export type JurySessionProps = {
  id: number;
  certificationCenterName: string;
  certificationCenterType: string | null;
  certificationCenterId: number | null;
  certificationCenterExternalId: string | null;
  address: string;
  room: string;
  examiner: string;
  date: string;
  time: string;
  accessCode: string | null;
  description: string | null;
  examinerGlobalComment: string | null;
  createdAt: Date;
  finalizedAt: Date | null;
  resultsSentToPrescriberAt: Date | null;
  publishedAt: Date | null;
  assignedCertificationOfficer: CertificationOfficer | null;
  juryComment: string | null;
  juryCommentedAt: Date | null;
  juryCommentAuthor: CertificationOfficer | null;
  hasIncident: boolean;
  hasJoiningIssue: boolean;
  version: number;
  /** Only computed when a single session is read, not in the paginated list */
  counters?: JurySessionCounters;
  /** Only computed when a single session is read, not in the paginated list */
  hasValidatedCertification?: boolean;
  sessionStatus: SessionStatus;
};

export class JurySession {
  readonly id: number;
  readonly certificationCenterName: string;
  readonly certificationCenterType: string | null;
  readonly certificationCenterId: number | null;
  readonly certificationCenterExternalId: string | null;
  readonly address: string;
  readonly room: string;
  readonly examiner: string;
  readonly date: string;
  readonly time: string;
  readonly accessCode: string | null;
  readonly description: string | null;
  readonly examinerGlobalComment: string | null;
  readonly createdAt: Date;
  readonly finalizedAt: Date | null;
  readonly resultsSentToPrescriberAt: Date | null;
  readonly publishedAt: Date | null;
  readonly assignedCertificationOfficer: CertificationOfficer | null;
  readonly juryComment: string | null;
  readonly juryCommentedAt: Date | null;
  readonly juryCommentAuthor: CertificationOfficer | null;
  readonly hasIncident: boolean;
  readonly hasJoiningIssue: boolean;
  readonly version: number;
  readonly numberOfStartedCertifications: number | undefined;
  readonly numberOfScoringErrors: number | undefined;
  readonly totalNumberOfIssueReports: number | undefined;
  readonly numberOfImpactfullIssueReports: number | undefined;
  readonly status: SessionStatus['status'];
  readonly canDownloadPdfCertificates: boolean | undefined;

  constructor(props: JurySessionProps) {
    this.id = props.id;
    this.certificationCenterName = props.certificationCenterName;
    this.certificationCenterType = props.certificationCenterType;
    this.certificationCenterId = props.certificationCenterId;
    this.certificationCenterExternalId = props.certificationCenterExternalId;
    this.address = props.address;
    this.room = props.room;
    this.examiner = props.examiner;
    this.date = props.date;
    this.time = props.time;
    this.accessCode = props.accessCode;
    this.description = props.description;
    this.examinerGlobalComment = props.examinerGlobalComment;
    this.createdAt = props.createdAt;
    this.finalizedAt = props.finalizedAt;
    this.resultsSentToPrescriberAt = props.resultsSentToPrescriberAt;
    this.publishedAt = props.publishedAt;
    this.assignedCertificationOfficer = props.assignedCertificationOfficer;
    this.juryComment = props.juryComment;
    this.juryCommentedAt = props.juryCommentedAt;
    this.juryCommentAuthor = props.juryCommentAuthor;
    this.hasIncident = props.hasIncident;
    this.hasJoiningIssue = props.hasJoiningIssue;
    this.version = props.version;
    this.numberOfStartedCertifications = props.counters?.startedCertifications;
    this.numberOfScoringErrors = props.counters?.certificationsWithScoringError;
    this.totalNumberOfIssueReports = props.counters?.issueReports;
    this.numberOfImpactfullIssueReports = props.counters?.impactfullIssueReports;
    this.status = props.sessionStatus.status;
    this.canDownloadPdfCertificates = props.sessionStatus.isProcessed() && props.hasValidatedCertification;
  }
}
