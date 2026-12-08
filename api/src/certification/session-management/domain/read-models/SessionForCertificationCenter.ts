import { SESSION_STATUSES, SessionStatus } from '../../../shared/domain/value-objects/SessionStatus.ts';

type DisplayedStatus =
  | typeof SESSION_STATUSES.CREATED
  | typeof SESSION_STATUSES.TO_FINALIZE
  | typeof SESSION_STATUSES.FINALIZED
  | typeof SESSION_STATUSES.PROCESSED;

export type SessionForCertificationCenterProps = {
  id: number;
  certificationCenterId: number;
  address: string;
  room: string;
  date: string;
  time: string;
  examiner: string;
  description: string | null;
  accessCode: string;
  invigilatorPassword: string;
  version: number;
  sessionStatus: SessionStatus;
  hasSomeCleaAcquired: boolean;
};

export class SessionForCertificationCenter {
  readonly id: number;
  readonly certificationCenterId: number;
  readonly address: string;
  readonly room: string;
  readonly date: string;
  readonly time: string;
  readonly examiner: string;
  readonly description: string | null;
  readonly accessCode: string;
  readonly invigilatorPassword: string;
  readonly version: number;
  readonly status: DisplayedStatus;
  readonly hasSomeCleaAcquired: boolean;

  constructor(props: SessionForCertificationCenterProps) {
    this.id = props.id;
    this.certificationCenterId = props.certificationCenterId;
    this.address = props.address;
    this.room = props.room;
    this.date = props.date;
    this.time = props.time;
    this.examiner = props.examiner;
    this.description = props.description;
    this.accessCode = props.accessCode;
    this.invigilatorPassword = props.invigilatorPassword;
    this.version = props.version;
    this.status = toDisplayedStatus(props.sessionStatus);
    this.hasSomeCleaAcquired = props.hasSomeCleaAcquired;
  }
}

function toDisplayedStatus(sessionStatus: SessionStatus): DisplayedStatus {
  if (sessionStatus.isAtMostStarted()) {
    return SESSION_STATUSES.CREATED;
  }
  if (sessionStatus.isToFinalize()) {
    return SESSION_STATUSES.TO_FINALIZE;
  }
  if (sessionStatus.isAtMostInProcess()) {
    return SESSION_STATUSES.FINALIZED;
  }
  return SESSION_STATUSES.PROCESSED;
}
