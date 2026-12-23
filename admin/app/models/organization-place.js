import Model, { attr } from '@warp-drive/legacy/model';

const statusesTranslationKeys = {
  ACTIVE: 'components.organizations.places.table.status.ACTIVE',
  EXPIRED: 'components.organizations.places.table.status.EXPIRED',
  PENDING: 'components.organizations.places.table.status.PENDING',
};

const categories = {
  FREE_RATE: 'Tarif gratuit',
  PUBLIC_RATE: 'Tarif public',
  REDUCE_RATE: 'Tarif réduit',
  SPECIAL_REDUCE_RATE: 'Tarif réduit spécial',
  FULL_RATE: 'Tarif plein',
};
export default class OrganizationPlace extends Model {
  @attr('string') count;
  @attr('string') reference;
  @attr('string') category;
  @attr('string') status;
  @attr('string') activationDate;
  @attr('string') expirationDate;
  @attr('date') createdAt;
  @attr('string') creatorFullName;

  get statusTranslationKey() {
    return statusesTranslationKeys[this.status];
  }

  get categoryLabel() {
    return categories[this.category];
  }

  get hasExpirationDate() {
    return Boolean(this.expirationDate);
  }
}
