import { PixButton, PixModal, PixTable, PixTableColumn, PixTag } from '@1024pix/nebulix-ember';
import { get } from '@ember/helper';
import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import formatDate from 'ember-intl/helpers/format-date';
import PlacesLotTable from 'pix-admin/components/organizations/places/list';

import LotCreationForm from './credits/lot-creation-form';
import Statistics from './credits/statistics';

export default class Credits extends Component {
  @service intl;
  @service pixToast;
  @service store;
  @service router;

  @tracked isLotCreationModalOpen = false;
  @tracked isLoading = false;

  @action
  openLotCreationModal() {
    this.isLotCreationModalOpen = true;
  }

  @action
  closeLotCreationModal() {
    this.isLotCreationModalOpen = false;
  }

  @action
  async createLot(attributes) {
    this.isLoading = true;
    const creditsLot = this.store.createRecord('credits-lot', attributes);

    try {
      await creditsLot.save({ adapterOptions: { organizationId: this.args.organization.id } });
      this.router.refresh(this.router.currentRouteName);
      this.pixToast.sendSuccessNotification({
        message: this.intl.t('components.organizations.credits.creation.notifications.success'),
      });
      this.closeLotCreationModal();
    } catch (responseError) {
      const error = responseError.errors?.[0];
      let message;

      switch (error?.code) {
        case 'CREDITS_LOT_STARTS_BEFORE_PLACES_CONTRACT_END':
          message = this.intl.t(
            'components.organizations.credits.creation.notifications.errors.CREDITS_LOT_STARTS_BEFORE_PLACES_CONTRACT_END',
            { placesContractEndDate: this.intl.formatDate(error.meta.placesContractEndDate) },
          );
          break;
        default:
          message = error?.detail ?? this.intl.t('components.organizations.credits.creation.notifications.error');
      }

      this.pixToast.sendErrorNotification({ message });
      creditsLot.unloadRecord();
    } finally {
      this.isLoading = false;
    }
  }

  status = {
    ACTIVE: {
      color: 'tertiary',
      translationKey: 'components.organizations.credits.table.status.ACTIVE',
    },
    PENDING: {
      color: 'neutral',
      translationKey: 'components.organizations.credits.table.status.PENDING',
    },
    EXPIRED: {
      color: 'error',
      translationKey: 'components.organizations.credits.table.status.EXPIRED',
    },
  };

  <template>
    <section class="page-section">
      <h2 class="page-section__title page-section__title--sub">
        {{t "pages.organization.credits.title"}}
      </h2>
      <Statistics @creditsStatistics={{@creditsStatistics}} />
      <PixButton @variant="primary" @iconBefore="add" @triggerAction={{this.openLotCreationModal}}>
        {{t "components.organizations.credits.creation.open-button"}}
      </PixButton>
    </section>

    <section class="page-section">
      <h2 class="page-section__title page-section__title--sub">{{t "components.organizations.credits.table.title"}}</h2>
      {{#if @creditsLots.length}}
        <PixTable
          @variant="admin"
          @data={{@creditsLots}}
          @caption={{t "components.organizations.credits.table.caption"}}
          class="table"
        >
          <:columns as |creditsLot context|>
            <PixTableColumn @context={{context}}>
              <:header>{{t "components.organizations.credits.table.headers.count"}}</:header>
              <:cell>
                {{creditsLot.count}}
              </:cell>
            </PixTableColumn>
            <PixTableColumn @context={{context}}>
              <:header>{{t "components.organizations.credits.table.headers.activationDate"}}</:header>
              <:cell>
                {{formatDate creditsLot.activationDate}}
              </:cell>
            </PixTableColumn>
            <PixTableColumn @context={{context}}>
              <:header>{{t "components.organizations.credits.table.headers.expirationDate"}}</:header>
              <:cell>
                {{formatDate creditsLot.expirationDate}}
              </:cell>
            </PixTableColumn>
            <PixTableColumn @context={{context}} @type="tag">
              <:header>{{t "components.organizations.credits.table.headers.status"}}</:header>
              <:cell>
                {{#let (get this.status creditsLot.status) as |lotStatus|}}
                  <PixTag @variant={{lotStatus.color}}>{{t lotStatus.translationKey}}
                  </PixTag>
                {{/let}}
              </:cell>
            </PixTableColumn>
            <PixTableColumn @context={{context}}>
              <:header>{{t "components.organizations.credits.table.headers.reference"}}</:header>
              <:cell>
                {{creditsLot.reference}}
              </:cell>
            </PixTableColumn>
            <PixTableColumn @context={{context}}>
              <:header>{{t "components.organizations.credits.table.headers.creatorFullName"}}</:header>
              <:cell>
                {{creditsLot.creatorFullName}}
              </:cell>
            </PixTableColumn>
          </:columns>
        </PixTable>
      {{else}}
        <p class="table__empty">{{t "components.organizations.credits.table.empty"}}</p>
      {{/if}}
    </section>

    {{#if @placesLots.length}}
      <section class="page-section">
        <h2 class="page-section__title page-section__title--sub">{{t
            "components.organizations.places.table.title"
          }}</h2>
        <PlacesLotTable @hideActionsColumn={{true}} @places={{@placesLots}} />
      </section>
    {{/if}}

    <PixModal
      @title={{t "components.organizations.credits.creation.modal-title"}}
      @onCloseButtonClick={{this.closeLotCreationModal}}
      @showModal={{this.isLotCreationModalOpen}}
    >
      <:content>
        <p class="credits-lot-form__subtitle">
          {{t "components.organizations.credits.creation.modal-subtitle"}}
        </p>
        {{#if this.isLotCreationModalOpen}}
          <LotCreationForm @onSubmit={{this.createLot}} @isLoading={{this.isLoading}} />
        {{/if}}
      </:content>
    </PixModal>
  </template>
}
