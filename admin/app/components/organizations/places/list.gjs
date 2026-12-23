import { PixButton, PixTable, PixTableColumn, PixTag } from '@1024pix/nebulix-ember';
import { fn } from '@ember/helper';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import formatDate from 'ember-intl/helpers/format-date';
import { eq } from 'ember-truth-helpers';

export default class List extends Component {
  @service accessControl;

  <template>
    <PixTable @variant="admin" @caption={{t "components.organizations.places.table.caption"}} @data={{@places}}>
      <:columns as |place context|>
        <PixTableColumn @context={{context}}>
          <:header>
            {{t "components.organizations.places.table.headers.count"}}
          </:header>
          <:cell>
            {{place.count}}
          </:cell>
        </PixTableColumn>
        <PixTableColumn @context={{context}}>
          <:header>
            {{t "components.organizations.places.table.headers.category"}}
          </:header>
          <:cell>
            {{place.categoryLabel}}
          </:cell>
        </PixTableColumn>
        <PixTableColumn @context={{context}}>
          <:header>
            {{t "components.organizations.places.table.headers.activation-date"}}
          </:header>
          <:cell>
            {{t "components.organizations.places.table.activation-period.from"}}
            {{formatDate place.activationDate}}
            {{#if place.hasExpirationDate}}
              <br />
              {{t "components.organizations.places.table.activation-period.to"}}
              {{formatDate place.expirationDate}}
            {{/if}}
          </:cell>
        </PixTableColumn>
        <PixTableColumn @context={{context}}>
          <:header>
            {{t "components.organizations.places.table.headers.status"}}
          </:header>
          <:cell>
            <PixTag @color={{if (eq place.status "ACTIVE") "blue" "grey"}}>{{t place.statusTranslationKey}}</PixTag>
          </:cell>
        </PixTableColumn>
        <PixTableColumn @context={{context}}>
          <:header>
            {{t "components.organizations.places.table.headers.reference"}}
          </:header>
          <:cell>
            {{place.reference}}
          </:cell>
        </PixTableColumn>
        <PixTableColumn @context={{context}}>
          <:header>
            {{t "components.organizations.places.table.headers.creator-full-name"}}
          </:header>
          <:cell>
            {{place.creatorFullName}}
          </:cell>
        </PixTableColumn>
        {{#unless @hideActionsColumn}}
          {{#if this.accessControl.hasAccessToOrganizationPlacesActionsScope}}
            <PixTableColumn @context={{context}}>
              <:header>
                {{t "components.organizations.places.table.headers.actions"}}
              </:header>
              <:cell>
                {{#if @onDelete}}
                  <PixButton @size="small" @variant="error" @triggerAction={{fn @onDelete place}} @iconBefore="delete">
                    {{t "common.actions.delete"}}
                  </PixButton>
                {{/if}}
              </:cell>
            </PixTableColumn>
          {{/if}}
        {{/unless}}
      </:columns>
    </PixTable>
  </template>
}
