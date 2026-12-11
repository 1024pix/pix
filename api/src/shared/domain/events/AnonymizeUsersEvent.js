export class AnonymizeUsersEvent {
  /**
   * @param {object} args
   * @param {number=} args.userId
   * @param {number[]=} args.userIds
   * @param {number} args.updatedByUserId
   */
  constructor({ userId, userIds = [userId], updatedByUserId }) {
    this.userIds = userIds;
    this.updatedByUserId = updatedByUserId;
  }

  static get eventName() {
    return 'anonymize-users.requested';
  }

  static get legacyEventName() {
    return 'anonymize-user.requested';
  }

  get eventName() {
    return AnonymizeUsersEvent.eventName;
  }

  /**
   * @deprecated
   */
  get userId() {
    return this.userIds[0];
  }

  get payload() {
    return {
      userIds: this.userIds,
      updatedByUserId: this.updatedByUserId,
    };
  }
}
