export type CertificationOfficerProps = {
  id: number;
  firstName: string | null;
  lastName: string | null;
};

export class CertificationOfficer {
  readonly id: number;
  readonly firstName: string | null;
  readonly lastName: string | null;

  constructor({ id, firstName, lastName }: CertificationOfficerProps) {
    this.id = id;
    this.firstName = firstName;
    this.lastName = lastName;
  }

  getFullName(): string {
    return `${this.firstName} ${this.lastName}`;
  }
}
