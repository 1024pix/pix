import { z } from 'zod';

import { EntityValidationError } from '../../../../shared/domain/errors.js';

const FIRST_NAME_ERROR = "Candidate's first name must not be blank or empty";
const LAST_NAME_ERROR = "Candidate's last name must not be blank or empty";
const BIRTHDATE_ERROR = "Candidate's birthdate must be a valid date";
const SEX_ERROR = "Candidate's sex must be M or F";

const CandidateIdentitySchema = z.object({
  certificationCourseId: z.number(),
  firstName: z.string({ error: FIRST_NAME_ERROR }).min(1, { error: FIRST_NAME_ERROR }),
  lastName: z.string({ error: LAST_NAME_ERROR }).min(1, { error: LAST_NAME_ERROR }),
  birthdate: z.iso
    .date({ error: BIRTHDATE_ERROR, abort: true })
    .refine((birthdate) => birthdate > '1900-01-01', { error: BIRTHDATE_ERROR }),
  // old certifications have no sex
  sex: z.union([z.enum(['M', 'F']), z.literal('')], { error: SEX_ERROR }).nullish(),
  birthplace: z.string().nullable(),
  birthCountry: z.string().nullable(),
  birthPostalCode: z.string().nullable(),
  birthINSEECode: z.string().nullable(),
});

type OptionalString = string | null | undefined;

export type CandidateIdentityProps = {
  certificationCourseId: number;
  firstName: OptionalString;
  lastName: OptionalString;
  birthdate: OptionalString;
  sex: OptionalString;
  birthplace: string | null;
  birthCountry: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
};

export type IdentityCorrection = {
  firstName: OptionalString;
  lastName: OptionalString;
  birthdate: OptionalString;
  sex: OptionalString;
  birthCountry: string | null;
  birthCity: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
};

export class CandidateIdentity {
  readonly certificationCourseId: number;
  firstName: OptionalString;
  lastName: OptionalString;
  birthdate: OptionalString;
  sex: OptionalString;
  birthplace: string | null;
  birthCountry: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;

  constructor(props: CandidateIdentityProps) {
    this.certificationCourseId = props.certificationCourseId;
    this.firstName = props.firstName;
    this.lastName = props.lastName;
    this.birthdate = props.birthdate;
    this.sex = props.sex;
    this.birthplace = props.birthplace;
    this.birthCountry = props.birthCountry;
    this.birthPostalCode = props.birthPostalCode;
    this.birthINSEECode = props.birthINSEECode;
  }

  correct({
    firstName,
    lastName,
    birthdate,
    sex,
    birthCountry,
    birthCity,
    birthPostalCode,
    birthINSEECode,
  }: IdentityCorrection): void {
    this.firstName = sanitize(firstName);
    this.lastName = sanitize(lastName);
    this.birthdate = birthdate;
    this.sex = sanitize(sex);
    this.birthCountry = birthCountry;
    this.birthplace = birthCity;
    this.birthPostalCode = birthPostalCode;
    this.birthINSEECode = birthINSEECode;
    this.validate();
  }

  private validate(): void {
    const result = CandidateIdentitySchema.safeParse({
      certificationCourseId: this.certificationCourseId,
      firstName: this.firstName,
      lastName: this.lastName,
      birthdate: this.birthdate,
      sex: this.sex,
      birthplace: this.birthplace,
      birthCountry: this.birthCountry,
      birthPostalCode: this.birthPostalCode,
      birthINSEECode: this.birthINSEECode,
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

function sanitize(value: OptionalString): string | undefined {
  return value?.trim().replace(/ +/g, ' ');
}
