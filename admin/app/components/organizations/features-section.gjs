import { PixButton, PixCheckbox, PixModal, PixSelect } from '@1024pix/nebulix-ember';
import { concat, fn, get, hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import { and, eq, not, or } from 'ember-truth-helpers';
import lodashGet from 'lodash/get';
import lodashSet from 'lodash/set';
import { CardGrid, CardGridItem } from 'pix-admin/components/ui/cards-layout/card-grid';
import { CardsLayout, CardsLayoutItem } from 'pix-admin/components/ui/cards-layout/cards-layout';
import MultiSelectSearchWrapper from 'pix-admin/components/ui/multi-select-search-wrapper';
import Organization from 'pix-admin/models/organization';

function getFeatureNamesByCategory(category) {
  const features = Organization.featureList;
  return Object.keys(features).filter((name) => features[name].category === category);
}

export default class OrganizationFeaturesSection extends Component {
  @service accessControl;
  @service intl;
  @service store;
  @service pixToast;

  @tracked form = {};
  @tracked importFormats = [];
  @tracked attestations = [];
  @tracked displayLearnerImportActivationDialog = false;
  @tracked learnerImportActivationConfirmed = false;

  constructor() {
    super(...arguments);
    this.#initForm();
    this.#loadAsyncData();
  }

  async #loadAsyncData() {
    this.importFormats = await this.store.findAll('organization-learner-import-format');
    this.attestations = await this.store.findAll('attestation');
  }

  #initForm() {
    this.form = {
      features: structuredClone(this.args.organization.features),
    };
  }

  get importFormatOptions() {
    return this.importFormats.map((importFormat) => ({
      value: importFormat.name,
      label: importFormat.name,
    }));
  }

  get attestationOptions() {
    return this.attestations.map((attestation) => ({ value: attestation.key, label: attestation.label }));
  }

  get isManagingStudentAvailable() {
    return this.args.organization.isOrganizationSCO || this.args.organization.isOrganizationSUP;
  }

  get isManagingStudentDisabled() {
    return this.form.features?.LEARNER_IMPORT?.active;
  }

  get isLearnerImportDisabled() {
    return this.form.features?.IS_MANAGING_STUDENTS?.active;
  }

  get editableFeatureList() {
    return Organization.editableFeatureList;
  }

  get hasFormChanged() {
    return JSON.stringify(this.form.features) !== JSON.stringify(this.args.organization.features);
  }

  get isFormValid() {
    const attestations = this.form.features?.ATTESTATIONS_MANAGEMENT;
    if (attestations?.active && !attestations.params?.length) {
      return false;
    }
    const importFormat = this.form.features?.LEARNER_IMPORT;
    if (importFormat?.active && !importFormat.params?.name) {
      return false;
    }
    return true;
  }

  get isAttestationsInvalid() {
    const attestations = this.form.features?.ATTESTATIONS_MANAGEMENT;
    return attestations?.active && !(attestations.params?.length > 0);
  }

  get learnerImportError() {
    const importFormat = this.form.features?.LEARNER_IMPORT;
    if (importFormat?.active && !importFormat.params?.name) {
      return this.intl.t('components.organizations.editing.organization-learner-import-format.selector.error');
    }
    return null;
  }

  get selectedAttestationsIds() {
    return this.form.features.ATTESTATIONS_MANAGEMENT.params ?? [];
  }

  get selectedAttestationsLabels() {
    if (this.attestations) {
      return this.attestations
        .map((attestation) => {
          return { value: attestation.key, label: attestation.label };
        })
        .filter((attestation) => this.selectedAttestationsIds.includes(attestation.value))
        .map((attestation) => attestation.label)
        .join(', ');
    }
    return '';
  }

  get attestationsMultiSelectPlaceholder() {
    return this.selectedAttestationsLabels.length
      ? this.selectedAttestationsLabels
      : this.intl.t('components.organizations.editing.attestations.selector.placeholder');
  }

  @action
  cancelChanges() {
    this.#initForm();
  }

  @action
  updateFormCheckBoxValue(key) {
    if (key === 'features.LEARNER_IMPORT.active') {
      this.form = lodashSet(this.form, 'features.LEARNER_IMPORT', {
        active: !this.form.features?.LEARNER_IMPORT?.active,
      });
      if (this.form.features.LEARNER_IMPORT.active && !this.args.organization.features?.LEARNER_IMPORT?.active) {
        this.displayLearnerImportActivationDialog = true;
        this.learnerImportActivationConfirmed = false;
      }
      return;
    }
    this.form = lodashSet(this.form, key, !lodashGet(this.form, key));

    if (key === 'features.PLACES_MANAGEMENT.active') {
      const shouldPlacesLimitBeChecked = Boolean(this.form.features?.PLACES_MANAGEMENT?.active);
      this.form = lodashSet(
        this.form,
        'features.PLACES_MANAGEMENT.params.enableMaximumPlacesLimit',
        shouldPlacesLimitBeChecked,
      );
    }
  }

  @action
  closeLearnerImportActivationDialog() {
    this.displayLearnerImportActivationDialog = false;
    this.updateFormCheckBoxValue('features.LEARNER_IMPORT.active');
  }

  @action
  toggleConfirmLearnerImportActivation() {
    this.learnerImportActivationConfirmed = !this.learnerImportActivationConfirmed;
  }

  @action
  confirmLearnerImportActivation() {
    if (this.learnerImportActivationConfirmed) {
      this.displayLearnerImportActivationDialog = false;
    }
  }

  @action
  updateValue(key, value) {
    this.form = lodashSet(this.form, key, value);
  }

  @action
  async saveFeatures(event) {
    event.preventDefault();
    if (!this.hasFormChanged || !this.isFormValid) return;
    this.args.organization.set('features', this.form.features);
    await this.args.onSubmit();
    this.#initForm();
  }

  <template>
    <form {{on "submit" this.saveFeatures}}>
      {{#let
        (component
          FeatureField
          form=this.form
          importFormatOptions=this.importFormatOptions
          attestationOptions=this.attestationOptions
          isAttestationsInvalid=this.isAttestationsInvalid
          updateFormCheckBoxValue=this.updateFormCheckBoxValue
          updateValue=this.updateValue
          isManagingStudentAvailable=this.isManagingStudentAvailable
          isManagingStudentDisabled=this.isManagingStudentDisabled
          isLearnerImportDisabled=this.isLearnerImportDisabled
          editableFeatureList=this.editableFeatureList
          learnerImportError=this.learnerImportError
          canEdit=this.accessControl.hasAccessToOrganizationActionsScope
          attestationsMultiSelectPlaceholder=this.attestationsMultiSelectPlaceholder
        )
        as |Feature|
      }}
        <CardsLayout>
          <CardsLayoutItem @title={{t "components.organizations.features-section.categories.invoicing"}}>
            <CardGrid @columnCount={{2}} @withSeparators={{true}}>
              {{#each (getFeatureNamesByCategory "invoicing") as |featureName|}}
                <Feature @name={{featureName}} />
              {{/each}}
            </CardGrid>
          </CardsLayoutItem>

          <CardsLayoutItem @title={{t "components.organizations.features-section.categories.learner-management"}}>
            <CardGrid @columnCount={{2}} @withSeparators={{true}}>
              {{#each (getFeatureNamesByCategory "learnerManagement") as |featureName|}}
                <Feature @name={{featureName}} />
              {{/each}}
            </CardGrid>
          </CardsLayoutItem>

          <CardsLayoutItem @title={{t "components.organizations.features-section.categories.campaign-management"}}>
            <CardGrid @columnCount={{2}} @withSeparators={{true}}>
              {{#each (getFeatureNamesByCategory "campaignManagement") as |featureName|}}
                <Feature @name={{featureName}} />
              {{/each}}
            </CardGrid>
          </CardsLayoutItem>
        </CardsLayout>
      {{/let}}

      {{#if this.accessControl.hasAccessToOrganizationActionsScope}}
        <section class="admin-form__actions">
          <PixButton
            @size="small"
            @variant="secondary"
            @triggerAction={{this.cancelChanges}}
            @isDisabled={{not this.hasFormChanged}}
          >
            {{t "common.actions.cancel"}}
          </PixButton>
          <PixButton
            @type="submit"
            @size="small"
            @variant="success"
            @isDisabled={{or (not this.hasFormChanged) (not this.isFormValid)}}
          >
            {{t "common.actions.save"}}
          </PixButton>
        </section>
      {{/if}}
    </form>

    <PixModal
      @title={{t "components.organizations.editing.organization-learner-import-format.dialog.title"}}
      @onCloseButtonClick={{this.closeLearnerImportActivationDialog}}
      @showModal={{this.displayLearnerImportActivationDialog}}
    >
      <:content>
        <p>
          {{t "components.organizations.editing.organization-learner-import-format.dialog.message"}}
        </p>
        <p>
          <PixCheckbox
            @checked={{this.learnerImportActivationConfirmed}}
            {{on "change" this.toggleConfirmLearnerImportActivation}}
          >
            <:label>
              <strong>
                {{t "components.organizations.editing.organization-learner-import-format.dialog.confirmation"}}
              </strong>
            </:label>
          </PixCheckbox>
        </p>
      </:content>
      <:footer>
        <PixButton @variant="secondary" @triggerAction={{this.closeLearnerImportActivationDialog}}>
          {{t "common.actions.cancel"}}
        </PixButton>
        <PixButton @variant="error" @triggerAction={{this.confirmLearnerImportActivation}}>
          {{t "common.actions.confirm"}}
        </PixButton>
      </:footer>
    </PixModal>
  </template>
}

const FeatureField = <template>
  {{#let
    (get @form.features @name)
    (concat "components.organizations.information-section-view.features." @name)
    (get @editableFeatureList @name)
    as |organizationFeature featureLabelKey isEditable|
  }}
    {{#if isEditable}}
      <CardGridItem class="features-section__feature-item">
        <div class="form-field">
          <PixCheckbox
            @checked={{organizationFeature.active}}
            disabled={{or
              (not @canEdit)
              (and (eq @name "IS_MANAGING_STUDENTS") (or @isManagingStudentDisabled (not @isManagingStudentAvailable)))
              (and (eq @name "LEARNER_IMPORT") (or @isLearnerImportDisabled (eq (get @importFormatOptions "length") 0)))
            }}
            {{on "change" (fn @updateFormCheckBoxValue (concat "features." @name ".active"))}}
          >
            <:label>
              {{t featureLabelKey}}
            </:label>
          </PixCheckbox>
          {{#if (and (eq @name "LEARNER_IMPORT") (get organizationFeature "active"))}}
            <PixSelect
              required
              size="small"
              @aria-required={{true}}
              @texts={{hash
                placeholder=(t
                  "components.organizations.editing.organization-learner-import-format.selector.placeholder"
                )
                requiredLabel=(t "common.forms.mandatory")
              }}
              @options={{@importFormatOptions}}
              @value={{organizationFeature.params.name}}
              @onChange={{fn @updateValue "features.LEARNER_IMPORT.params.name"}}
              @hideDefaultOption={{true}}
              @isDisabled={{not @canEdit}}
              @errorMessage={{@learnerImportError}}
            >
              <:label>
                {{t "components.organizations.editing.organization-learner-import-format.selector.label"}}
              </:label>
            </PixSelect>
          {{/if}}

          {{#if (and (eq @name "ATTESTATIONS_MANAGEMENT") (get organizationFeature "active"))}}
            <MultiSelectSearchWrapper
              class="features-section__attestations-select
                {{if @isAttestationsInvalid 'features-section__attestations-select--error'}}"
              @size="small"
              @values={{get organizationFeature "params"}}
              @options={{@attestationOptions}}
              @onChange={{fn @updateValue "features.ATTESTATIONS_MANAGEMENT.params"}}
              @isDisabled={{not @canEdit}}
            >
              <:label>
                {{t "components.organizations.editing.attestations.selector.label"}}
              </:label>

              <:placeholder>{{@attestationsMultiSelectPlaceholder}}</:placeholder>
            </MultiSelectSearchWrapper>
            {{#if @isAttestationsInvalid}}
              <p class="features-section__attestations-error">
                {{t "components.organizations.editing.attestations.selector.error"}}
              </p>
            {{/if}}
          {{/if}}
        </div>
        {{#if (eq @name "PLACES_MANAGEMENT")}}
          <div class="form-field">
            <PixCheckbox
              @checked={{organizationFeature.params.enableMaximumPlacesLimit}}
              disabled={{not (and @canEdit (get organizationFeature "active"))}}
              {{on
                "change"
                (fn @updateFormCheckBoxValue (concat "features." @name ".params.enableMaximumPlacesLimit"))
              }}
            >
              <:label>
                {{t "components.organizations.information-section-view.features.ORGANIZATION_PLACES_LIMIT.label"}}
              </:label>
            </PixCheckbox>
          </div>
        {{/if}}
      </CardGridItem>
    {{else}}
      <CardGridItem class="features-section__feature-item">
        <div class="form-field">
          <PixCheckbox @checked={{organizationFeature.active}} disabled>
            <:label>
              {{t featureLabelKey}}
            </:label>
          </PixCheckbox>
        </div>
      </CardGridItem>
    {{/if}}
  {{/let}}
</template>;
