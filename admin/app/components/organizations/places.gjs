import { PixBannerAlert, PixButtonLink } from '@1024pix/nebulix-ember';
import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';

import DeleteModal from './places/delete-modal';
import List from './places/list';
import Statistics from './places/statistics';

export default class Places extends Component {
  @service accessControl;
  @service intl;

  @tracked displayDeletePlacesLotModal = false;
  @tracked organizationPlacesLotToDelete = null;

  @action
  async toggleDisplayDeletePlacesLotModal(placeLot) {
    this.displayDeletePlacesLotModal = !this.displayDeletePlacesLotModal;

    if (this.displayDeletePlacesLotModal) {
      this.organizationPlacesLotToDelete = placeLot;
    } else {
      this.organizationPlacesLotToDelete = null;
    }
  }

  get maxExpirationDate() {
    let latestDate = null;

    for (const place of this.args.places) {
      if (place.expirationDate && (!latestDate || place.expirationDate > latestDate)) {
        latestDate = place.expirationDate;
      }
    }

    return this.intl.formatDate(latestDate);
  }

  <template>
    <section class="page-section">
      <PixBannerAlert @type="information" class="organization-places__banner-alert">
        <span class="organization-places__banner-alert-title">
          {{t "components.organizations.places.information-banner.title"}}</span>
        <span class="organization-places__banner-alert__content">
          {{~t
            "components.organizations.places.information-banner.content"
            maxExpirationDate=this.maxExpirationDate
          }}</span>

      </PixBannerAlert>
      <h2 class="page-section__title page-section__title--sub">Places</h2>

      <Statistics @statistics={{@placesStatistics}} />
      <div class="places__resume">
        {{#if this.accessControl.hasAccessToOrganizationPlacesActionsScope}}
          <PixButtonLink
            class="places__button"
            @variant="primary"
            @route="authenticated.organizations.get.places.new"
            @model={{@model}}
            @iconBefore="add"
          >
            Ajouter des places
          </PixButtonLink>
        {{/if}}
      </div>

      <h3 class="page-section__title page-section__title--sub">Historique des lots</h3>

      {{#if @places}}
        <List @places={{@places}} @onDelete={{this.toggleDisplayDeletePlacesLotModal}} />
      {{/if}}

      {{#unless @places}}
        <div class="table__empty">Aucun lot de places saisi</div>
      {{/unless}}

      <DeleteModal
        @organizationId={{@organizationId}}
        @organizationPlacesLot={{this.organizationPlacesLotToDelete}}
        @show={{this.displayDeletePlacesLotModal}}
        @toggle={{this.toggleDisplayDeletePlacesLotModal}}
        @refreshModel={{@refreshModel}}
      />
    </section>
  </template>
}
