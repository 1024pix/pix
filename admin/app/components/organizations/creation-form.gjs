import { PixButton, PixInput, PixSelect } from '@1024pix/nebulix-ember';
import { concat, fn, hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import Joi from 'joi';
import { CardGrid, CardGridItem } from 'pix-admin/components/ui/cards-layout/card-grid';
import { CardsLayout, CardsLayoutItem } from 'pix-admin/components/ui/cards-layout/cards-layout';
import SelectSearchWrapper from 'pix-admin/components/ui/select-search-wrapper';
import { FormValidator } from 'pix-admin/utils/form-validator';

export default class OrganizationCreationForm extends Component {
  @service store;
  @service intl;
  @service pixToast;
  @service locale;

  @tracked form = {
    administrationTeamId: this.parentOrganizationAdministrationTeamId,
    type: this.parentOrganizationType,
    countryCode: this.parentOrganizationCountryCode,
    documentationUrl: this.parentOrganizationDocumentationUrl,
    categoryId: this.parentOrganizationCategoryId,
  };

  organizationTypes = [
    { value: 'PRO', label: 'Organisation professionnelle' },
    { value: 'SCO', label: 'Établissement scolaire' },
    { value: 'SUP', label: 'Établissement supérieur' },
    { value: 'SCO-1D', label: 'Établissement scolaire du premier degré' },
  ];

  validator = new FormValidator(ORGANIZATION_CREATION_FORM_VALIDATION_SCHEMA);

  get administrationTeamsOptions() {
    const options = this.args.administrationTeams.map((administrationTeam) => ({
      value: administrationTeam.id,
      label: administrationTeam.name,
    }));
    return options;
  }

  get countriesOptions() {
    const options = this.args.countries.map((country) => ({
      value: country.code,
      label: `${country.name} (${country.code})`,
    }));

    return options;
  }

  get organizationLearnerTypesOptions() {
    const options = this.args.organizationLearnerTypes.map((organizationLearnerType) => ({
      value: organizationLearnerType.id,
      label: organizationLearnerType.name,
    }));

    return options;
  }

  get categoriesOptions() {
    const options = this.args.structureCategories.map((structureCategory) => ({
      value: structureCategory.id,
      label: structureCategory.label,
    }));
    return options;
  }

  get submitButtonText() {
    return this.args.parentOrganization?.name
      ? 'components.organizations.creation.actions.add-child-organization'
      : 'common.actions.add';
  }

  get dpoSectionTitle() {
    return `${this.intl.t('components.organizations.creation.dpo.definition')} (${this.intl.t('components.organizations.creation.dpo.acronym')})`;
  }

  get parentOrganizationAdministrationTeamId() {
    return this.args.parentOrganization?.administrationTeamId
      ? `${this.args.parentOrganization.administrationTeamId}`
      : undefined;
  }

  get parentOrganizationCategoryId() {
    return this.args.parentOrganization?.categoryId ? `${this.args.parentOrganization.categoryId}` : undefined;
  }

  get parentOrganizationType() {
    return this.args.parentOrganization?.type ? `${this.args.parentOrganization.type}` : undefined;
  }

  get parentOrganizationCountryCode() {
    return this.args.parentOrganization?.countryCode ? `${this.args.parentOrganization.countryCode}` : undefined;
  }

  get parentOrganizationDocumentationUrl() {
    return this.args.parentOrganization?.documentationUrl
      ? `${this.args.parentOrganization.documentationUrl}`
      : undefined;
  }

  handleInputChange = (key, event) => {
    const { value } = event.target;
    this.validator.validateField(key, value);
    this.form = { ...this.form, [key]: value };
  };

  handleSelectChange = (key, value) => {
    this.validator.validateField(key, value);
    this.form = { ...this.form, [key]: value };
  };

  focusOnFirstFieldInError = () => {
    const fieldsInError = Object.keys(this.validator.errors);
    const firstHtmlElementInError = document.getElementById(fieldsInError[0]);
    firstHtmlElementInError.focus();
  };

  handleSubmit = (event) => {
    event.preventDefault();
    const isFormValid = this.validator.validate(this.form);
    if (!isFormValid) {
      this.pixToast.sendErrorNotification({
        message: this.intl.t('components.organizations.creation.error-messages.error-toast'),
      });
      this.focusOnFirstFieldInError();
      return;
    }
    this.args.onSubmit(this.form);
  };

  <template>
    <form {{on "submit" this.handleSubmit}}>
      <p class="admin-form__mandatory-text">
        {{t "common.forms.mandatory-fields" htmlSafe=true}}
      </p>
      <section class="organization-creation-form">
        <CardsLayout @columnCount={{1}}>
          <CardsLayoutItem @title={{t "common.cards.titles.general-information"}}>
            <CardGrid @columnCount={{2}}>
              {{#if @parentOrganization}}
                <CardGridItem @isFull={{true}}>
                  <h3 class="organization-creation-form__sub-title">
                    {{t
                      "components.organizations.creation.parent-organization-name"
                      parentOrganizationName=@parentOrganization.name
                    }}
                  </h3>
                </CardGridItem>
              {{/if}}

              <CardGridItem @isFull={{true}}>
                <PixInput
                  @id="name"
                  {{on "change" (fn this.handleInputChange "name")}}
                  @requiredLabel={{t "common.fields.required-field"}}
                  placeholder={{concat
                    (t "common.words.example-abbr")
                    " "
                    (t "components.organizations.creation.name.placeholder")
                  }}
                  required={{false}}
                  @validationStatus={{if this.validator.errors.name "error"}}
                  @errorMessage={{if this.validator.errors.name (t this.validator.errors.name)}}
                  @isFullWidth={{true}}
                >
                  <:label>{{t "components.organizations.creation.name.label"}}</:label>
                </PixInput>
              </CardGridItem>

              <PixSelect
                @id="type"
                @onChange={{fn this.handleSelectChange "type"}}
                @options={{this.organizationTypes}}
                @texts={{hash
                  placeholder=(t "components.organizations.creation.type.placeholder")
                  requiredLabel=(t "common.fields.required-field")
                }}
                @hideDefaultOption={{true}}
                @value={{this.form.type}}
                @errorMessage={{if this.validator.errors.type (t this.validator.errors.type)}}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.organizations.creation.type.label"}}</:label>
                <:default as |organizationType|>{{organizationType.label}}</:default>
              </PixSelect>

              <PixSelect
                @id="administrationTeamId"
                @onChange={{fn this.handleSelectChange "administrationTeamId"}}
                @options={{this.administrationTeamsOptions}}
                @texts={{hash
                  placeholder=(t "components.organizations.creation.administration-team.selector.placeholder")
                  requiredLabel=(t "common.fields.required-field")
                }}
                @hideDefaultOption={{true}}
                @value={{this.form.administrationTeamId}}
                @errorMessage={{if
                  this.validator.errors.administrationTeamId
                  (t this.validator.errors.administrationTeamId)
                }}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.organizations.creation.administration-team.selector.label"}}</:label>
              </PixSelect>

              <PixSelect
                @id="organizationLearnerTypeId"
                @onChange={{fn this.handleSelectChange "organizationLearnerTypeId"}}
                @options={{this.organizationLearnerTypesOptions}}
                @texts={{hash
                  placeholder=(t "components.organizations.creation.organization-learner-type.selector.placeholder")
                  requiredLabel=(t "common.fields.required-field")
                }}
                @hideDefaultOption={{true}}
                @value={{this.form.organizationLearnerTypeId}}
                @errorMessage={{if
                  this.validator.errors.organizationLearnerTypeId
                  (t this.validator.errors.organizationLearnerTypeId)
                }}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.organizations.creation.organization-learner-type.selector.label"}}</:label>
              </PixSelect>

              <CardGridItem @forceStart={{true}}>
                <PixSelect
                  @id="countryCode"
                  @onChange={{fn this.handleSelectChange "countryCode"}}
                  @options={{this.countriesOptions}}
                  @texts={{hash
                    placeholder=(t "components.organizations.creation.country.selector.placeholder")
                    requiredLabel=(t "common.fields.required-field")
                    selectSearchLabel="Rechercher"
                    searchPlaceholder="Guinée"
                  }}
                  @hideDefaultOption={{true}}
                  @value={{this.form.countryCode}}
                  @isSearchable={{true}}
                  @errorMessage={{if this.validator.errors.countryCode (t this.validator.errors.countryCode)}}
                  @isFullWidth={{true}}
                >
                  <:label>{{t "components.organizations.creation.country.selector.label"}}</:label>
                </PixSelect>
              </CardGridItem>

              <PixInput
                @id="provinceCode"
                {{on "change" (fn this.handleInputChange "provinceCode")}}
                placeholder={{concat (t "common.words.example-abbr") " 078"}}
              >
                <:label>{{t "components.organizations.creation.province-code"}}</:label>
              </PixInput>

              <CardGridItem @isFull={{true}}>
                <PixInput
                  @id="externalId"
                  {{on "change" (fn this.handleInputChange "externalId")}}
                  placeholder={{t "components.organizations.creation.external-id.placeholder"}}
                  @isFullWidth={{true}}
                >
                  <:label>{{t "components.organizations.creation.external-id.label"}}</:label>
                </PixInput>
              </CardGridItem>

              <CardGridItem @isFull={{true}}>
                <SelectSearchWrapper
                  @id="categoryId"
                  required
                  @aria-required={{true}}
                  @texts={{hash
                    placeholder=(t "components.organizations.creation.category.selector.placeholder")
                    selectSearchLabel=(t "components.organizations.creation.category.selector.search-label")
                    searchPlaceholder=(t "components.organizations.creation.category.selector.search-placeholder")
                    requiredLabel=(t "common.fields.required-field")
                  }}
                  @errorMessage={{if this.validator.errors.categoryId (t this.validator.errors.categoryId)}}
                  @validationStatus={{if this.validator.errors.categoryId "error"}}
                  @options={{this.categoriesOptions}}
                  @value={{this.form.categoryId}}
                  @onChange={{fn this.handleSelectChange "categoryId"}}
                  @hideDefaultOption={{true}}
                  @isFullWidth={{true}}
                >
                  <:label>{{t "components.organizations.creation.category.selector.label"}}</:label>
                </SelectSearchWrapper>
              </CardGridItem>
            </CardGrid>
          </CardsLayoutItem>

          <CardsLayoutItem @title={{t "components.organizations.creation.configuration"}}>
            <CardGrid @columnCount={{1}}>
              <PixInput
                @id="documentationUrl"
                {{on "change" (fn this.handleInputChange "documentationUrl")}}
                placeholder={{concat (t "common.words.example-abbr") " https://www.documentation.org"}}
                @value="{{this.form.documentationUrl}}"
                @validationStatus={{if this.validator.errors.documentationUrl "error"}}
                @errorMessage={{if this.validator.errors.documentationUrl (t this.validator.errors.documentationUrl)}}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.organizations.creation.documentation-link"}}</:label>
              </PixInput>
            </CardGrid>
          </CardsLayoutItem>

          <CardsLayoutItem @title={{this.dpoSectionTitle}}>
            <CardGrid @columnCount={{2}}>
              <PixInput
                @id="dataProtectionOfficerLastName"
                {{on "change" (fn this.handleInputChange "dataProtectionOfficerLastName")}}
                placeholder={{concat (t "common.words.example-abbr") " Dupont"}}
              >
                <:label>{{t "components.organizations.creation.dpo.lastname"}}
                  <abbr title={{t "components.organizations.creation.dpo.definition"}}>{{t
                      "components.organizations.creation.dpo.acronym"
                    }}</abbr></:label>
              </PixInput>

              <PixInput
                @id="dataProtectionOfficerFirstName"
                {{on "change" (fn this.handleInputChange "dataProtectionOfficerFirstName")}}
                placeholder={{concat (t "common.words.example-abbr") " Jean"}}
              >
                <:label>{{t "components.organizations.creation.dpo.firstname"}}
                  <abbr title={{t "components.organizations.creation.dpo.definition"}}>{{t
                      "components.organizations.creation.dpo.acronym"
                    }}</abbr></:label>
              </PixInput>

              <CardGridItem @isFull={{true}}>
                <PixInput
                  @id="dataProtectionOfficerEmail"
                  {{on "change" (fn this.handleInputChange "dataProtectionOfficerEmail")}}
                  placeholder={{concat (t "common.words.example-abbr") " jean-dupont@example.net"}}
                  @validationStatus={{if this.validator.errors.dataProtectionOfficerEmail "error"}}
                  @errorMessage={{if
                    this.validator.errors.dataProtectionOfficerEmail
                    (t this.validator.errors.dataProtectionOfficerEmail)
                  }}
                  @isFullWidth={{true}}
                >
                  <:label>{{t "components.organizations.creation.dpo.email"}}
                    <abbr title={{t "components.organizations.creation.dpo.definition"}}>{{t
                        "components.organizations.creation.dpo.acronym"
                      }}</abbr></:label>
                </PixInput>
              </CardGridItem>
            </CardGrid>
          </CardsLayoutItem>
        </CardsLayout>
      </section>

      <section class="admin-form__actions">
        <PixButton @size="small" @variant="secondary" @triggerAction={{@onCancel}}>
          {{t "common.actions.cancel"}}
        </PixButton>
        <PixButton @type="submit" @size="small" @variant="success">
          {{t this.submitButtonText}}
        </PixButton>
      </section>
    </form>
  </template>
}

const ORGANIZATION_CREATION_FORM_VALIDATION_SCHEMA = Joi.object({
  name: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.creation.error-messages.name',
    'string.empty': 'components.organizations.creation.error-messages.name',
  }),
  type: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.creation.error-messages.type',
    'string.empty': 'components.organizations.creation.error-messages.type',
  }),
  administrationTeamId: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.creation.error-messages.administration-team',
    'string.empty': 'components.organizations.creation.error-messages.administration-team',
  }),
  organizationLearnerTypeId: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.creation.error-messages.organization-learner-type',
    'string.empty': 'components.organizations.creation.error-messages.organization-learner-type',
  }),
  countryCode: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.creation.error-messages.country',
    'string.empty': 'components.organizations.creation.error-messages.country',
  }),
  provinceCode: Joi.string().empty(['', null]).optional(),
  externalId: Joi.string().empty(['', null]).optional(),
  categoryId: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.creation.category.selector.error-message',
    'string.empty': 'components.organizations.creation.category.selector.error-message',
  }),
  documentationUrl: Joi.string().uri().empty(['', null]).optional().messages({
    'string.uri': 'components.organizations.creation.error-messages.documentation-url',
  }),
  dataProtectionOfficerLastName: Joi.string().empty(['', null]).optional(),
  dataProtectionOfficerFirstName: Joi.string().empty(['', null]).optional(),

  dataProtectionOfficerEmail: Joi.string().email().empty(['', null]).optional().messages({
    'string.email': 'components.organizations.creation.error-messages.dpo-email',
  }),
});
