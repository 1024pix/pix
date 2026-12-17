import type { Competence } from '../models/Competence.ts';
import { status as CertificateStatus } from './CertificateStatus.js';
import type { CertificationResult } from './CertificationResult.ts';

type CompetenceResult = {
  competenceId: string;
  level: number;
};

export type CertificateProps = {
  id: number;
  firstName: string | null;
  middleName: string | null;
  thirdName: string | null;
  lastName: string | null;
  birthdate: string | null;
  nationalStudentId: string | null;
  status: string;
  pixScore: number | null;
  verificationCode: string;
  date: Date;
  deliveredAt: Date | null;
  certificationCenter: string;
  competenceResults: CompetenceResult[];
};

export class Certificate {
  readonly id: number;
  readonly firstName: string | null;
  readonly middleName: string | null;
  readonly thirdName: string | null;
  readonly lastName: string | null;
  readonly birthdate: string | null;
  readonly nationalStudentId: string | null;
  readonly status: string;
  readonly pixScore: number | null;
  readonly verificationCode: string;
  readonly date: Date;
  readonly deliveredAt: Date | null;
  readonly certificationCenter: string;
  readonly competenceResults: CompetenceResult[];

  constructor(props: CertificateProps) {
    this.id = props.id;
    this.firstName = props.firstName;
    this.middleName = props.middleName;
    this.thirdName = props.thirdName;
    this.lastName = props.lastName;
    this.birthdate = props.birthdate;
    this.nationalStudentId = props.nationalStudentId;
    this.status = props.status;
    this.pixScore = props.pixScore;
    this.verificationCode = props.verificationCode;
    this.date = props.date;
    this.deliveredAt = props.deliveredAt;
    this.certificationCenter = props.certificationCenter;
    this.competenceResults = props.competenceResults;
  }

  static from({
    certificationResult,
    competences,
  }: {
    certificationResult: CertificationResult;
    competences: Competence[];
  }) {
    const isValidated = certificationResult.status === CertificateStatus.VALIDATED;

    return new Certificate({
      id: certificationResult.certificationCourseId,
      firstName: certificationResult.firstName,
      middleName: certificationResult.middleName,
      thirdName: certificationResult.thirdName,
      lastName: certificationResult.lastName,
      birthdate: certificationResult.birthdate,
      nationalStudentId: certificationResult.nationalStudentId,
      status: certificationResult.status,
      pixScore: isValidated ? certificationResult.pixScore : 0,
      verificationCode: certificationResult.verificationCode,
      date: certificationResult.startedAt,
      deliveredAt: certificationResult.deliveredAt,
      certificationCenter: certificationResult.certificationCenter,
      competenceResults: isValidated ? toCompetenceResults(certificationResult, competences) : [],
    });
  }
}

function toCompetenceResults(certificationResult: CertificationResult, competences: Competence[]) {
  const codeById = new Map(competences.map((competence) => [competence.id, competence.code]));

  return certificationResult.competenceLevels
    .flatMap(({ competenceId, level }) => {
      const code = codeById.get(competenceId);
      return code === undefined ? [] : [{ competenceId: code, level }];
    })
    .toSorted((a, b) => a.competenceId.localeCompare(b.competenceId));
}
