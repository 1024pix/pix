export type OrganizationLearnersDeletedEventProps = {
  organizationLearnerIds: number[];
};

export class OrganizationLearnersDeletedEvent {
  #organizationLearnerIds: number[];

  constructor({ organizationLearnerIds }: OrganizationLearnersDeletedEventProps) {
    this.#organizationLearnerIds = organizationLearnerIds;
  }

  static get eventName() {
    return 'organization-learners.deleted';
  }

  get eventName() {
    return OrganizationLearnersDeletedEvent.eventName;
  }

  get payload() {
    return {
      organizationLearnerIds: this.#organizationLearnerIds,
    };
  }
}
