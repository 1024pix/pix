const INSEE_CODE_FOREIGN_COUNTRY = '99';
const INSEE_CODES_FRENCH_OUTERMOST_REGION = ['97', '98'];

type Props = {
  firstName: string;
  lastName: string;
  resultRecipientEmail: string | null;
  birthdate: string;
  birthplace: string | null;
  birthPostalCode: string | null;
  birthINSEECode: string | null;
  birthCountry: string | null;
  sex: string | null;
  startedAt: Date;
};

export class CleaCertifiedCandidate {
  readonly firstName: string;
  readonly lastName: string;
  readonly resultRecipientEmail: string | null;
  readonly birthdate: string;
  readonly birthplace: string | null;
  readonly birthPostalCode: string | null;
  readonly birthINSEECode: string | null;
  readonly birthCountry: string | null;
  readonly sex: string | null;
  readonly startedAt: Date;

  constructor(props: Props) {
    this.firstName = props.firstName;
    this.lastName = props.lastName;
    this.resultRecipientEmail = props.resultRecipientEmail;
    this.birthdate = props.birthdate;
    this.birthplace = props.birthplace;
    this.birthPostalCode = props.birthPostalCode;
    this.birthINSEECode = props.birthINSEECode;
    this.birthCountry = props.birthCountry;
    this.sex = props.sex;
    this.startedAt = props.startedAt;
  }

  get isBornInAForeignCountry(): boolean {
    return this.birthINSEECode?.startsWith(INSEE_CODE_FOREIGN_COUNTRY) ?? false;
  }

  get geographicAreaOfBirthCode(): string | null {
    if (this.isBornInAForeignCountry) {
      const index = (this.birthINSEECode as string).charAt(2);
      return `${index}00`;
    }
    return null;
  }

  get isBornInFrenchOutermostRegion(): boolean {
    return [this.birthPostalCode, this.birthINSEECode].some((birthCode) =>
      INSEE_CODES_FRENCH_OUTERMOST_REGION.some((outermostRegionCode) => birthCode?.startsWith(outermostRegionCode)),
    );
  }
}
