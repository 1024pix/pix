export class ResultRecipient {
  readonly email: string;

  constructor({ email }: { email: string }) {
    this.email = email;
  }
}
