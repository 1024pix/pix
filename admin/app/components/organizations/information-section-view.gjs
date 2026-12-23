import { PixButton } from '@1024pix/nebulix-ember';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { t } from 'ember-intl';
import CardsList from 'pix-admin/components/ui/cards-list/cards-list';
import { CardsListItem } from 'pix-admin/components/ui/cards-list/cards-list-item';
import { CardContent } from 'pix-admin/components/ui/cards-list/cards-list-item';
import { CardContentItem } from 'pix-admin/components/ui/cards-list/cards-list-item';

// import Card from '../card';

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
    //TODO: remove condition based on countryCode when it becomes not nullable at the end of Epix
    if (!this.args.organization.countryCode && !this.args.organization.countryName) {
      return this.intl.t('common.not-specified');
    }

    if (this.args.organization.countryCode && !this.args.organization.countryName) {
      return this.intl.t('components.organizations.information-section-view.country.not-found', {
        countryCode: this.args.organization.countryCode,
      });
    }

    return `${this.args.organization.countryName} (${this.args.organization.countryCode})`;
  }

  <template>
    <CardsList>
      <CardsListItem @title="Informations générales" @isFull={{true}}>
        <CardContent @columCount={{2}}>
          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.type"
              }}</dt>
            <dd class="organization-information-section__value">{{@organization.type}}</dd>
          </CardContentItem>

          <CardContentItem class="">
            <dt class="organization-information-section__label">
              {{t "components.organizations.information-section-view.organization-learner-type"}}
            </dt>
            <dd class="organization-information-section__value">{{@organization.organizationLearnerTypeName}}</dd>
          </CardContentItem>

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.created-by"
              }}</dt>
            <dd class="organization-information-section__value">{{@organization.creatorFullName}}
              ({{@organization.createdBy}})</dd>
          </CardContentItem>

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.country.label"
              }}</dt>
            <dd class="organization-information-section__value">{{this.country}}</dd>
          </CardContentItem>

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.created-at"
              }}</dt>
            <dd class="organization-information-section__value">{{@organization.createdAtFormattedDate}}</dd>
          </CardContentItem>

          {{#if @organization.provinceCode}}
            <CardContentItem class="">
              <dt class="organization-information-section__label">{{t
                  "components.organizations.information-section-view.province-code"
                }}</dt>
              <dd class="organization-information-section__value">{{@organization.provinceCode}}</dd>
            </CardContentItem>
          {{/if}}

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.administration-team"
              }}</dt>
            <dd class="organization-information-section__value">{{if
                @organization.administrationTeamName
                @organization.administrationTeamName
                (t "common.not-specified")
              }}</dd>
          </CardContentItem>

          {{#if @organization.externalId}}
            <CardContentItem class="">
              <dt class="organization-information-section__label">{{t
                  "components.organizations.information-section-view.external-id"
                }}</dt>
              <dd class="organization-information-section__value">{{@organization.externalId}}</dd>
            </CardContentItem>
          {{/if}}

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.category"
              }}</dt>
            <dd class="organization-information-section__value">{{if
                @organization.categoryLabel
                @organization.categoryLabel
                (t "common.not-specified")
              }}</dd>
          </CardContentItem>

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.category"
              }}</dt>
            <dd class="organization-information-section__value">{{if
                @organization.categoryLabel
                @organization.categoryLabel
                (t "common.not-specified")
              }}</dd>
          </CardContentItem>
        </CardContent>
      </CardsListItem>

      <CardsListItem @title="Paramétrage">
        <CardContent>
          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.documentation-link"
              }}</dt>
            <dd class="organization-information-section__value">
              {{#if @organization.documentationUrl}}
                <a href="{{@organization.documentationUrl}}" target="_blank" rel="noopener noreferrer">
                  {{@organization.documentationUrl}}
                </a>
              {{else}}
                {{t "common.not-specified"}}
              {{/if}}
            </dd>
          </CardContentItem>

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.sso"
              }}</dt>
            <dd class="organization-information-section__value">{{this.identityProviderName}}</dd>
          </CardContentItem>

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.sco-activation-email"
              }}</dt>
            <dd class="organization-information-section__value">{{@organization.email}}</dd>
          </CardContentItem>

          {{#if @organization.code}}
            <CardContentItem class="">
              <dt class="organization-information-section__label">{{t
                  "components.organizations.information-section-view.code"
                }}</dt>
              <dd class="organization-information-section__value">{{@organization.code}}</dd>
            </CardContentItem>
          {{/if}}</CardContent>
      </CardsListItem>

      <CardsListItem @title="Délégué à la protection des données (DPO)">
        <CardContent>
          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.dpo-name"
              }}</dt>
            <dd class="organization-information-section__value">{{@organization.dataProtectionOfficerFullName}}</dd>
          </CardContentItem>

          <CardContentItem class="">
            <dt class="organization-information-section__label">{{t
                "components.organizations.information-section-view.dpo-email"
              }}</dt>
            <dd class="organization-information-section__value">{{@organization.dataProtectionOfficerEmail}}</dd>
          </CardContentItem>
        </CardContent>
      </CardsListItem>

    </CardsList>
  </template>
}
