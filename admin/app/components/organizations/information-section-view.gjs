import { PixButton } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import {
  CardDescriptionList,
  CardDescriptionListItem,
} from 'pix-admin/components/ui/cards-layout/card-description-list';
import { CardsLayout, CardsLayoutItem } from 'pix-admin/components/ui/cards-layout/cards-layout';

export default class OrganizationInformationSection extends Component {
  @service accessControl;

  <template>
    <div class="organization__data">
      <OrganizationDescription @organization={{@organization}} />

      {{#if this.accessControl.hasAccessToOrganizationActionsScope}}
        <div class="form-actions organization-information__actions">
          <PixButton @variant="secondary" @size="small" @triggerAction={{@toggleEditMode}}>
            {{t "common.actions.edit"}}
          </PixButton>
          {{#unless @organization.isArchived}}
            <PixButton @variant="error" @size="small" @triggerAction={{@toggleArchivingConfirmationModal}}>
              {{t "components.organizations.information-section-view.archive-organization.action"}}
            </PixButton>
          {{/unless}}
        </div>
      {{/if}}
    </div>
  </template>
}

class OrganizationDescription extends Component {
  @service oidcIdentityProviders;
  @service intl;

  get identityProviderName() {
    const identityProviderForCampaigns = this.args.organization.identityProviderForCampaigns;
    if (identityProviderForCampaigns === 'GAR') {
      return 'GAR';
    }

    const identityProvider = this.oidcIdentityProviders.list.find(
      (identityProvider) => identityProvider.code === identityProviderForCampaigns,
    );
    return identityProvider?.organizationName ?? this.intl.t('common.words.none');
  }

  get dpoSectionTitle() {
    return `${this.intl.t('components.organizations.creation.dpo.definition')} (${this.intl.t('components.organizations.creation.dpo.acronym')})`;
  }

  get country() {
    if (this.args.organization.countryCode && !this.args.organization.countryName) {
      return this.intl.t('components.organizations.information-section-view.country.not-found', {
        countryCode: this.args.organization.countryCode,
      });
    }

    return `${this.args.organization.countryName} (${this.args.organization.countryCode})`;
  }

  <template>
    <CardsLayout @columnCount={{2}}>
      <CardsLayoutItem @title={{t "common.cards.titles.general-information"}} @isFull={{true}}>
        <CardDescriptionList @columnCount={{2}}>
          <CardDescriptionListItem>
            <:label>
              {{t "components.organizations.information-section-view.type"}}
            </:label>
            <:value>
              {{@organization.type}}
            </:value>
          </CardDescriptionListItem>

          <CardDescriptionListItem>
            <:label>
              {{t "components.organizations.information-section-view.organization-learner-type"}}
            </:label>
            <:value>
              {{@organization.organizationLearnerTypeName}}
            </:value>
          </CardDescriptionListItem>

          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.created-by"}}</:label>
            <:value>{{@organization.creatorFullName}}
              ({{@organization.createdBy}})</:value>
          </CardDescriptionListItem>

          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.country.label"}}</:label>
            <:value>{{this.country}}</:value>
          </CardDescriptionListItem>

          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.created-at"}}</:label>
            <:value>{{@organization.createdAtFormattedDate}}</:value>
          </CardDescriptionListItem>

          {{#if @organization.provinceCode}}
            <CardDescriptionListItem>
              <:label>{{t "components.organizations.information-section-view.province-code"}}</:label>
              <:value>{{@organization.provinceCode}}</:value>
            </CardDescriptionListItem>
          {{/if}}

          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.administration-team"}}</:label>
            <:value>
              {{@organization.administrationTeamName}}
            </:value>
          </CardDescriptionListItem>

          {{#if @organization.externalId}}
            <CardDescriptionListItem>
              <:label>{{t "components.organizations.information-section-view.external-id"}}</:label>
              <:value>{{@organization.externalId}}</:value>
            </CardDescriptionListItem>
          {{/if}}

          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.category"}}</:label>
            <:value>{{@organization.categoryLabel}}</:value>
          </CardDescriptionListItem>
        </CardDescriptionList>
      </CardsLayoutItem>

      <CardsLayoutItem @title={{t "components.organizations.creation.configuration"}}>
        <CardDescriptionList>
          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.documentation-link"}}</:label>
            <:value>
              {{#if @organization.documentationUrl}}
                <a href="{{@organization.documentationUrl}}" target="_blank" rel="noopener noreferrer">
                  {{@organization.documentationUrl}}
                </a>
              {{else}}
                {{t "common.not-specified"}}
              {{/if}}</:value>
          </CardDescriptionListItem>

          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.sso"}}</:label>
            <:value>{{this.identityProviderName}}</:value>
          </CardDescriptionListItem>

          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.sco-activation-email"}}</:label>
            <:value>{{@organization.email}}</:value>
          </CardDescriptionListItem>

          {{#if @organization.code}}
            <CardDescriptionListItem>
              <:label>{{t "components.organizations.information-section-view.code"}}</:label>
              <:value>{{@organization.code}}</:value>
            </CardDescriptionListItem>
          {{/if}}</CardDescriptionList>
      </CardsLayoutItem>

      <CardsLayoutItem @title={{this.dpoSectionTitle}}>
        <CardDescriptionList>
          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.dpo-name"}}</:label>
            <:value>{{@organization.dataProtectionOfficerFullName}}</:value>
          </CardDescriptionListItem>

          <CardDescriptionListItem>
            <:label>{{t "components.organizations.information-section-view.dpo-email"}}</:label>
            <:value>{{@organization.dataProtectionOfficerEmail}}</:value>
          </CardDescriptionListItem>
        </CardDescriptionList>
      </CardsLayoutItem>

    </CardsLayout>
  </template>
}
