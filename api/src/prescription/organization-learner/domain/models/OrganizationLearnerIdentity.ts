type OrganizationLearnerIdentityArgs = {
  id: number;
  firstName: string;
  lastName: string;
  birthdate?: string | null;
  division?: string | null;
  username?: string | null;
  userId?: number | null;
};

export class OrganizationLearnerIdentity {
  id: number;
  firstName: string;
  lastName: string;
  birthdate?: string | null;
  division?: string | null;
  username?: string | null;
  userId?: number | null;

  constructor(args: OrganizationLearnerIdentityArgs) {
    this.id = args.id;
    this.firstName = args.firstName;
    this.lastName = args.lastName;
    this.birthdate = args.birthdate;
    this.division = args.division;
    this.username = args.username;
    this.userId = args.userId;
  }
}
