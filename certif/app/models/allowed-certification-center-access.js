import Model, { attr } from '@warp-drive/legacy/model';

const CERTIFICATION_CENTER_TYPES = {
  SCO: 'SCO',
};

export default class AllowedCertificationCenterAccess extends Model {
  @attr() name;
  @attr() externalId;
  @attr() type;
  @attr() isRelatedToManagingStudentsOrganization;
  @attr() isAccessBlockedCollege;
  @attr() isAccessBlockedLycee;
  @attr() isAccessBlockedAEFE;
  @attr() isAccessBlockedAgri;
  @attr() habilitations;
  @attr('date') pixCertifScoBlockedAccessDateLycee;
  @attr('date') pixCertifScoBlockedAccessDateCollege;

  get isSco() {
    return this.type === CERTIFICATION_CENTER_TYPES.SCO;
  }

  get isScoManagingStudents() {
    return this.type === CERTIFICATION_CENTER_TYPES.SCO && this.isRelatedToManagingStudentsOrganization;
  }

  get isAccessRestricted() {
    return (
      this.isAccessBlockedCollege || this.isAccessBlockedLycee || this.isAccessBlockedAEFE || this.isAccessBlockedAgri
    );
  }

  get hasBillingMode() {
    return !this.isSco;
  }
}
