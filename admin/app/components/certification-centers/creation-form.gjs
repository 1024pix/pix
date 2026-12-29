import { PixButton, PixCheckbox, PixInput, PixSelect } from '@1024pix/nebulix-ember';
import { concat, fn, hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import Joi from 'joi';
import sortBy from 'lodash/sortBy';
import { CardGrid, CardGridItem } from 'pix-admin/components/ui/cards-layout/card-grid';
import { CardsLayout, CardsLayoutItem } from 'pix-admin/components/ui/cards-layout/cards-layout';
import SelectSearchWrapper from 'pix-admin/components/ui/select-search-wrapper';
import { FormValidator } from 'pix-admin/utils/form-validator';

import { types } from '../../models/certification-center';

export default class CreationForm extends Component {
  @service pixToast;
  @service router;
  @service store;
  @service intl;

  @tracked form = {
    name: this.args.attachedOrganization?.name ?? '',
    type: this.args.attachedOrganization?.type ?? '',
    externalId: this.args.attachedOrganization?.externalId ?? '',
    categoryId: this.args.attachedOrganization?.categoryId ?? '',
    dataProtectionOfficerLastName: '',
    dataProtectionOfficerFirstName: '',
    dataProtectionOfficerEmail: '',
    selectedHabilitations: [],
  };

  certificationCenterTypes = types;

  validator = new FormValidator(CERTIFICATION_CENTER_CREATION_FORM_VALIDATOR_SCHEMA);

  get sortedHabilitations() {
    return sortBy(this.args.habilitations, 'id');
  }

  get isAttachedToOrganization() {
    return Boolean(this.args.attachedOrganization);
  }

  get categoriesOptions() {
    const options = this.args.structureCategories.map((structureCategory) => ({
      value: structureCategory.id,
      label: structureCategory.label,
    }));
    return options;
  }

  get dpoSectionTitle() {
    return `${this.intl.t('components.certification-centers.creation.dpo.definition')} (${this.intl.t('components.certification-centers.creation.dpo.acronym')})`;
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

  onToggleHabilitation = (habilitation) => {
    const index = this.form.selectedHabilitations.findIndex((h) => h.id === habilitation.id);
    if (index !== -1) {
      this.form.selectedHabilitations.splice(index, 1);
      this.form.selectedHabilitations = [...this.form.selectedHabilitations];
    } else {
      this.form.selectedHabilitations = [...this.form.selectedHabilitations, habilitation];
    }
  };

  focusOnFirstFieldInError = () => {
    const fieldsInError = Object.keys(this.validator.errors);
    const firstHtmlElementInError = document.getElementById(fieldsInError[0]);
    firstHtmlElementInError.focus();
  };

  save = async (event) => {
    event.preventDefault();
    const isFormValid = this.validator.validate(this.form);
    if (!isFormValid) {
      this.pixToast.sendErrorNotification({
        message: this.intl.t('components.certification-centers.creation.error-messages.error-toast'),
      });
      this.focusOnFirstFieldInError();
      return;
    }

    const record = this.store.createRecord('certification-center', {
      name: this.form.name,
      type: this.form.type,
      externalId: this.form.externalId?.trim() ? this.form.externalId : null,
      dataProtectionOfficerFirstName: this.form.dataProtectionOfficerFirstName,
      dataProtectionOfficerLastName: this.form.dataProtectionOfficerLastName,
      dataProtectionOfficerEmail: this.form.dataProtectionOfficerEmail,
      habilitations: [...this.form.selectedHabilitations],
      organizationId: this.args.attachedOrganization?.id,
      categoryId: this.form.categoryId,
    });

    try {
      await record.save();
      this.pixToast.sendSuccessNotification({
        message: this.intl.t('components.certification-centers.creation.success-message'),
      });
      this.router.transitionTo('authenticated.certification-centers.get', record.id);
    } catch (error) {
      const message = error?.errors
        ? error.errors?.map((e) => e.detail).join(', ')
        : this.intl.t('common.notifications.generic-error');
      this.pixToast.sendErrorNotification({ message });
    }
  };

  <template>
    <form {{on "submit" this.save}} ...attributes>
      <p class="admin-form__mandatory-text">
        {{t "common.forms.mandatory-fields" htmlSafe=true}}
      </p>

      <section class="certification-center-creation-form">
        <CardsLayout @columnCount={{1}}>
          <CardsLayoutItem @title={{t "common.cards.titles.general-information"}}>
            <CardGrid @columnCount={{2}}>
              {{#if @attachedOrganization}}
                <CardGridItem @isFull={{true}}>
                  <h3 class="certification-center-creation-form__sub-title">
                    {{t
                      "components.certification-centers.creation.attached-organization-name"
                      attachedOrganizationName=@attachedOrganization.name
                    }}
                  </h3>
                </CardGridItem>
              {{/if}}

              <CardGridItem @isFull={{true}}>
                <PixInput
                  @id="name"
                  @requiredLabel={{t "common.fields.required-field"}}
                  required={{false}}
                  @value={{this.form.name}}
                  placeholder={{concat
                    (t "common.words.example-abbr")
                    " "
                    (t "components.certification-centers.creation.name.placeholder")
                  }}
                  @validationStatus={{if this.validator.errors.name "error"}}
                  @errorMessage={{if this.validator.errors.name (t this.validator.errors.name)}}
                  {{on "change" (fn this.handleInputChange "name")}}
                  @isFullWidth={{true}}
                >
                  <:label>{{t "components.certification-centers.creation.name.label"}}</:label>
                </PixInput>
              </CardGridItem>

              <PixSelect
                @id="type"
                @onChange={{fn this.handleSelectChange "type"}}
                @options={{this.certificationCenterTypes}}
                @texts={{hash
                  placeholder=(t "components.certification-centers.creation.type.placeholder")
                  requiredLabel=(t "common.fields.required-field")
                }}
                @hideDefaultOption={{true}}
                @value={{this.form.type}}
                @errorMessage={{if this.validator.errors.type (t this.validator.errors.type)}}
                @isFullWidth={{true}}
              >
                <:label>{{t "components.certification-centers.creation.type.label"}}</:label>
                <:default as |certificationCenterType|>{{certificationCenterType.label}}</:default>
              </PixSelect>

              <PixInput
                @id="externalId"
                @value={{this.form.externalId}}
                disabled={{this.isAttachedToOrganization}}
                {{on "change" (fn this.handleInputChange "externalId")}}
                placeholder={{t "components.certification-centers.creation.external-id.placeholder"}}
              >
                <:label>{{t "components.certification-centers.creation.external-id.label"}}</:label>
              </PixInput>

              <CardGridItem @isFull={{true}}>
                <SelectSearchWrapper
                  @id="categoryId"
                  required
                  @isDisabled={{this.isAttachedToOrganization}}
                  @aria-required={{true}}
                  @texts={{hash
                    placeholder=(t "components.certification-centers.creation.category.selector.placeholder")
                    selectSearchLabel=(t "components.certification-centers.creation.category.selector.search-label")
                    searchPlaceholder=(t
                      "components.certification-centers.creation.category.selector.search-placeholder"
                    )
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
                  <:label>{{t "components.certification-centers.creation.category.selector.label"}}</:label>
                </SelectSearchWrapper>
              </CardGridItem>
            </CardGrid>
          </CardsLayoutItem>

          <CardsLayoutItem
            class="habilitations-section"
            @title={{t "components.certification-centers.creation.configuration"}}
          >
            <h3 class="certification-center-creation-form__sub-title">{{t
                "components.certification-centers.creation.complementary-certifications-habilitations"
              }}</h3>
            <CardGrid @columnCount={{2}} @withSeparators={{true}} role="list">

              {{#each this.sortedHabilitations as |habilitation index|}}
                <CardGridItem class="habilitations-section__habilitation-item" role="listitem">
                  <div class="habilitations-section__checkbox-container">
                    <PixCheckbox
                      @id={{concat "habilitation_" index}}
                      onChange={{fn this.onToggleHabilitation habilitation}}
                    >
                      <:label>{{habilitation.label}}</:label>
                    </PixCheckbox>
                  </div>

                </CardGridItem>

              {{/each}}

            </CardGrid>
          </CardsLayoutItem>

          <CardsLayoutItem @title={{this.dpoSectionTitle}}>
            <CardGrid @columnCount={{2}}>
              <PixInput
                @id="dataProtectionOfficerLastName"
                {{on "change" (fn this.handleInputChange "dataProtectionOfficerLastName")}}
                placeholder={{concat (t "common.words.example-abbr") " Dupont"}}
              >
                <:label>{{t "components.certification-centers.creation.dpo.lastname"}}
                  <abbr title={{t "components.certification-centers.creation.dpo.definition"}}>{{t
                      "components.certification-centers.creation.dpo.acronym"
                    }}</abbr></:label>
              </PixInput>

              <PixInput
                @id="dataProtectionOfficerFirstName"
                {{on "change" (fn this.handleInputChange "dataProtectionOfficerFirstName")}}
                placeholder={{concat (t "common.words.example-abbr") " Marie"}}
              >
                <:label>{{t "components.certification-centers.creation.dpo.firstname"}}
                  <abbr title={{t "components.certification-centers.creation.dpo.definition"}}>{{t
                      "components.certification-centers.creation.dpo.acronym"
                    }}</abbr></:label>
              </PixInput>

              <CardGridItem @isFull={{true}}>
                <PixInput
                  @id="dataProtectionOfficerEmail"
                  @isFullWidth={{true}}
                  placeholder={{concat (t "common.words.example-abbr") " marie-dupont@example.net"}}
                  {{on "change" (fn this.handleInputChange "dataProtectionOfficerEmail")}}
                  @validationStatus={{if this.validator.errors.dataProtectionOfficerEmail "error"}}
                  @errorMessage={{if
                    this.validator.errors.dataProtectionOfficerEmail
                    (t this.validator.errors.dataProtectionOfficerEmail)
                  }}
                >
                  <:label>{{t "components.certification-centers.creation.dpo.email"}}
                    <abbr title={{t "components.certification-centers.creation.dpo.definition"}}>{{t
                        "components.certification-centers.creation.dpo.acronym"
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
          {{t "common.actions.add"}}
        </PixButton>
      </section>
    </form>
  </template>
}

const CERTIFICATION_CENTER_CREATION_FORM_VALIDATOR_SCHEMA = Joi.object({
  name: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.certification-centers.creation.error-messages.name',
    'string.empty': 'components.certification-centers.creation.error-messages.name',
  }),
  type: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.certification-centers.creation.error-messages.type',
    'string.empty': 'components.certification-centers.creation.error-messages.type',
  }),
  externalId: Joi.string().empty(['', null]).optional(),
  categoryId: Joi.string().empty(['', null]).required().messages({
    'any.required': 'components.certification-centers.creation.category.selector.error-message',
    'string.empty': 'components.certification-centers.creation.category.selector.error-message',
  }),
  dataProtectionOfficerLastName: Joi.string().empty(['', null]).optional(),
  dataProtectionOfficerFirstName: Joi.string().empty(['', null]).optional(),

  dataProtectionOfficerEmail: Joi.string().email().empty(['', null]).optional().messages({
    'string.email': 'components.certification-centers.creation.error-messages.dpo-email',
  }),
  selectedHabilitations: Joi.array().optional(),
});
