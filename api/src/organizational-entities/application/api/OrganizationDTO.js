export class OrganizationDTO {
  /**
   * @param {object} props
   * @param {number} props.id
   * @param {string} props.name
   * @param {string} props.type
   * @param {string | null} props.logoUrl
   * @param {boolean} props.isManagingStudents
   * @param {string | null} props.identityProviderForCampaigns
   */
  constructor({ id, name, type, logoUrl, isManagingStudents, identityProviderForCampaigns }) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.logoUrl = logoUrl;
    this.isManagingStudents = isManagingStudents;
    this.identityProvider = identityProviderForCampaigns;
  }
}
