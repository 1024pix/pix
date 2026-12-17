type CompetenceLevel = {
  competenceId: string;
  level: number;
};

export type CertificationResultProps = {
  certificationCourseId: number;
  firstName: string | null;
  middleName: string | null;
  thirdName: string | null;
  lastName: string | null;
  birthdate: string | null;
  nationalStudentId: string | null;
  status: string;
  pixScore: number | null;
  verificationCode: string;
  startedAt: Date;
  deliveredAt: Date | null;
  certificationCenter: string;
  competenceLevels: CompetenceLevel[];
};

export class CertificationResult {
  readonly certificationCourseId: number;
  readonly firstName: string | null;
  readonly middleName: string | null;
  readonly thirdName: string | null;
  readonly lastName: string | null;
  readonly birthdate: string | null;
  readonly nationalStudentId: string | null;
  readonly status: string;
  readonly pixScore: number | null;
  readonly verificationCode: string;
  readonly startedAt: Date;
  readonly deliveredAt: Date | null;
  readonly certificationCenter: string;
  readonly competenceLevels: CompetenceLevel[];

  constructor(props: CertificationResultProps) {
    this.certificationCourseId = props.certificationCourseId;
    this.firstName = props.firstName;
    this.middleName = props.middleName;
    this.thirdName = props.thirdName;
    this.lastName = props.lastName;
    this.birthdate = props.birthdate;
    this.nationalStudentId = props.nationalStudentId;
    this.status = props.status;
    this.pixScore = props.pixScore;
    this.verificationCode = props.verificationCode;
    this.startedAt = props.startedAt;
    this.deliveredAt = props.deliveredAt;
    this.certificationCenter = props.certificationCenter;
    this.competenceLevels = props.competenceLevels;
  }
}
