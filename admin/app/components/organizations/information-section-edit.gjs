import { PixButton, PixInput, PixModal, PixSelect } from '@1024pix/nebulix-ember';
import { fn, hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import Joi from 'joi';
import lodashGet from 'lodash/get';
import lodashSet from 'lodash/set';
import { CardGrid, CardGridItem } from 'pix-admin/components/ui/cards-layout/card-grid';
import { CardsLayout, CardsLayoutItem } from 'pix-admin/components/ui/cards-layout/cards-layout';
import SelectSearchWrapper from 'pix-admin/components/ui/select-search-wrapper';
import { FormValidator } from 'pix-admin/utils/form-validator';

export default class OrganizationInformationSectionEditionMode extends Component {
  @service store;
  @service oidcIdentityProviders;
  @service intl;
  @service locale;
  @service pixToast;

  @tracked isEditMode = false;
  @tracked form = {};
  @tracked showArchivingConfirmationModal = false;
  @tracked administrationTeams = [];
  @tracked organizationLearnerTypes = [];
  @tracked countries = [];
  @tracked structureCategories = [];
  @tracked attachedCertificationCenter = null;
  initialCategoryId = null;

  noIdentityProviderOption = { label: this.intl.t('common.words.none'), value: 'None' };
  garIdentityProviderOption = { label: 'GAR', value: 'GAR' };

  validator = new FormValidator(ORGANIZATION_FORM_VALIDATION_SCHEMA, { allowUnknown: true });

  constructor() {
    super(...arguments);
    this.#initForm();
    this.#loadAsyncData();
  }

  async #loadAsyncData() {
    this.administrationTeams = await this.store.findAll('administration-team');
    this.organizationLearnerTypes = await this.store.findAll('organization-learner-type');
    this.countries = await this.store.findAll('country');
    this.structureCategories = await this.store.findAll('structure-category');
  }

  #initForm() {
    this.form = {
      name: this.args.organization.name,
      externalId: this.args.organization.externalId,
      provinceCode: this.args.organization.provinceCode,
      dataProtectionOfficerFirstName: this.args.organization.dataProtectionOfficerFirstName,
      dataProtectionOfficerLastName: this.args.organization.dataProtectionOfficerLastName,
      dataProtectionOfficerEmail: this.args.organization.dataProtectionOfficerEmail,
      email: this.args.organization.email,
      documentationUrl: this.args.organization.documentationUrl,
      identityProviderForCampaigns:
        this.args.organization.identityProviderForCampaigns ?? this.noIdentityProviderOption.value,
      administrationTeamId: this.args.organization.administrationTeamId
        ? `${this.args.organization.administrationTeamId}`
        : null,
      countryCode: this.args.organization.countryCode ? `${this.args.organization.countryCode}` : null,
      organizationLearnerTypeId: this.args.organization.organizationLearnerTypeId
        ? `${this.args.organization.organizationLearnerTypeId}`
        : null,
      categoryId: this.args.organization.categoryId ? `${this.args.organization.categoryId}` : null,
    };
    this.initialCategoryId = this.form.categoryId;
  }

  get identityProviderOptions() {
    const oidcIdentityProvidersOptions = this.oidcIdentityProviders.identityProvidersForPixApp.map(
      (identityProvider) => ({
        value: identityProvider.code,
        label: identityProvider.organizationName,
      }),
    );
    return [this.noIdentityProviderOption, this.garIdentityProviderOption, ...oidcIdentityProvidersOptions];
  }

  get administrationTeamsOptions() {
    const options = this.administrationTeams.map((administrationTeam) => ({
      value: administrationTeam.id,
      label: administrationTeam.name,
    }));

    return options;
  }

  get organizationLearnerTypeOptions() {
    const options = this.organizationLearnerTypes.map((organizationLearnerType) => ({
      value: organizationLearnerType.id,
      label: organizationLearnerType.name,
    }));
    return options;
  }

  get categoriesOptions() {
    const options = this.structureCategories.map((structureCategory) => ({
      value: structureCategory.id,
      label: structureCategory.label,
    }));
    return options;
  }

  get countriesOptions() {
    const options = this.countries.map((country) => ({
      value: country.code,
      label: `${country.name} (${country.code})`,
    }));

    return options;
  }

  get dpoSectionTitle() {
    return `${this.intl.t('components.organizations.creation.dpo.definition')} (${this.intl.t('components.organizations.creation.dpo.acronym')})`;
  }

  @action
  closeAndResetForm() {
    this.args.toggleEditMode();
    this.#initForm();
  }

  @action
  updateFormValue(key, event) {
    this.updateValue(key, event.target.value);
  }

  @action
  updateValue(key, value) {
    this.form = lodashSet(this.form, key, value);
    if (key.includes('.')) return;
    this.validator.validateField(key, lodashGet(this.form, key));
  }

  @action
  async updateOrganization(event) {
    event.preventDefault();

    const isValid = await this.validator.validate(this.form);
    if (!isValid) {
      this.pixToast.sendErrorNotification({
        message: this.intl.t('components.organizations.editing.required-fields-error'),
      });
      return;
    }

    if (this.form.categoryId !== this.initialCategoryId) {
      this.attachedCertificationCenter = await this.#findAttachedCertificationCenter();
      if (this.attachedCertificationCenter) return;
    }

    return this.#saveOrganization();
  }

  @action
  confirmUpdate() {
    this.attachedCertificationCenter = null;
    return this.#saveOrganization();
  }

  @action
  closeConfirmationModal() {
    this.attachedCertificationCenter = null;
  }

  async #findAttachedCertificationCenter() {
    const [attachedCertificationCenter] = await this.store.query('attached-certification-center', {
      organizationId: this.args.organization.id,
    });

    return attachedCertificationCenter;
  }

  #saveOrganization() {
    if (this.form.identityProviderForCampaigns === 'None') {
      this.form.identityProviderForCampaigns = null;
    }

    const administrationTeamName = this.administrationTeams.find(
      (team) => team.id === this.form.administrationTeamId,
    )?.name;

    const organizationLearnerTypeName = this.organizationLearnerTypes.find(
      (organizationLearnerType) => organizationLearnerType.id === this.form.organizationLearnerTypeId,
    )?.name;

    const countryName = this.countries.find((country) => country.code === this.form.countryCode)?.name;

    const categoryLabel = this.structureCategories.find((category) => category.id === this.form.categoryId)?.label;

    this.args.organization.set('name', this.form.name);
    this.args.organization.set('externalId', this.form.externalId);
    this.args.organization.set('provinceCode', this.form.provinceCode);
    this.args.organization.set('dataProtectionOfficerFirstName', this.form.dataProtectionOfficerFirstName);
    this.args.organization.set('dataProtectionOfficerLastName', this.form.dataProtectionOfficerLastName);
    this.args.organization.set('dataProtectionOfficerEmail', this.form.dataProtectionOfficerEmail);
    this.args.organization.set('email', this.form.email);
    this.args.organization.set('documentationUrl', this.form.documentationUrl);
    this.args.organization.set('identityProviderForCampaigns', this.form.identityProviderForCampaigns);
    this.args.organization.set('administrationTeamId', this.form.administrationTeamId);
    this.args.organization.set('administrationTeamName', administrationTeamName);
    this.args.organization.set('countryCode', this.form.countryCode);
    this.args.organization.set('countryName', countryName ?? null);
    this.args.organization.set('organizationLearnerTypeId', this.form.organizationLearnerTypeId);
    this.args.organization.set('organizationLearnerTypeName', organizationLearnerTypeName);
    this.args.organization.set('categoryId', this.form.categoryId);
    this.args.organization.set('categoryLabel', categoryLabel);

    this.closeAndResetForm();
    return this.args.onSubmit();
  }

  <template>
    <form {{on "submit" this.updateOrganization}}>
      <p class="admin-form__mandatory-text">
        {{t "common.forms.mandatory-fields" htmlSafe=true}}
      </p>
      <section class="organization-creation-form">
        <CardsLayout @columnCount={{1}}>
          <CardsLayoutItem @title={{t "common.cards.titles.general-information"}}>
            <CardGrid @columnCount={{2}}>
              <CardGridItem @isFull={{true}}>
                <PixInput
                  required={{true}}
                  @requiredLabel={{t "common.forms.mandatory"}}
                  @errorMessage={{this.validator.errors.name}}
                  @validationStatus={{if this.validator.errors.name "error"}}
                  @value={{this.form.name}}
                  @isFullWidth={{true}}
                  {{on "input" (fn this.updateFormValue "name")}}
                ><:label>
                    {{t "components.organizations.editing.name.label"}}
                  </:label></PixInput>
              </CardGridItem>

              <PixSelect
                required
                @aria-required={{true}}
                @texts={{hash
                  placeholder=(t "components.organizations.editing.administration-team.selector.placeholder")
                  requiredLabel=(t "common.forms.mandatory")
                }}
                @errorMessage={{if
                  this.validator.errors.administrationTeamId
                  (t this.validator.errors.administrationTeamId)
                }}
                @validationStatus={{if this.validator.errors.administrationTeamId "error"}}
                @options={{this.administrationTeamsOptions}}
                @value={{this.form.administrationTeamId}}
                @onChange={{fn this.updateValue "administrationTeamId"}}
                @hideDefaultOption={{true}}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.organizations.editing.administration-team.selector.label"}}</:label>
              </PixSelect>

              <PixSelect
                required
                @aria-required={{true}}
                @texts={{hash
                  placeholder=(t "components.organizations.editing.organization-learner-type.selector.placeholder")
                  requiredLabel=(t "common.forms.mandatory")
                }}
                @errorMessage={{if
                  this.validator.errors.organizationLearnerTypeId
                  (t this.validator.errors.organizationLearnerTypeId)
                }}
                @validationStatus={{if this.validator.errors.organizationLearnerTypeId "error"}}
                @options={{this.organizationLearnerTypeOptions}}
                @value={{this.form.organizationLearnerTypeId}}
                @onChange={{fn this.updateValue "organizationLearnerTypeId"}}
                @hideDefaultOption={{true}}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.organizations.editing.organization-learner-type.selector.label"}}</:label>
              </PixSelect>

              <PixSelect
                required
                @aria-required={{true}}
                @texts={{hash
                  placeholder=(t "components.organizations.editing.country.selector.placeholder")
                  requiredLabel=(t "common.forms.mandatory")
                  selectSearchLabel="Rechercher"
                  searchPlaceholder="AC48"
                }}
                @errorMessage={{if this.validator.errors.countryCode (t this.validator.errors.countryCode)}}
                @validationStatus={{if this.validator.errors.countryCode "error"}}
                @options={{this.countriesOptions}}
                @value={{this.form.countryCode}}
                @onChange={{fn this.updateValue "countryCode"}}
                @hideDefaultOption={{true}}
                @isSearchable={{true}}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.organizations.editing.country.selector.label"}}</:label>
              </PixSelect>

              <PixInput
                @errorMessage={{this.validator.errors.provinceCode}}
                @validationStatus={{if this.validator.errors.provinceCode "error"}}
                @value={{this.form.provinceCode}}
                {{on "input" (fn this.updateFormValue "provinceCode")}}
              ><:label>{{t "components.organizations.editing.province-code.label"}}</:label></PixInput>

              <CardGridItem @isFull={{true}}>
                <PixInput
                  @errorMessage={{this.validator.errors.externalId}}
                  @validationStatus={{if this.validator.errors.externalId "error"}}
                  @value={{this.form.externalId}}
                  @isFullWidth={{true}}
                  {{on "input" (fn this.updateFormValue "externalId")}}
                ><:label>{{t "components.organizations.information-section-view.external-id"}}</:label></PixInput>
              </CardGridItem>

              <CardGridItem @isFull={{true}}>
                <SelectSearchWrapper
                  required
                  @aria-required={{true}}
                  @texts={{hash
                    placeholder=(t "components.organizations.editing.category.selector.placeholder")
                    selectSearchLabel=(t "components.organizations.editing.category.selector.search-label")
                    searchPlaceholder=(t "components.organizations.editing.category.selector.search-placeholder")
                    requiredLabel=(t "common.forms.mandatory")
                  }}
                  @errorMessage={{if this.validator.errors.categoryId (t this.validator.errors.categoryId)}}
                  @validationStatus={{if this.validator.errors.categoryId "error"}}
                  @options={{this.categoriesOptions}}
                  @value={{this.form.categoryId}}
                  @onChange={{fn this.updateValue "categoryId"}}
                  @hideDefaultOption={{true}}
                  @isFullWidth={{true}}
                >
                  <:label>{{t "components.organizations.editing.category.selector.label"}}</:label>
                </SelectSearchWrapper>
              </CardGridItem>
            </CardGrid>
          </CardsLayoutItem>

          <CardsLayoutItem @title={{t "components.organizations.creation.configuration"}}>
            <CardGrid @columnCount={{2}}>
              <CardGridItem @isFull={{true}}>
                <PixInput
                  @errorMessage={{this.validator.errors.documentationUrl}}
                  @validationStatus={{if this.validator.errors.documentationUrl "error"}}
                  @value={{this.form.documentationUrl}}
                  @isFullWidth={{true}}
                  {{on "input" (fn this.updateFormValue "documentationUrl")}}
                ><:label>{{t
                      "components.organizations.information-section-view.documentation-link"
                    }}</:label></PixInput>
              </CardGridItem>

              <PixSelect
                @options={{this.identityProviderOptions}}
                @value={{this.form.identityProviderForCampaigns}}
                @onChange={{fn this.updateValue "identityProviderForCampaigns"}}
                @hideDefaultOption={{true}}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.organizations.information-section-view.sso"}}</:label>
              </PixSelect>

              <PixInput
                @errorMessage={{this.validator.errors.email}}
                @validationStatus={{if this.validator.errors.email "error"}}
                @value={{this.form.email}}
                {{on "input" (fn this.updateFormValue "email")}}
              ><:label>{{t
                    "components.organizations.information-section-view.sco-activation-email"
                  }}</:label></PixInput>
            </CardGrid>
          </CardsLayoutItem>

          <CardsLayoutItem @title={{this.dpoSectionTitle}}>
            <CardGrid @columnCount={{2}}>
              <PixInput
                @errorMessage={{this.validator.errors.dataProtectionOfficerLastName}}
                @validationStatus={{if this.validator.errors.dataProtectionOfficerLastName "error"}}
                @value={{this.form.dataProtectionOfficerLastName}}
                {{on "input" (fn this.updateFormValue "dataProtectionOfficerLastName")}}
              ><:label>{{t "components.organizations.information-section-view.dpo-lastname"}}</:label></PixInput>

              <PixInput
                @errorMessage={{this.validator.errors.dataProtectionOfficerFirstName}}
                @validationStatus={{if this.validator.errors.dataProtectionOfficerFirstName "error"}}
                @value={{this.form.dataProtectionOfficerFirstName}}
                {{on "input" (fn this.updateFormValue "dataProtectionOfficerFirstName")}}
              ><:label>{{t "components.organizations.information-section-view.dpo-firstname"}}</:label></PixInput>

              <CardGridItem @isFull={{true}}>
                <PixInput
                  @errorMessage={{this.validator.errors.dataProtectionOfficerEmail}}
                  @validationStatus={{if this.validator.errors.dataProtectionOfficerEmail "error"}}
                  @value={{this.form.dataProtectionOfficerEmail}}
                  @isFullWidth={{true}}
                  {{on "input" (fn this.updateFormValue "dataProtectionOfficerEmail")}}
                ><:label>{{t "components.organizations.information-section-view.dpo-email"}}</:label></PixInput>
              </CardGridItem>
            </CardGrid>
          </CardsLayoutItem>
        </CardsLayout>
      </section>

      <section class="admin-form__actions">
        <PixButton @size="small" @variant="secondary" @triggerAction={{this.closeAndResetForm}}>
          {{t "common.actions.cancel"}}
        </PixButton>
        <PixButton @type="submit" @size="small" @variant="success">
          {{t "common.actions.save"}}
        </PixButton>
      </section>
    </form>

    {{#if this.attachedCertificationCenter}}
      <PixModal
        @title={{t "components.organizations.editing.category.confirmation-modal.title"}}
        @showModal={{true}}
        @onCloseButtonClick={{this.closeConfirmationModal}}
      >
        <:content>
          <p>{{t
              "components.organizations.editing.category.confirmation-modal.attached-certification-center"
              certificationCenterName=this.attachedCertificationCenter.name
            }}</p>
          <p>{{t "components.organizations.editing.category.confirmation-modal.warning"}}</p>
        </:content>
        <:footer>
          <PixButton @triggerAction={{this.closeConfirmationModal}} @size="small" @variant="secondary">
            {{t "common.actions.cancel"}}
          </PixButton>
          <PixButton @triggerAction={{this.confirmUpdate}} @size="small">
            {{t "common.actions.confirm"}}
          </PixButton>
        </:footer>
      </PixModal>
    {{/if}}
  </template>
}

const ORGANIZATION_FORM_VALIDATION_SCHEMA = Joi.object({
  name: Joi.string().min(1).max(255).empty(['', null]).required().messages({
    'any.required': 'Le nom ne peut pas être vide',
    'string.empty': 'Le nom ne peut pas être vide',
    'string.max': 'La longueur du nom ne doit pas excéder 255 caractères',
  }),
  externalId: Joi.string().max(255).empty(['', null]).messages({
    'string.max': "La longueur de l'identifiant externe ne doit pas excéder 255 caractères",
  }),
  provinceCode: Joi.string().max(255).empty(['', null]).messages({
    'string.max': 'La longueur du département ne doit pas excéder 255 caractères',
  }),
  dataProtectionOfficerFirstName: Joi.string().max(255).empty(['', null]).messages({
    'string.max': 'La longueur du prénom ne doit pas excéder 255 caractères.',
  }),
  dataProtectionOfficerLastName: Joi.string().max(255).empty(['', null]).messages({
    'string.max': 'La longueur du nom ne doit pas excéder 255 caractères.',
  }),
  dataProtectionOfficerEmail: Joi.string().email({ ignoreLength: true }).min(0).max(255).empty(['', null]).messages({
    'string.email': "L'e-mail n'a pas le bon format.",
    'string.max': "La longueur de l'email ne doit pas excéder 255 caractères.",
  }),
  email: Joi.string().email({ ignoreLength: true }).max(255).empty(['', null]).messages({
    'string.email': "L'e-mail n'a pas le bon format.",
    'string.max': "La longueur de l'email ne doit pas excéder 255 caractères.",
  }),
  documentationUrl: Joi.string().uri({ allowRelative: true }).empty(['', null]).messages({
    'string.uri': "Le lien n'est pas valide.",
  }),
  administrationTeamId: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.editing.administration-team.selector.error-message',
    'string.empty': 'components.organizations.editing.administration-team.selector.error-message',
  }),
  countryCode: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.editing.country.selector.error-message',
    'string.empty': 'components.organizations.editing.country.selector.error-message',
  }),
  organizationLearnerTypeId: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.editing.organization-learner-type.selector.error-message',
    'string.empty': 'components.organizations.editing.organization-learner-type.selector.error-message',
  }),
  categoryId: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.organizations.editing.category.selector.error-message',
    'string.empty': 'components.organizations.editing.category.selector.error-message',
  }),
  identityProviderForCampaigns: Joi.string().empty(['', null]),
});
