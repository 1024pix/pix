import {
  PixButton,
  PixButtonLink,
  PixCheckbox,
  PixIcon,
  PixInput,
  PixLabel,
  PixRadioButton,
  PixSelect,
  PixTooltip,
} from '@1024pix/nebulix-ember';
import { fn, hash } from '@ember/helper';
import { on } from '@ember/modifier';
import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { t } from 'ember-intl';
import { eq } from 'ember-truth-helpers';

const FRANCE_COUNTRY_CODE = '99100';
const FRANCE_COUNTRY_NAME = 'FRANCE';
const INSEE_CODE_OPTION = 'insee';
const POSTAL_CODE_OPTION = 'postal';
const CORE_SCOPE_SUBSCRIPTIONS = ['CORE', 'CLEA'];

export default class CandidateForm extends Component {
  @service currentUser;
  @service featureToggles;
  @service intl;
  @service router;

  @tracked selectedBirthGeoCodeOption = this.args.candidate?.birthPostalCode ? POSTAL_CODE_OPTION : INSEE_CODE_OPTION;
  @tracked isLoading = false;
  @tracked selectedSubscriptionType = 'CORE';
  @tracked isAccessibilityCheked = false;
  @tracked hasAttemptedSubmit = false;
  @tracked candidateData = {
    firstName: this.args.candidate?.firstName || null,
    lastName: this.args.candidate?.lastName || null,
    birthdate: this.args.candidate?.birthdate || null,
    birthCity: this.args.candidate?.birthCity || null,
    birthCountry: this.args.candidate?.birthCountry || this._franceCountryName,
    birthPostalCode: this.args.candidate?.birthPostalCode || null,
    birthInseeCode: this.args.candidate?.birthInseeCode || null,
    sex: this.args.candidate?.sex || 'F',
    externalId: this.args.candidate?.externalId || null,
    resultRecipientEmail: this.args.candidate?.resultRecipientEmail || null,
    extraTimePercentage: this.args.candidate?.extraTimePercentage
      ? this.args.candidate?.extraTimePercentage * 100
      : null,
    subscription: this.args.candidate?.subscription || null,
    accessibilityAdjustmentNeeded: this.args.candidate?.accessibilityAdjustmentNeeded || false,
    billingMode: this.args.candidate?.billingMode || null,
    prepaymentCode: this.args.candidate?.prepaymentCode || null,
  };

  get complementaryCertificationsHabilitations() {
    return this.currentUser.currentAllowedCertificationCenterAccess?.habilitations;
  }

  get billingMenuPlaceholder() {
    const labelTranslation = this.intl.t('common.actions.choose');
    return `-- ${labelTranslation} --`;
  }

  get isBirthGeoCodeRequired() {
    return this._isFranceSelected();
  }

  get isInseeCodeOptionSelected() {
    return this.selectedBirthGeoCodeOption === INSEE_CODE_OPTION;
  }

  get isPostalCodeOptionSelected() {
    return this.selectedBirthGeoCodeOption === POSTAL_CODE_OPTION;
  }

  get isBirthInseeCodeRequired() {
    if (!this._isFranceSelected()) {
      return false;
    }

    if (this.isInseeCodeOptionSelected) {
      return true;
    }

    return false;
  }

  get isBirthPostalCodeRequired() {
    if (!this._isFranceSelected()) {
      return false;
    }

    if (this.isPostalCodeOptionSelected) {
      return true;
    }

    return false;
  }

  get isBirthCityRequired() {
    if (!this._isFranceSelected()) {
      return true;
    }

    if (this.isPostalCodeOptionSelected) {
      return true;
    }

    return false;
  }

  get isPrepaidBillingMode() {
    return this.candidateData.billingMode === 'PREPAID';
  }

  get billingModeError() {
    if (!this.hasAttemptedSubmit || !this.shouldDisplayPaymentOptions || this.candidateData.billingMode) {
      return null;
    }

    return this.intl.t('common.api-error-messages.certification-candidate.CANDIDATE_BILLING_MODE_REQUIRED');
  }

  get subscriptionTypeError() {
    if (
      !this.hasAttemptedSubmit ||
      !this.complementaryCertificationsHabilitations?.length ||
      this.candidateData.subscription
    ) {
      return null;
    }

    return this.intl.t('common.forms.required');
  }

  get isAccessibilityAdjustmentAvailable() {
    const { subscription } = this.candidateData;
    if (!subscription || CORE_SCOPE_SUBSCRIPTIONS.includes(subscription)) {
      return true;
    }
    return Boolean(this.featureToggles.featureToggles?.isPixPlusCandidateA11yEnabled);
  }

  get countryOptions() {
    return this.args.countries?.map((country) => {
      return { label: country.name, value: country.name };
    });
  }

  get shouldDisplayPaymentOptions() {
    return this.currentUser.currentAllowedCertificationCenterAccess.hasBillingMode;
  }

  get billingModes() {
    const freeLabel = this.intl.t('common.labels.billing-mode.free');
    const paidLabel = this.intl.t('common.labels.billing-mode.paid');
    const prepaidLabel = this.intl.t('common.labels.billing-mode.prepaid');

    return [
      { label: freeLabel, value: 'FREE' },
      { label: paidLabel, value: 'PAID' },
      { label: prepaidLabel, value: 'PREPAID' },
    ];
  }

  get subscriptionTypes() {
    const types = this.currentUser.currentAllowedCertificationCenterAccess?.habilitations?.map((scope) => {
      const label = this.intl.t(`common.forms.certification-labels.subscriptions.${scope.key}`);
      return { label, value: scope.key };
    });
    return [{ label: this.intl.t(`common.forms.certification-labels.subscriptions.CORE`), value: 'CORE' }, ...types];
  }

  @action
  subscritionTypeChange(event) {
    this.selectedSubscriptionType = event.target.value;
    this.updateField('subscription', event.target.value);

    if (!this.isAccessibilityAdjustmentAvailable) {
      this.updateField('accessibilityAdjustmentNeeded', false);
    }
  }

  @action
  toggleAccessibilityOption() {
    this.updateField('accessibilityAdjustmentNeeded', !this.candidateData.accessibilityAdjustmentNeeded);
  }

  @action
  updateFieldFromEvent(field, event) {
    this.updateField(field, event.target.value);
  }

  @action
  updateField(field, value) {
    this.candidateData = { ...this.candidateData, [field]: value };
  }

  @action
  selectBirthGeoCodeOption(option) {
    this.selectedBirthGeoCodeOption = option;

    if (this.isInseeCodeOptionSelected) {
      this.updateField('birthCity', null);
      this.updateField('birthPostalCode', null);
    } else if (this.isPostalCodeOptionSelected) {
      this.updateField('birthInseeCode', null);
    }
  }

  @action
  updateBillingMode(event) {
    this.updateField('billingMode', event.target.value);

    if (!this.isPrepaidBillingMode) {
      this.updateField('prepaymentCode', null);
    }
  }

  @action
  selectBirthCountry(option) {
    this.updateField('birthCountry', option);
    this.updateField('birthPostalCode', null);
    this.updateField('birthCity', null);

    if (this._isFranceSelected()) {
      this.updateField('birthInseeCode', null);
    } else {
      this.selectBirthGeoCodeOption(INSEE_CODE_OPTION);
      this.updateField('birthInseeCode', '99');
    }
  }

  @action
  async onFormSubmit(event) {
    event.preventDefault();
    this.hasAttemptedSubmit = true;

    if (this.billingModeError) {
      return;
    }

    if (this.subscriptionTypeError) {
      return;
    }

    this.isLoading = true;

    try {
      const result = await this.args.saveCandidate({
        ...this.candidateData,
        accessibilityAdjustmentNeeded:
          this.isAccessibilityAdjustmentAvailable && this.candidateData.accessibilityAdjustmentNeeded,
      });

      if (result) {
        this.router.transitionTo('authenticated.sessions.details.certification-candidates', this.args.sessionId);
      }
    } finally {
      this.isLoading = false;
    }
  }

  _isFranceSelected() {
    return this.candidateData.birthCountry?.toUpperCase() === FRANCE_COUNTRY_NAME;
  }

  get _franceCountryName() {
    return this.args.countries?.find(({ code }) => code === FRANCE_COUNTRY_CODE)?.name ?? FRANCE_COUNTRY_NAME;
  }

  <template>
    <PixButtonLink
      @route='authenticated.sessions.details.certification-candidates'
      @model={{@sessionId}}
      @variant='tertiary'
      @iconBefore='arrowLeft'
      class='previous-button'
    >
      {{t 'pages.sessions.detail.candidates.add-form.actions.back'}}
    </PixButtonLink>

    <h1 class='page-title'>
      {{#if @candidate}}
        {{t 'pages.sessions.detail.candidates.edit-form.title'}}
      {{else}}
        {{t 'pages.sessions.detail.candidates.add-form.title'}}
      {{/if}}
    </h1>
    <form class='new-candidate-form' {{on 'submit' this.onFormSubmit}}>
      <p class='new-candidate-form__required-fields-mention'>
        {{t 'common.forms.mandatory-fields' htmlSafe=true}}
      </p>

      <fieldset class='new-candidate-form__fields-group'>
        <h2 class='new-candidate-form__fields-group__title'>
          {{t 'common.forms.section-labels.personal-data'}}
        </h2>
        {{this.candidate.lastName}}
        <PixInput
          @id='lastname'
          {{on 'input' (fn this.updateFieldFromEvent 'lastName')}}
          @value={{this.candidateData.lastName}}
          required
          aria-required={{true}}
          autocomplete='off'
          @requiredLabel={{t 'common.forms.required'}}
        >
          <:label>{{t 'common.labels.candidate.birth-name'}}</:label>
        </PixInput>
        <PixInput
          @id='firstname'
          {{on 'input' (fn this.updateFieldFromEvent 'firstName')}}
          @value={{this.candidateData.firstName}}
          required
          aria-required={{true}}
          autocomplete='off'
          @requiredLabel={{t 'common.forms.required'}}
        >
          <:label>{{t 'common.labels.candidate.firstname'}}</:label>
        </PixInput>

        <fieldset class='new-candidate-form__fields-group--inline'>
          <legend class='label'>
            <PixLabel @requiredLabel={{t 'common.forms.required'}}>
              {{t 'common.labels.candidate.gender.title'}}
            </PixLabel>
          </legend>
          <PixRadioButton
            @value='F'
            name='sex'
            checked={{eq this.candidateData.sex 'F'}}
            required
            {{on 'change' (fn this.updateFieldFromEvent 'sex')}}
          >
            <:label>{{t 'common.labels.candidate.gender.woman'}}</:label>
          </PixRadioButton>
          <PixRadioButton
            @value='M'
            name='sex'
            checked={{eq this.candidateData.sex 'M'}}
            required
            {{on 'change' (fn this.updateFieldFromEvent 'sex')}}
          >
            <:label>{{t 'common.labels.candidate.gender.man'}}</:label>
          </PixRadioButton>
        </fieldset>

        <PixLabel @requiredLabel={{t 'common.forms.required'}} for='birth-date'>
          {{t 'common.labels.candidate.birth-date'}}
        </PixLabel>
        <input
          id='birth-date'
          type='date'
          placeholder={{t 'common.labels.candidate.birth-date-example'}}
          name='birth-date'
          value={{this.candidateData.birthdate}}
          class='input input--small'
          {{on 'change' (fn this.updateFieldFromEvent 'birthdate')}}
          required
          autocomplete='off'
        />

        <PixSelect
          @id='birth-country'
          @options={{this.countryOptions}}
          @onChange={{this.selectBirthCountry}}
          @value={{this.candidateData.birthCountry}}
          @hideDefaultOption={{true}}
          @texts={{hash requiredLabel=(t 'common.forms.required')}}
          required
        >
          <:label>{{t 'common.labels.candidate.birth-country'}}</:label>
        </PixSelect>

        {{#if this.isBirthGeoCodeRequired}}
          <fieldset class='new-candidate-form__fields-group--inline'>
            <legend class='label'>
              <PixLabel @requiredLabel={{t 'common.forms.required'}}>
                {{t 'common.labels.candidate.birth-geographical-code'}}
              </PixLabel>
            </legend>
            <PixRadioButton
              name='birth-geo-code-option'
              @value='insee'
              checked={{eq this.selectedBirthGeoCodeOption 'insee'}}
              {{on 'change' (fn this.selectBirthGeoCodeOption 'insee')}}
              required
            >
              <:label>{{t 'common.labels.candidate.insee-code'}}</:label>
            </PixRadioButton>
            <PixRadioButton
              name='birth-geo-code-option'
              @value='postal'
              checked={{eq this.selectedBirthGeoCodeOption 'postal'}}
              {{on 'change' (fn this.selectBirthGeoCodeOption 'postal')}}
              required
            >
              <:label>{{t 'common.labels.candidate.postcode'}}</:label>
            </PixRadioButton>
          </fieldset>
        {{/if}}

        {{#if this.isBirthInseeCodeRequired}}
          <PixInput
            @id='birth-insee-code'
            @value={{this.candidateData.birthInseeCode}}
            {{on 'input' (fn this.updateFieldFromEvent 'birthInseeCode')}}
            required
            aria-required={{true}}
            autocomplete='off'
            maxlength='5'
            @requiredLabel={{t 'common.forms.required'}}
          >
            <:label>{{t 'common.labels.candidate.birth-city-insee-code'}}</:label>
          </PixInput>
        {{/if}}

        {{#if this.isBirthPostalCodeRequired}}
          <PixInput
            @id='birth-postal-code'
            @value={{this.candidateData.birthPostalCode}}
            {{on 'input' (fn this.updateFieldFromEvent 'birthPostalCode')}}
            required
            aria-required={{true}}
            autocomplete='off'
            maxlength='5'
            @requiredLabel={{t 'common.forms.required'}}
          >
            <:label>{{t 'common.labels.candidate.birth-city-postcode'}}</:label>
          </PixInput>
        {{/if}}

        {{#if this.isBirthCityRequired}}
          <PixInput
            @id='birth-city'
            @value={{this.candidateData.birthCity}}
            {{on 'input' (fn this.updateFieldFromEvent 'birthCity')}}
            required
            aria-required={{true}}
            autocomplete='off'
            @requiredLabel={{t 'common.forms.required'}}
          >
            <:label>{{t 'common.labels.candidate.birth-city'}}</:label>
          </PixInput>
        {{/if}}

        <PixInput
          @id='external-id'
          {{on 'input' (fn this.updateFieldFromEvent 'externalId')}}
          @value={{this.candidateData.externalId}}
          autocomplete='off'
        >
          <:label>{{t 'common.forms.certification-labels.local-id'}}</:label>
        </PixInput>
      </fieldset>

      <fieldset class='new-candidate-form__fields-group'>
        <h2 class='new-candidate-form__fields-group__title'>
          {{t 'common.forms.section-labels.coordination'}}
        </h2>
        <PixInput
          @id='result-recipient-email'
          {{on 'input' (fn this.updateFieldFromEvent 'resultRecipientEmail')}}
          type='email'
          autocomplete='nope'
          @value={{this.candidateData.resultRecipientEmail}}
          @subLabel={{t 'pages.sessions.detail.candidates.add-form.info-panel' htmlSafe=true}}
        >
          <:label>{{t 'common.forms.certification-labels.email-results'}}</:label>
        </PixInput>
      </fieldset>

      <fieldset class='new-candidate-form__fields-group'>
        <h2 class='new-candidate-form__fields-group__title'>
          {{t 'common.forms.section-labels.billings'}}
        </h2>
        {{#if this.shouldDisplayPaymentOptions}}

          <fieldset class='new-candidate-form__fields-group--inline'>
            <legend class='label'>
              <PixLabel @requiredLabel={{t 'common.forms.required'}}>
                {{t 'common.forms.certification-labels.pricing'}}
              </PixLabel>
            </legend>
            {{#each this.billingModes as |billingMode|}}
              <PixRadioButton
                name='billing-mode'
                required
                checked={{eq this.candidateData.billingMode billingMode.value}}
                {{on 'change' this.updateBillingMode}}
                @value={{billingMode.value}}
              >
                <:label>{{billingMode.label}}</:label>
              </PixRadioButton>
            {{/each}}
          </fieldset>

          {{#if this.isPrepaidBillingMode}}
            <div>
              <div class='new-candidate-form__fields-group__tooltip-label'>
                <label for='prepayment-code' class='label'>
                  {{t 'common.forms.certification-labels.prepayment-code'}}
                </label>
                <PixTooltip @id='tooltip-prepayment-code' @position='left'>
                  <:triggerElement>
                    <PixIcon
                      @plainIcon={{true}}
                      @name='info'
                      @ariaHidden={{true}}
                      aria-label={{t 'pages.sessions.detail.candidates.add-form.prepayment-information'}}
                      tabindex='0'
                      aria-describedby='tooltip-prepayment-code'
                      class='new-candidate-tooltip__icon'
                    />
                  </:triggerElement>
                  <:tooltip>
                    {{t 'pages.sessions.detail.candidates.add-form.prepayment-tooltip' htmlSafe=true}}
                  </:tooltip>
                </PixTooltip>
              </div>
              <PixInput
                @id='prepayment-code'
                type='text'
                {{on 'input' (fn this.updateFieldFromEvent 'prepaymentCode')}}
                @value={{this.candidateData.prepaymentCode}}
                autocomplete='off'
                required
              />
            </div>
          {{/if}}
        {{/if}}

        {{#if this.complementaryCertificationsHabilitations.length}}
          <fieldset class='new-candidate-form__fields-group--inline'>
            <legend class='label'>
              <PixLabel @requiredLabel={{t 'common.forms.required'}}>
                {{t 'common.forms.certification-labels.selected-subscriptions'}}
              </PixLabel>
            </legend>
            {{#each this.subscriptionTypes as |subscriptionType|}}
              <PixRadioButton
                name='subscription-type'
                required
                checked={{eq this.candidateData.subscription subscriptionType.value}}
                {{on 'change' this.subscritionTypeChange}}
                @value={{subscriptionType.value}}
              >
                <:label>{{subscriptionType.label}}</:label>
              </PixRadioButton>
            {{/each}}
          </fieldset>
        {{/if}}
      </fieldset>

      <fieldset class='new-candidate-form__fields-group'>
        <h2 class='new-candidate-form__fields-group__title'>
          {{t 'common.forms.section-labels.accessibility'}}
        </h2>
        <PixInput
          @id='extra-time-percentage'
          {{on 'input' (fn this.updateFieldFromEvent 'extraTimePercentage')}}
          @value={{this.candidateData.extraTimePercentage}}
          autocomplete='off'
        >
          <:label>{{t 'common.forms.certification-labels.extratime-percentage'}}</:label>
        </PixInput>

        {{#if this.isAccessibilityAdjustmentAvailable}}
          <fieldset>
            <PixLabel
              class='new-candidate-form__accessibility-adjustment-checkbox'
              @useAsLegend={{true}}
              @subLabel={{t 'pages.sessions.detail.candidates.add-form.accessibility-adjustment-description'}}
            >
              {{t 'pages.sessions.detail.candidates.add-form.accessibility-adjustment-title'}}
            </PixLabel>
            <PixCheckbox
              @checked={{this.candidateData.accessibilityAdjustmentNeeded}}
              {{on 'click' this.toggleAccessibilityOption}}
            >
              <:label>{{t 'common.forms.certification-labels.accessibility-adjustment-needed'}}</:label>
            </PixCheckbox>
          </fieldset>
        {{/if}}
      </fieldset>

      <div class='new-candidate-form__actions'>
        <PixButtonLink
          @route='authenticated.sessions.details.certification-candidates'
          @model={{@sessionId}}
          @variant='secondary'
          @isBorderVisible='true'
        >
          {{t 'common.actions.cancel'}}
        </PixButtonLink>

        <PixButton @type='submit' @isLoading={{this.isLoading}} @isDisabled={{this.isLoading}}>
          {{#if @candidate}}
            {{t 'common.actions.update'}}
          {{else}}
            {{t 'pages.sessions.detail.candidates.add-form.actions.enrol-the-candidate'}}
          {{/if}}
        </PixButton>
      </div>
    </form>
  </template>
}
