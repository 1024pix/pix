import type { UUID } from 'node:crypto';

import type { Framework } from '../../../shared/domain/types.ts';
import { PENDING_CERTIFICATION_RESULT_STATUS } from '../constants.ts';
import type { AccessModality } from '../types.ts';
import { PendingCertificationResultSchema } from './validators/PendingCertificationResult.ts';

type PendingCertificationResultProps = {
  id: UUID;
  algorithmEngineVersion: number;
  firstName: string | null;
  middleName: string | null;
  thirdName: string | null;
  lastName: string | null;
  externalId: string | null;
  nationalStudentId: string | null;
  birthdate: string | null;
  birthplace: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
  birthCountry: string | null;
  sex: string | null;
  verificationCode: string;
  certificationCenter: string;
  startedAt: Date;
  framework: Framework;
  accessModality: AccessModality | null;
};

export class PendingCertificationResult {
  readonly id: UUID;
  readonly algorithmEngineVersion: number;
  readonly firstName: string | null;
  readonly middleName: string | null;
  readonly thirdName: string | null;
  readonly lastName: string | null;
  readonly externalId: string | null;
  readonly nationalStudentId: string | null;
  readonly birthdate: string | null;
  readonly birthplace: string | null;
  readonly birthPostalCode: string | null;
  readonly birthINSEECode: string | null;
  readonly birthCountry: string | null;
  readonly sex: string | null;
  readonly verificationCode: string;
  readonly certificationCenter: string;
  readonly startedAt: Date;
  readonly status = PENDING_CERTIFICATION_RESULT_STATUS;
  readonly framework: Framework;
  readonly accessModality: AccessModality | null;

  constructor(props: PendingCertificationResultProps) {
    this.id = props.id;
    this.algorithmEngineVersion = props.algorithmEngineVersion;
    this.firstName = props.firstName;
    this.middleName = props.middleName;
    this.thirdName = props.thirdName;
    this.lastName = props.lastName;
    this.externalId = props.externalId;
    this.nationalStudentId = props.nationalStudentId;
    this.birthdate = props.birthdate;
    this.birthplace = props.birthplace;
    this.birthPostalCode = props.birthPostalCode;
    this.birthINSEECode = props.birthINSEECode;
    this.birthCountry = props.birthCountry;
    this.sex = props.sex;
    this.verificationCode = props.verificationCode;
    this.certificationCenter = props.certificationCenter;
    this.startedAt = props.startedAt;
    this.framework = props.framework;
    this.accessModality = props.accessModality;
  }

  validate(): string[] | null {
    const { success, error } = PendingCertificationResultSchema.safeParse(this);
    if (success) return null;
    return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
  }
}
