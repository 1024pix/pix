import { service } from '@ember/service';
import Model, { attr, belongsTo, hasMany } from '@warp-drive/legacy/model';
import pick from 'lodash/pick';

export default class Organization extends Model {
  @service intl;

  @attr('nullable-string') name;
  @attr('nullable-string') type;
  @attr('nullable-string') logoUrl;
  @attr('nullable-string') externalId;
  @attr('nullable-string') provinceCode;
  @attr('nullable-string') email;
  @attr() createdBy;
  @attr('date') createdAt;
  @attr('nullable-string') documentationUrl;
  @attr('nullable-string') archivistFullName;
  @attr('date') archivedAt;
  @attr('nullable-string') creatorFullName;
  @attr() identityProviderForCampaigns;
  @attr() dataProtectionOfficerFirstName;
  @attr() dataProtectionOfficerLastName;
  @attr() dataProtectionOfficerEmail;
  @attr() features;
  @attr('nullable-string') code;
  @attr() parentOrganizationId;
  @attr('nullable-string') parentOrganizationName;
  @attr() administrationTeamId;
  @attr('string') administrationTeamName;
  @attr('number') countryCode;
  @attr('string') countryName;
  @attr() organizationLearnerTypeId;
  @attr('string') organizationLearnerTypeName;
  @attr('string') categoryId;
  @attr('string') categoryLabel;

  @hasMany('organization-membership', { async: true, inverse: 'organization' }) organizationMemberships;
  @hasMany('target-profile-summary', { async: true, inverse: null }) targetProfileSummaries;
  @hasMany('tag', { async: true, inverse: null }) tags;
  @hasMany('organization', { async: true, inverse: null }) children;
  @hasMany('organization-invitation', { async: true, inverse: null }) organizationInvitations;
  @hasMany('campaign', { async: true, inverse: null }) campaigns;

  @belongsTo('network', { async: true, inverse: null }) network;

  static get featureList() {
    // changing order here changes order in features layout
    return {
      CREDITS_MANAGEMENT: { category: 'invoicing' },
      PLACES_MANAGEMENT: { category: 'invoicing' },
      IS_MANAGING_STUDENTS: { category: 'learnerManagement' },
      LEARNER_IMPORT: { category: 'learnerManagement' },
      COMPUTE_ORGANIZATION_LEARNER_CERTIFICABILITY: { category: 'learnerManagement' },
      MULTIPLE_SENDING_ASSESSMENT: { category: 'campaignManagement' },
      SHOW_NPS: { category: 'campaignManagement' },
      CAMPAIGN_WITHOUT_USER_PROFILE: { category: 'campaignManagement' },
      SHOW_SKILLS: { category: 'campaignManagement' },
      ATTESTATIONS_MANAGEMENT: { category: 'campaignManagement' },
      COVER_RATE: { category: 'campaignManagement' },
    };
  }

  static get editableFeatureList() {
    return pick(
      Organization.featureList,
      'MULTIPLE_SENDING_ASSESSMENT',
      'IS_MANAGING_STUDENTS',
      'CAMPAIGN_WITHOUT_USER_PROFILE',
      'SHOW_SKILLS',
      'PLACES_MANAGEMENT',
      'LEARNER_IMPORT',
      'COVER_RATE',
      'ATTESTATIONS_MANAGEMENT',
      'CREDITS_MANAGEMENT',
    );
  }

  get isOrganizationSCO() {
    return this.type === 'SCO';
  }

  get isOrganizationSUP() {
    return this.type === 'SUP';
  }

  async hasMember(userId) {
    const memberships = await this.organizationMemberships;
    return memberships.some((membership) => membership.user?.id === userId);
  }

  get archivedFormattedDate() {
    return this.intl.formatDate(this.archivedAt);
  }

  get createdAtFormattedDate() {
    return this.intl.formatDate(this.createdAt);
  }

  get isArchived() {
    return !!this.archivedAt;
  }

  get isPlacesManagementEnabled() {
    return this.features.PLACES_MANAGEMENT.active;
  }

  get isCreditsManagementEnabled() {
    return Boolean(this.features.CREDITS_MANAGEMENT?.active);
  }

  get dataProtectionOfficerFullName() {
    const fullName = [];

    if (this.dataProtectionOfficerFirstName) fullName.push(this.dataProtectionOfficerFirstName);
    if (this.dataProtectionOfficerLastName) fullName.push(this.dataProtectionOfficerLastName);

    return fullName.join(' ');
  }
}
